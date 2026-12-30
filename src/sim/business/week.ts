/** One week of trade at one branch. */
import type { Branch, BranchReport, BusinessState, DrinkId, PnL, Policies, ShiftResult, StockId } from '../../contract';
import { MONEY, ORDERS_PER_CUSTOMER, QUALITY, RECIPES, SEASONS, SHIFT, STOCK_IDS } from '../../data';
import { branchQuality, clamp, districtMultiplier, drinkStockIds, emptyPnL, matchaStockId, missingRoles, orderWeight, policiesFor, pnlTotal, priceMultiplier, seasonOf, stockOnHand } from '../../selectors';
import { addPnL, books, paidEntries } from './books';
import { demandFactors, totalDemand } from './demand';
import { spread } from './dice';
import { isBroken } from './equipment';
import { averageMorale, effectiveSkill, trainingBill, wageBill } from './labor';
import { branchScore, visitScore } from './score';
import { binExpired, useStock } from './supply';
import { TUNING } from './tuning';

export interface BranchWeek {
  branch: Branch; row: BranchReport; score: number | null;
  /** Items somebody asked for in vain, and the share of orders lost to it. */
  soldOut: DrinkId[]; lostShare: number;
  staleLeaf: boolean; topDrinks: DrinkId[];
}
const emptyRow = (branch: Branch, note: string): BranchReport => ({
  branchId: branch.id, name: branch.name, orders: 0, pnl: emptyPnL(), profit: 0, drinkQuality: branch.drinkQuality, staffSkill: 0, rating: branch.rating,
  ratingBefore: branch.rating, handMade: false, biggestChange: null, note,
});
/** Extra quality from the leaf. The house standard already carries 60% of it, because you brew with the same tins. */
export function leafBonus(b: BusinessState, branch: Branch, p: Policies): number {
  const item = p.matchaGrade === 'premium' ? 'matcha-premium' : 'matcha-daily';
  const lots = branch.stock[item].filter((l) => l.qty > 0);
  const qty = lots.reduce((s, l) => s + l.qty, 0);
  const lotDelta = qty ? lots.reduce((s, l) => s + l.qty * l.qualityDelta, 0) / qty : 0;
  return (p.matchaGrade === 'premium' ? QUALITY.premiumBonus : 0) + SEASONS[seasonOf(b.week)].qualityBonus + lotDelta;
}
function fixedCosts(branch: Branch, p: Policies, pnl: PnL, share: { wages: number; overheads: number }): void {
  const m = districtMultiplier(branch.district);
  pnl.rent = -MONEY.rent * m;
  pnl.overheads = -MONEY.overheads * m * share.overheads;
  pnl.wages = -wageBill(branch, p) * share.wages;
  pnl.training = -trainingBill(branch, p) * share.wages;
}
function finish(b: BusinessState, branch: Branch, row: BranchReport): void {
  row.pnl.waste -= binExpired(branch, b.week + 1);
  addPnL(row.pnl, paidEntries(b, branch.id));
  row.profit = pnlTotal(row.pnl);
  branch.lastProfit = row.profit;
}

export function closedWeek(b: BusinessState, branch: Branch): BranchWeek {
  const row = emptyRow(branch, branch.status === 'pending' ? 'Waiting for its grand opening. Rent is due anyway.' : (branch.closedReason ?? 'Closed this week.'));
  fixedCosts(branch, policiesFor(b, branch.district), row.pnl, branch.status === 'pending' ? { wages: 0, overheads: 0.25 } : { wages: 1, overheads: 0.5 });
  finish(b, branch, row);
  return { branch, row, score: null, soldOut: [], lostShare: 0, staleLeaf: false, topDrinks: [] };
}

export function staffRunWeek(b: BusinessState, branch: Branch): BranchWeek {
  const p = policiesFor(b, branch.district);
  const season = seasonOf(b.week);
  const row = emptyRow(branch, '');
  const factors = demandFactors(b, branch);
  const missing = missingRoles(branch).length;
  factors.staff = Math.max(0.4, 1 - missing * TUNING.missing.ordersLost - (p.roster === 'lean' ? TUNING.lean.ordersLost : p.roster === 'full' ? -TUNING.full.ordersWon : 0));
  const wanted = SHIFT.baseCustomers * ORDERS_PER_CUSTOMER * totalDemand(factors) * (1 + spread(b, TUNING.demandNoise));

  row.staffSkill = effectiveSkill(branch, b.week);
  const leaf = leafBonus(b, branch, p);
  row.drinkQuality = clamp(branchQuality(b.houseStandard, row.staffSkill + leaf) - (isBroken(branch, 'kettle') ? TUNING.equipment.kettleQuality : 0));

  const weights = b.recipes.map((d) => ({ drink: d, weight: orderWeight(d, season), items: drinkStockIds(d, p), sold: 0 }));
  const total = weights.reduce((s, w) => s + w.weight, 0) || 1;
  const left = Object.fromEntries(STOCK_IDS.map((id) => [id, stockOnHand(branch, id, b.week)])) as Record<StockId, number>;
  const sell = (entry: (typeof weights)[number], ask: number): number => {
    const sold = Math.max(0, Math.floor(Math.min(ask, ...entry.items.map((id) => left[id]))));
    entry.sold += sold;
    for (const id of entry.items) left[id] -= sold;
    return ask - sold;
  };
  const unmet = weights.map((w) => sell(w, (wanted * w.weight) / total));
  const soldOut = weights.filter((_, i) => unmet[i] > wanted * 0.03).map((w) => w.drink);
  let looking = unmet.reduce((s, v) => s + v, 0) * TUNING.switchDrink;
  for (const w of weights) if (!soldOut.includes(w.drink)) looking = sell(w, looking);

  const m = districtMultiplier(branch.district);
  let badLeaf = 0;
  for (const w of weights) {
    if (!w.sold) continue;
    row.orders += w.sold;
    row.pnl.sales += w.sold * RECIPES[w.drink].price * priceMultiplier(branch.district);
    for (const id of w.items) {
      const used = useStock(branch, id, w.sold, b.week);
      row.pnl.ingredients -= used.cost;
      if (used.qualityDelta < -0.08) badLeaf += w.sold;
    }
  }
  row.pnl.ingredients -= row.orders * TUNING.sundriesPerOrder * m;
  const lostShare = clamp(1 - row.orders / Math.max(1, wanted));
  factors.stock = 1 - lostShare;
  books(b).factors[branch.id] = factors;

  branch.cleanliness = clamp(0.92 - (branch.staff.some((s) => s.role === 'floor' && !s.absent) ? 0 : 0.25) - (p.roster === 'lean' ? 0.12 : 0) - Math.max(0, 0.55 - averageMorale(branch)) * 0.6 - (isBroken(branch, 'dishwasher') ? 0.15 : 0) + spread(b, 0.05));
  branch.drinkQuality = row.drinkQuality;
  const score = clamp(branchScore(branch, p, row.drinkQuality) - lostShare * 1.5, 1, 5);
  fixedCosts(branch, p, row.pnl, { wages: 1, overheads: 1 });
  finish(b, branch, row);
  const topDrinks = weights.filter((w) => w.sold > 0).sort((x, y) => y.sold - x.sold).map((w) => w.drink);
  return { branch, row, score: row.orders > 0 ? score : null, soldOut, lostShare, staleLeaf: badLeaf > 0, topDrinks };
}

/** Your own branch: the shift decides sales, stock and quality. */
export function handMadeWeek(b: BusinessState, branch: Branch, result: ShiftResult): BranchWeek {
  const p = policiesFor(b, branch.district);
  const { totals } = result;
  const row = emptyRow(branch, '');
  const m = districtMultiplier(branch.district);
  row.handMade = true;
  row.orders = totals.served * ORDERS_PER_CUSTOMER;
  row.staffSkill = effectiveSkill(branch, b.week);
  row.drinkQuality = result.drinks.length ? result.averageQuality : branch.drinkQuality;
  row.pnl.sales = totals.sales * ORDERS_PER_CUSTOMER;
  row.pnl.tips = totals.tips * ORDERS_PER_CUSTOMER;
  row.pnl.refunds = -(Math.abs(totals.refunds) + totals.compensation) * ORDERS_PER_CUSTOMER;
  let cups = 0;
  for (const id of STOCK_IDS) {
    const qty = Math.round(result.stockUsed[id] * ORDERS_PER_CUSTOMER);
    if (qty <= 0) continue;
    // The boss may have changed the grade during the day, and the tins were swapped.
    const item = id.startsWith('matcha') && stockOnHand(branch, id, b.week) === 0 ? matchaStockId(p) : id;
    row.pnl.ingredients -= useStock(branch, item, qty, b.week).cost;
    if (id === 'packaging') cups = qty;
  }
  row.pnl.ingredients -= cups * TUNING.sundriesPerOrder * m;
  branch.drinkQuality = row.drinkQuality;
  // The team resets the room overnight, but not completely.
  branch.cleanliness = clamp(result.cleanliness * 0.4 + 0.6 * (branch.staff.some((s) => s.role === 'floor') ? 0.95 : 0.7));
  const factors = demandFactors(b, branch);
  const lost = result.experiences.filter((e) => e.causes.includes('out-of-stock')).length / Math.max(1, result.experiences.length);
  factors.stock = 1 - lost;
  factors.staff = Math.max(0.2, 1 - (totals.walkedOut + totals.turnedAway) / Math.max(1, totals.served + totals.walkedOut + totals.turnedAway));
  books(b).factors[branch.id] = factors;
  fixedCosts(branch, p, row.pnl, { wages: 1, overheads: 1 });
  finish(b, branch, row);
  const scores = result.experiences.map((e) => visitScore(e, result.cleanliness));
  return {
    branch, row, score: scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null, soldOut: [], lostShare: lost, staleLeaf: false,
    topDrinks: [...new Set(result.drinks.map((d) => d.drink))],
  };
}
