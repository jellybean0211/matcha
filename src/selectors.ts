/** Derived rules shared by both sims and all UI. Pure reads. Use these instead of repeating a rule. */
import type {
  ActionResult, Branch, BusinessState, Capex, CapexLine, DrinkId, PnL, Policies, Season, ShiftResult, StaffRole, StockId, SupplierId, SystemId, UpgradeId,
} from './contract';
import {
  BARISTA, BRANCH_CAPEX, CONTRACT_PRICE, COURSES, CURRENCY, DISTRICTS, DRINK_IDS, DRINK_STOCK, EMERGENCY_PRICE, EMPIRE, HELP, INVESTOR, METERS, MONEY, ORDERS_PER_CUSTOMER, PAY, PERK, PERKS, RECIPES, ROLES, SEASONS, SEASON_ORDER,
  ROOM, SHIFT, STOCK, STOCK_COVER, STOCK_IDS, SUPPLIERS, UPGRADES, UPGRADE_EFFECTS, WAREHOUSE, WEEKS_PER_SEASON, WEEKS_PER_YEAR,
} from './data';
import { ambienceOf, DECOR, seatsOf } from './floor';

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const fail = (reason: string): ActionResult => ({ ok: false, reason });
export const OK: ActionResult = { ok: true };

export function calendar(week: number): { year: number; weekOfYear: number; season: Season; weekOfSeason: number } {
  const zero = week - 1;
  const weekOfYear = (zero % WEEKS_PER_YEAR) + 1;
  return {
    year: Math.floor(zero / WEEKS_PER_YEAR) + 1, weekOfYear,
    season: SEASON_ORDER[Math.floor((weekOfYear - 1) / WEEKS_PER_SEASON)], weekOfSeason: ((weekOfYear - 1) % WEEKS_PER_SEASON) + 1,
  };
}
export const seasonOf = (week: number): Season => calendar(week).season;

export const branchCost = (district: number): number => Math.round(EMPIRE.firstCost * EMPIRE.costGrowth ** (district - 1));
export const emptyCapex = (): Capex => ({ renovation: 0, deposit: 0, equipment: 0, menu: 0, decor: 0 });
export const capexTotal = (c: Capex): number => Object.values(c).reduce((s, v) => s + v, 0);
export const branchCapex = (cost: number): [CapexLine, number][] => (Object.keys(BRANCH_CAPEX) as (keyof typeof BRANCH_CAPEX)[]).map((line) => [line, cost * BRANCH_CAPEX[line]]);
/** What the business owns at its price when new. Furniture is left out: nothing tells bought pieces from the ones it started with. */
export function ownedCapex(b: Pick<BusinessState, 'branches' | 'upgrades' | 'recipes' | 'courses'>): Capex {
  const sum = emptyCapex();
  for (const x of b.branches) for (const [line, cost] of branchCapex(x.cost)) sum[line] += cost;
  for (const id of b.upgrades) sum.equipment += UPGRADES[id].cost;
  for (const id of b.recipes) sum.menu += RECIPES[id].unlockCost;
  for (const course of COURSES.slice(0, b.courses)) sum.menu += course.cost;
  return sum;
}
export const districtMultiplier = (district: number): number => Math.round((1 + EMPIRE.multiplierStep * (district - 1)) * 100) / 100;
/** Guests of the dear districts pay more than rent and wages there would explain. Without it a late cafe never earns its price back. */
export const priceMultiplier = (district: number): number => Math.round(districtMultiplier(district) * (1 + EMPIRE.spendStep * (district - 1)) * 100) / 100;
export const branchId = (district: number, site: number): string => `b-${district}-${site}`;
export const findBranch = (b: BusinessState, id: string): Branch | undefined => b.branches.find((x) => x.id === id);
export const homeBranch = (b: BusinessState): Branch => findBranch(b, b.homeBranchId) ?? b.branches[0];
export const newestBranch = (b: BusinessState): Branch => b.branches.reduce((a, x) => (x.serial > a.serial ? x : a));
export const branchesIn = (b: BusinessState, district: number): Branch[] => b.branches.filter((x) => x.district === district);
export const hasSystem = (b: BusinessState, system: SystemId): boolean => b.systems.includes(system);

export function policiesFor(b: BusinessState, district: number): Policies {
  return { ...b.policies, ...(b.districts[district - 1]?.policyOverride ?? {}) };
}
export function rampFactor(branch: Branch, week: number): number {
  return EMPIRE.ramp[Math.min(EMPIRE.ramp.length - 1, Math.max(0, week - branch.openedWeek))];
}

/** A closed branch cannot be worked unless every branch is closed; then the week passes with no customers. */
export function canStartShift(b: BusinessState): ActionResult {
  const closed = (x: Branch) => x.status === 'closed';
  return closed(homeBranch(b)) && !b.branches.every(closed) ? fail('This branch is closed this week. Work at another one.') : OK;
}
export function canBuySite(b: BusinessState, district: number, site: number): ActionResult {
  const d = b.districts[district - 1];
  if (!d || site < 0 || site >= EMPIRE.sitesPerDistrict) return fail('There is no such site.');
  if (findBranch(b, branchId(district, site))) return fail('You already own this site.');
  if (b.branches.length === 1 && b.profitableWeeks < MONEY.profitableWeeksForSecondBranch) {
    return fail(`Landlords want ${MONEY.profitableWeeksForSecondBranch} profitable weeks first.`);
  }
  if (d.status === 'locked') return fail(`Own all of ${DISTRICTS[district - 2].name} first.`);
  if (d.status === 'pending') return fail('Pass the grand opening here first.');
  if (d.status === 'available' && b.districts.some((x) => x.status === 'pending')) return fail('One grand opening at a time.');
  if (b.cash < branchCost(district)) return fail('Not enough cash.');
  return OK;
}
export function canBuyUpgrade(b: BusinessState, id: UpgradeId): ActionResult {
  if (b.upgrades.includes(id)) return fail('You already own this.');
  return b.cash < UPGRADES[id].cost ? fail('Not enough cash.') : OK;
}
export const baristaSkill = (b: BusinessState): number => BARISTA.baseSkill + BARISTA.perCourse * b.courses;
export function canBuyCourse(b: BusinessState): ActionResult {
  const next = COURSES[b.courses];
  if (!next) return fail('There is nothing left to learn.');
  return b.cash < next.cost ? fail('Not enough cash.') : OK;
}
export function canBuyRecipe(b: BusinessState, id: DrinkId): ActionResult {
  const r = RECIPES[id];
  if (b.recipes.includes(id)) return fail('You already know this.');
  if (b.week < r.unlockWeek) return fail(`Free in week ${r.unlockWeek}.`);
  return b.cash < r.unlockCost ? fail('Not enough cash.') : OK;
}

export const matchaStockId = (p: Policies): 'matcha-daily' | 'matcha-premium' => (p.matchaGrade === 'premium' ? 'matcha-premium' : 'matcha-daily');
export function drinkStockIds(drink: DrinkId, p: Policies): StockId[] {
  return DRINK_STOCK[drink].map((id) => (id === 'matcha' ? matchaStockId(p) : id));
}
/** Servings usable in the given week. */
export function stockOnHand(branch: Branch, item: StockId, week: number): number {
  return branch.stock[item].reduce((sum, lot) => sum + (lot.expiresWeek === null || lot.expiresWeek > week ? lot.qty : 0), 0);
}
/** Unlocked drinks split by whether at least one on-screen portion of every ingredient is there. */
export function menuFor(b: BusinessState, branch: Branch): { menu: DrinkId[]; soldOut: DrinkId[] } {
  const p = policiesFor(b, branch.district);
  const has = (d: DrinkId) => drinkStockIds(d, p).every((id) => stockOnHand(branch, id, b.week) >= ORDERS_PER_CUSTOMER);
  const owned = DRINK_IDS.filter((d) => b.recipes.includes(d));
  return { menu: owned.filter(has), soldOut: owned.filter((d) => !has(d)) };
}
/** Relative order chance per drink before stock limits. */
export function orderWeight(drink: DrinkId, season: Season): number {
  const s = SEASONS[season];
  const base = drink === 'matcha-latte' ? 1.4 : drink === 'usucha' ? 0.8 : 1;
  return base * (RECIPES[drink].iced ? s.icedWeight : s.hotWeight) * (drink === 'hojicha-latte' ? s.hojichaWeight : 1);
}
export function demandFromRating(rating: number): number {
  return 1 + ((rating - MONEY.normalRating) / 0.1) * MONEY.demandPerTenthStar;
}
export const perkCost = (b: BusinessState, district: number): number => Math.round((branchCost(district) * (PERKS[b.districts[district - 1].perks ?? 0]?.price ?? 0)) / 100) * 100;
export function canBuyPerk(b: BusinessState, district: number): ActionResult {
  if ((b.districts[district - 1].perks ?? 0) >= PERKS.length) return fail('This district has everything.');
  if (branchesIn(b, district).length < PERK.minCafes) return fail(`Open ${PERK.minCafes} cafes here first.`);
  return b.cash < perkCost(b, district) ? fail('Not enough cash.') : OK;
}
export const helpCost = (branch: Branch): number => HELP.cost * districtMultiplier(branch.district);
export function canHelpBranch(b: BusinessState, branch: Branch): ActionResult {
  if (branch.status !== 'open') return fail('This cafe is not open.');
  if (branch.helpedWeek === b.week) return fail('Help is already on the way.');
  return b.cash < helpCost(branch) ? fail('Not enough cash.') : OK;
}
/** A bigger, nicer room draws more people. Only the cafe on screen has your furniture. */
export function roomFactor(b: BusinessState, branch: Branch): number {
  const perks = 1 + PERK.guests * (b.districts[branch.district - 1]?.perks ?? 0);
  if (branch.id !== b.homeBranchId) return perks;
  const seats = Math.min(ROOM.most, Math.max(ROOM.least, (seatsOf(b.layout).length - ROOM.seats) * ROOM.perSeat));
  return perks * (1 + seats + (ROOM.ambience * ambienceOf(b.layout)) / DECOR.maxAmbience);
}
export function weeklyUse(b: BusinessState, branch: Branch, item: StockId, week = b.week): number {
  const p = policiesFor(b, branch.district);
  const season = seasonOf(week);
  const total = b.recipes.reduce((s, d) => s + orderWeight(d, season), 0);
  const share = b.recipes.filter((d) => drinkStockIds(d, p).includes(item)).reduce((s, d) => s + orderWeight(d, season), 0) / (total || 1);
  const orders = SHIFT.baseCustomers * ORDERS_PER_CUSTOMER * SEASONS[season].demand * demandFromRating(branch.rating) * rampFactor(branch, week) * roomFactor(b, branch);
  return Math.ceil(orders * share);
}
export const onOrder = (b: BusinessState, id: string, item: StockId): number =>
  b.orders.filter((o) => o.branchId === id && o.item === item).reduce((s, o) => s + o.qty, 0);
/** Servings to order now to reach the stock-level policy. Perishables cover one week only. */
export function suggestedOrder(b: BusinessState, branch: Branch, item: StockId): number {
  const { leadWeeks, shelfWeeks } = STOCK[item];
  const use = weeklyUse(b, branch, item);
  if (use === 0) return 0;
  const cover = shelfWeeks === 1 ? 1.15 : leadWeeks + 1 + STOCK_COVER[policiesFor(b, branch.district).stockLevel];
  const need = use * cover - stockOnHand(branch, item, b.week) - onOrder(b, branch.id, item);
  return Math.max(0, Math.ceil(need / 50) * 50);
}
const spotPrice = (b: BusinessState, item: StockId, supplier: SupplierId): number =>
  STOCK[item].cost * b.market[item] * SUPPLIERS[supplier].price * (item === 'strawberry' ? SEASONS[seasonOf(b.week)].strawberryCost : 1);
/** Price per serving right now, contract and warehouse included. */
export function unitPrice(b: BusinessState, branch: Branch, item: StockId, supplier: SupplierId, emergency = false): number {
  const contract = b.contracts.find((c) => c.item === item && c.supplier === supplier && c.endWeek >= b.week);
  const discount = b.warehouse ? 1 - WAREHOUSE.ingredientDiscount : 1;
  return (contract?.unitPrice ?? spotPrice(b, item, supplier)) * districtMultiplier(branch.district) * discount * (emergency ? EMERGENCY_PRICE : 1);
}
export const arrivalWeek = (week: number, item: StockId, emergency: boolean): number => week + (emergency ? 0 : STOCK[item].leadWeeks);

export const marketWage = (district: number): number => MONEY.wagePerPerson * districtMultiplier(district);
export const wageFor = (district: number, p: Policies): number => Math.round(marketWage(district) * PAY[p.pay].factor);
export const missingRoles = (branch: Branch): StaffRole[] => ROLES.filter((r) => !branch.staff.some((s) => s.role === r && !s.absent));
export const averageSkill = (branch: Branch): number => (branch.staff.length ? branch.staff.reduce((s, x) => s + x.skill, 0) / branch.staff.length : 0);
/**
 * What a shift counts for in the house standard and at a grand opening: the average drink quality. Serving under half the guests
 * lowers it, or one perfect drink a week would train the whole company. Guests lost to empty shelves do not count. null = nobody to serve.
 */
export function shiftStandard({ averageQuality, drinks, experiences }: Pick<ShiftResult, 'averageQuality' | 'drinks' | 'experiences'>): number | null {
  const guests = experiences.filter((e) => e.quality !== null || !e.causes.includes('out-of-stock')).length;
  if (!drinks.length && !guests) return null;
  return averageQuality * Math.min(1, drinks.length / Math.max(1, guests * EMPIRE.fullShiftServed));
}
/** Per serving in the first district. A small premium buys the fixed price. */
export function contractPrice(b: BusinessState, supplier: SupplierId, item: StockId, bulk: boolean): number {
  const price = spotPrice(b, item, supplier) * CONTRACT_PRICE.premium * (bulk ? CONTRACT_PRICE.bulk : 1);
  return Math.round(price * 1000) / 1000;
}
export const branchQuality = (houseStandard: number, skill: number): number => EMPIRE.houseWeight * houseStandard + EMPIRE.skillWeight * skill;

export function meterBand(kind: 'sift' | 'water' | 'whisk' | 'pour', upgrades: readonly UpgradeId[]): { low: number; high: number } {
  const m = METERS[kind];
  const wide = kind === 'sift' && upgrades.includes('sieve') ? UPGRADE_EFFECTS.sieveBand
    : (kind === 'water' || kind === 'pour') && upgrades.includes('gooseneck') ? UPGRADE_EFFECTS.gooseneckBand : 1;
  return { low: m.center - m.half * wide, high: Math.min(1, m.center + m.half * wide) };
}

export const emptyPnL = (): PnL => ({ sales: 0, tips: 0, refunds: 0, ingredients: 0, waste: 0, wages: 0, training: 0, rent: 0, overheads: 0, equipment: 0, managers: 0, events: 0, interest: 0, tax: 0 });
export const pnlTotal = (p: PnL): number => Object.values(p).reduce((s, v) => s + v, 0);
export const zeroStock = (): Record<StockId, number> => Object.fromEntries(STOCK_IDS.map((id) => [id, 0])) as Record<StockId, number>;
const [WHOLE, CENTS] = [0, 2].map((digits) => new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }));
export const formatMoney = (v: number, cents = false): string => `${v < 0 ? '−' : ''}${CURRENCY}${(cents ? CENTS : WHOLE).format(Math.abs(v))}`;
export const nextMilestone = (branches: number): number | null => EMPIRE.milestones.find((m) => m > branches) ?? null;

export const loanPayment = (amount: number): number => {
  const rate = MONEY.loanRate / WEEKS_PER_YEAR;
  return (amount * rate) / (1 - (1 + rate) ** -MONEY.loanWeeks);
};
const recentProfit = (b: BusinessState): number => { const last = b.history.slice(-INVESTOR.smooth); return last.reduce((s, w) => s + w.profit, 0) / Math.max(1, last.length); };
/** What it earns, averaged over some weeks so one good week does not set the price, plus the cash in the till, minus the loan. null while there is too little profit to put a price on. */
export function companyValue(b: BusinessState): number | null {
  const profit = recentProfit(b);
  const net = profit * INVESTOR.weeks + Math.max(0, b.cash) - (b.loan?.balance ?? 0);
  return b.history.length < INVESTOR.history || profit <= 0 || net <= 0 ? null : Math.round(net / 100) * 100;
}
/** What the investor would get each week for `share`, going by the last weeks. */
export const likelyDividend = (b: BusinessState, share: number): number => Math.max(0, b.history.at(-1)?.profit ?? 0) * share;
export const investorShare = (b: BusinessState): number => b.investor?.share ?? 0;
export const sharePrice = (b: BusinessState): number => Math.round((companyValue(b) ?? 0) * INVESTOR.slice);
export const buyBackPrice = (b: BusinessState): number => Math.round((companyValue(b) ?? 0) * investorShare(b) * INVESTOR.premium);
