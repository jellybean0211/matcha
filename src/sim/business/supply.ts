import type { ActionResult, Branch, BusinessState, DrinkId, Emit, StockId, StockLot, SupplierId } from '../../contract';
import { CONTRACT_WEEKS, STOCK, STOCK_IDS, SUPPLIERS } from '../../data';
import {
  arrivalWeek, clamp, contractPrice, districtMultiplier, drinkStockIds, fail, findBranch, hasSystem, matchaStockId, OK, policiesFor, stockOnHand, suggestedOrder, unitPrice, weeklyUse,
} from '../../selectors';
import { writeOff } from './books';
import { crowdFactor } from './demand';
import { roll, spread } from './dice';
import { emptyLots, newId } from './factory';
import { TUNING } from './tuning';

const MATCHA: StockId[] = ['matcha-daily', 'matcha-premium'];
export const usesItem = (b: BusinessState, branch: Branch, item: StockId): boolean => weeklyUse(b, branch, item) > 0;
/** A contract beats the supplier policy for its item. */
export const supplierFor = (b: BusinessState, branch: Branch, item: StockId): SupplierId =>
  b.contracts.find((c) => c.item === item && c.endWeek >= b.week)?.supplier ?? policiesFor(b, branch.district).supplier;

/** Opening stock comes with the price of a branch. */
export function openingStock(b: BusinessState, branch: Branch): void {
  branch.stock = emptyLots();
  for (const item of STOCK_IDS) {
    const use = weeklyUse(b, branch, item);
    if (use === 0) continue;
    const { shelfWeeks } = STOCK[item];
    const weeks = shelfWeeks === 1 ? TUNING.openingStock.short : item === 'packaging' ? TUNING.openingStock.packaging : TUNING.openingStock.long;
    branch.stock[item].push({
      qty: Math.ceil((use * weeks) / 50) * 50, unitCost: STOCK[item].cost * districtMultiplier(branch.district), qualityDelta: 0,
      supplier: supplierFor(b, branch, item), arrivedWeek: b.week, expiresWeek: shelfWeeks === null ? null : b.week + shelfWeeks,
    });
  }
}
/** The price of a new drink includes the shelves it needs, so no surprise delivery is charged at the next opening. */
export function starterPack(b: BusinessState, drink: DrinkId): void {
  for (const branch of b.branches) {
    for (const item of drinkStockIds(drink, policiesFor(b, branch.district))) {
      const qty = suggestedOrder(b, branch, item), { shelfWeeks } = STOCK[item];
      if (qty > 0) branch.stock[item].push({ qty, unitCost: STOCK[item].cost * districtMultiplier(branch.district), qualityDelta: 0, supplier: supplierFor(b, branch, item), arrivedWeek: b.week, expiresWeek: shelfWeeks === null ? null : b.week + shelfWeeks });
    }
  }
}
function shelve(b: BusinessState, branch: Branch, item: StockId, lot: Omit<StockLot, 'arrivedWeek' | 'expiresWeek'>, emit: Emit): void {
  const { shelfWeeks } = STOCK[item];
  branch.stock[item] = branch.stock[item].filter((l) => l.qty > 0);
  branch.stock[item].push({ ...lot, arrivedWeek: b.week, expiresWeek: shelfWeeks === null ? null : b.week + shelfWeeks });
  emit({ type: 'stockArrived', branchId: branch.id, item, qty: lot.qty });
}
/** Pays now. Same-week goods go straight on the shelf, unless the van does not turn up. */
export function placeOrder(b: BusinessState, branch: Branch, item: StockId, qty: number, supplier: SupplierId, emergency: boolean, emit: Emit): { cost: number; late: boolean } {
  const price = unitPrice(b, branch, item, supplier, emergency);
  const qualityDelta = SUPPLIERS[supplier].quality;
  const arrivesWeek = arrivalWeek(b.week, item, emergency);
  const today = arrivesWeek <= b.week;
  const late = today && !emergency && b.overrides.lateChance === undefined && roll(b) > SUPPLIERS[supplier].reliability;
  b.cash -= qty * price;
  if (today && !late) shelve(b, branch, item, { qty, unitCost: price, qualityDelta, supplier }, emit);
  else {
    b.orders.push({ id: newId(b, 'o'), branchId: branch.id, item, qty, unitCost: price, supplier, placedWeek: b.week, arrivesWeek: late ? b.week + 1 : arrivesWeek, emergency, late, qualityDelta });
    if (late) emit({ type: 'stockLate', branchId: branch.id, item });
  }
  return { cost: qty * price, late };
}
export const autoOrders = (b: BusinessState, branch: Branch): boolean => policiesFor(b, branch.district).autoOrder;
/** Standing orders. A late van of milk is replaced at the emergency price, because a week without lattes costs more. */
export function runAutoOrders(b: BusinessState, emit: Emit): void {
  for (const branch of b.branches) {
    if (!autoOrders(b, branch) || branch.status === 'closed') continue;
    const grade = matchaStockId(policiesFor(b, branch.district));
    for (const item of STOCK_IDS) {
      if (MATCHA.includes(item) && item !== grade) continue;
      const qty = suggestedOrder(b, branch, item);
      const supplier = supplierFor(b, branch, item);
      const placed = qty > 0 ? placeOrder(b, branch, item, qty, supplier, false, emit) : null;
      const use = weeklyUse(b, branch, item);
      // The cafe on screen promises enough for everybody who is expected. A low budget takes the risk of a busy week.
      const target = branch.id !== b.homeBranchId || policiesFor(b, branch.district).stockLevel === 'low' ? 0.85 : Math.max(0.85, crowdFactor(b, branch) * TUNING.crowdMargin);
      const short = use * target - stockOnHand(branch, item, b.week);
      if (use > 0 && short > 0 && (placed?.late || placed === null || STOCK[item].leadWeeks > 0)) placeOrder(b, branch, item, Math.ceil(short / 50) * 50, supplier, true, emit);
    }
  }
}
/** Deliveries for the week that starts now. An order slips once, by one week. Returns the orders that slipped. */
export function receiveOrders(b: BusinessState, emit: Emit): BusinessState['orders'] {
  const slipped: BusinessState['orders'] = [];
  const waiting: BusinessState['orders'] = [];
  for (const o of b.orders) {
    const branch = findBranch(b, o.branchId);
    if (!branch) continue;
    if (o.arrivesWeek > b.week) { waiting.push(o); continue; }
    const chance = b.overrides.lateChance ?? 1 - SUPPLIERS[o.supplier].reliability + (b.weather === 'storm' ? TUNING.stormLateChance : 0);
    // The crate in the starting state is paid for and promised, so the first weeks stay fair.
    const promised = o.unitCost === 0 && b.week <= 2 && b.overrides.lateChance === undefined;
    if (!o.late && !o.emergency && !promised && roll(b) < chance) {
      o.late = true;
      o.arrivesWeek = b.week + 1;
      waiting.push(o);
      slipped.push(o);
      emit({ type: 'stockLate', branchId: branch.id, item: o.item });
    } else shelve(b, branch, o.item, { qty: o.qty, unitCost: o.unitCost, qualityDelta: o.qualityDelta, supplier: o.supplier }, emit);
  }
  b.orders = waiting;
  return slipped;
}
export interface Used { cost: number; missing: number; qualityDelta: number }
/** Takes the oldest usable stock first. */
export function useStock(branch: Branch, item: StockId, qty: number, week: number): Used {
  let left = qty, cost = 0, quality = 0;
  const lots = branch.stock[item].filter((l) => l.qty > 0 && (l.expiresWeek === null || l.expiresWeek > week)).sort((x, y) => (x.expiresWeek ?? Infinity) - (y.expiresWeek ?? Infinity));
  for (const lot of lots) {
    const take = Math.min(left, lot.qty);
    lot.qty -= take;
    left -= take;
    cost += take * lot.unitCost;
    quality += take * lot.qualityDelta;
    if (left <= 0) break;
  }
  branch.stock[item] = branch.stock[item].filter((l) => l.qty > 0);
  return { cost, missing: left, qualityDelta: qty > left ? quality / (qty - left) : 0 };
}
/** Bins what cannot be used next week and returns its cost. */
export function binExpired(branch: Branch, nextWeek: number): number {
  let cost = 0;
  for (const item of STOCK_IDS) {
    for (const l of branch.stock[item]) if (l.expiresWeek !== null && l.expiresWeek <= nextWeek) cost += l.qty * l.unitCost;
    branch.stock[item] = branch.stock[item].filter((l) => l.expiresWeek === null || l.expiresWeek > nextWeek);
  }
  return cost;
}
export function spoilChilled(b: BusinessState, branch: Branch, share: number): void {
  let cost = 0;
  for (const item of ['milk', 'strawberry'] as const) {
    for (const lot of branch.stock[item]) {
      const lost = Math.floor(lot.qty * share);
      lot.qty -= lost;
      cost += lost * lot.unitCost;
    }
  }
  writeOff(b, cost, branch.id);
}
/** With a warehouse, branches with spare stock fill the gaps of the others. */
export function shareStock(b: BusinessState): void {
  if (!b.warehouse) return;
  for (const item of STOCK_IDS) {
    const rows = b.branches.filter((x) => x.status !== 'closed').map((branch) => ({ branch, spare: stockOnHand(branch, item, b.week) - weeklyUse(b, branch, item) * 1.05 }));
    const givers = rows.filter((r) => r.spare >= 50).sort((x, y) => y.spare - x.spare);
    for (const taker of rows.filter((r) => r.spare < 0)) {
      for (const giver of givers) {
        if (taker.spare >= 0) break;
        for (const lot of giver.branch.stock[item]) {
          const qty = Math.floor(Math.min(giver.spare, -taker.spare, lot.qty));
          if (qty < 1 || (lot.expiresWeek !== null && lot.expiresWeek <= b.week)) continue;
          lot.qty -= qty;
          giver.spare -= qty;
          taker.spare += qty;
          taker.branch.stock[item].push({ ...lot, qty });
        }
      }
    }
  }
}
export function driftMarket(b: BusinessState): void {
  const { pull, noise, low, high } = TUNING.market;
  for (const item of STOCK_IDS) b.market[item] = clamp(b.market[item] + (1 - b.market[item]) * pull + spread(b, noise), low, high);
}
/** The tins are swapped at the supplier: you pay the difference when you upgrade and get nothing back when you downgrade. */
export function gradeSwapCost(b: BusinessState, branch: Branch, to: 'matcha-daily' | 'matcha-premium'): number {
  const from = to === 'matcha-daily' ? 'matcha-premium' : 'matcha-daily';
  const qty = branch.stock[from].reduce((s, l) => s + l.qty, 0) + b.orders.filter((o) => o.branchId === branch.id && o.item === from).reduce((s, o) => s + o.qty, 0);
  return Math.max(0, qty * (STOCK[to].cost - STOCK[from].cost) * districtMultiplier(branch.district));
}
export function swapGrade(b: BusinessState, branch: Branch, to: 'matcha-daily' | 'matcha-premium'): void {
  const from = to === 'matcha-daily' ? 'matcha-premium' : 'matcha-daily';
  const step = Math.max(0, STOCK[to].cost - STOCK[from].cost) * districtMultiplier(branch.district);
  b.cash -= gradeSwapCost(b, branch, to);
  branch.stock[to].push(...branch.stock[from].map((l) => ({ ...l, unitCost: l.unitCost + step })));
  branch.stock[from] = [];
  for (const o of b.orders) if (o.branchId === branch.id && o.item === from) Object.assign(o, { item: to, unitCost: o.unitCost + step });
}
export function signContract(b: BusinessState, supplier: SupplierId, item: StockId, bulk: boolean): ActionResult {
  if (!hasSystem(b, 'contracts')) return fail('Suppliers offer contracts from week 5.');
  if (bulk && !hasSystem(b, 'bulk-contracts')) return fail('Bulk contracts need 10 branches.');
  if (b.contracts.some((c) => c.item === item && c.endWeek >= b.week)) return fail('You already have a contract for this.');
  b.contracts.push({ supplier, item, unitPrice: contractPrice(b, supplier, item, bulk), startWeek: b.week, endWeek: b.week + CONTRACT_WEEKS - 1, bulk });
  return OK;
}
