/** Money and thanks as they come in during the open week. The close still counts the week in full, so what the till paid out early is taken back first. */
import type { ActionResult, Branch, BusinessState, Emit, ShiftState } from '../../contract';
import { MONEY, ORDERS_PER_CUSTOMER, SHIFT, TIP_JAR } from '../../data';
import { clamp, fail, findBranch, investorShare, OK, priceMultiplier } from '../../selectors';
import { charge } from './books';
import { offerChance } from './chances';
import { averageTicket, expectedGuests } from './demand';
import { fixedBills, likelyProfit, weeklyGoods } from './outlook';
import { visitScore } from './score';

/** Other cafes send their takings in a few round sums, not in pennies. */
const FIRST_SIPS = 9;
const VISITS = { perBranch: 4, most: 20, smallest: 300 } as const;
const credit = (b: BusinessState, amount: number): void => { b.cash += amount; b.till!.paid += amount; };

/** Every sale keeps a small part, so cash climbs from the first cup. Once the costs are covered all of it is kept. */
const KEEP = { least: 0.1, most: 0.6, doubt: 0.88, others: 0.9, mostCosts: 0.78, sharedCosts: 0.7 } as const;
/** What another branch should hand over this week, its costs already taken off. */
const expected = (b: BusinessState, branch: Branch): number => b.reports.at(-1)?.branches.find((r) => r.branchId === branch.id)?.profit ?? likelyProfit(b, branch);
export function openTill(b: BusinessState, homeId: string, advance = 0): void {
  const home = findBranch(b, homeId), others = b.branches.filter((x) => x.id !== homeId).reduce((s, x) => s + expected(b, x), 0);
  b.till = { paid: 0, sales: 0, rated: [], visits: 0, due: 0, share: 0, covered: 0, others: Math.max(0, others), kept: 0, chances: 0, greeted: [], handed: 0, known: b.branches.filter((x) => x.id !== homeId).reduce((s, x) => s + Math.max(0, expected(b, x)), 0) };
  b.chance = null;
  if (!home || home.status === 'closed') return;
  // Shown as before the delivery; the bill is part of this week's costs.
  b.cash += advance;
  b.owed = (b.owed ?? 0) + advance;
  const orders = expectedGuests(b, home) * ORDERS_PER_CUSTOMER, income = orders * averageTicket(b) * priceMultiplier(home.district);
  const costs = fixedBills(b, home) + weeklyGoods(b, home, orders) + (b.loan?.weeklyPayment ?? 0) + (b.owed ?? 0) + Math.max(0, -others);
  const all = costs + Math.max(0, income - costs + Math.max(0, others)) * (MONEY.taxRate + (1 - MONEY.taxRate) * investorShare(b));
  // What this cafe cannot carry alone comes off the takings of the others.
  b.till.due = Math.round(Math.min(all, income * (others > 0 ? KEEP.sharedCosts : KEEP.mostCosts)));
  b.till.others = Math.max(0, b.till.others - (all - b.till.due)) * KEEP.others;
  b.till.share = clamp(1 - b.till.due / (income * KEEP.doubt), KEEP.least, KEEP.most);
}
export const jarSize = (b: BusinessState): number => Math.min(TIP_JAR.most, TIP_JAR.first + b.jar.filled * TIP_JAR.step);
export const jarCash = (b: BusinessState): number => Math.round((TIP_JAR.cash + Math.max(0, b.history.at(-1)?.profit ?? 0) * TIP_JAR.profitShare) / 10) * 10;
/** A full jar waits this long for a tap, in shift seconds. After that the team empties it. */
const JAR_WAITS = 14;
export function fillJar(b: BusinessState, stars: number, emit: Emit): void {
  const was = b.jar.have;
  b.jar.have += stars;
  if (was < jarSize(b) && b.jar.have >= jarSize(b)) emit({ type: 'jarFull' });
}
export function openJar(b: BusinessState, emit: Emit): ActionResult {
  if (b.jar.have < jarSize(b)) return fail('The jar is not full yet.');
  b.jar.have -= jarSize(b);
  b.jar.filled++;
  const cash = jarCash(b);
  charge(b, 'tips', -cash, b.homeBranchId);
  emit({ type: 'tipJar', cash });
  return OK;
}
export function runTill(b: BusinessState, shift: ShiftState, emit: Emit): void {
  const { till } = b, t = shift.totals;
  if (!till) return;
  const sales = (t.sales + t.tips - Math.abs(t.refunds) - t.compensation) * ORDERS_PER_CUSTOMER;
  if (sales !== till.sales) {
    till.sales = sales;
    const before = till.covered;
    till.covered = clamp(sales * (1 - till.share), 0, till.due);
    // A refund waits for the next sale, so cash never runs backwards.
    const more = Math.max(0, sales - till.covered - till.kept);
    credit(b, more);
    till.kept += more;
    if (till.covered >= till.due && before < till.due) emit({ type: 'costsCovered', amount: till.due });
  }
  for (const c of shift.customers) {
    const tasted = c.stage === 'seated' && c.stageTime > FIRST_SIPS && c.servedQuality !== null;
    if ((!tasted && c.stage !== 'leaving' && c.stage !== 'gone') || till.rated.includes(c.id)) continue;
    till.rated.push(c.id);
    const visit = shift.experiences.find((e) => e.customerId === c.id);
    if (!visit) continue;
    const stars = clamp(Math.round(visitScore(visit, shift.cleanliness)), 1, 5);
    emit({ type: 'guestRated', customerId: c.id, stars });
    fillJar(b, stars, emit);
  }
  if (b.jar.have < jarSize(b)) till.jarSince = undefined;
  else if (shift.time > (till.jarSince ??= shift.time) + JAR_WAITS) { openJar(b, emit); till.jarSince = undefined; }
  offerChance(b, shift.time);
  const others = b.branches.filter((x) => x.id !== shift.setup.branchId && x.status === 'open' && expected(b, x) > 0), sum = others.reduce((n, x) => n + expected(b, x), 0);
  // Cafes bought since the doors opened trade for the whole week, so they join the pool at once.
  const pool = till.others + Math.max(0, sum - till.known) * KEEP.others;
  const visits = Math.min(VISITS.most, others.length * VISITS.perBranch, Math.max(1, Math.floor(pool / VISITS.smallest)));
  if (sum > 0 && pool > till.handed && till.visits < visits && shift.time > ((till.visits + 0.25) * SHIFT.seconds) / visits) {
    const i = till.visits++, n = others.length, from = visits >= n ? [others[i % n]] : others.filter((_, k) => k % visits === i), times = visits >= n ? Math.floor((visits - 1 - (i % n)) / n) + 1 : 1;
    const fair = (from.reduce((s, x) => s + expected(b, x), 0) / times) * (pool / sum), amount = till.visits >= visits ? pool - till.handed : Math.min(fair, pool - till.handed);
    till.handed += amount;
    credit(b, amount);
    emit({ type: 'branchTill', branchId: from[0].id, amount, cafes: from.length });
    fillJar(b, 1, emit);
  }
}
export function closeTill(b: BusinessState): void {
  if (b.till) b.cash -= b.till.paid;
  b.till = null;
  b.chance = null;
}
