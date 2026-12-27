/** Money and thanks as they come in during the open week. The close still counts the week in full, so what the till paid out early is taken back first. */
import type { Branch, BusinessState, Emit, ShiftState } from '../../contract';
import { MONEY, ORDERS_PER_CUSTOMER, SHIFT, TIP_JAR } from '../../data';
import { clamp, districtMultiplier, findBranch, policiesFor } from '../../selectors';
import { charge } from './books';
import { trainingBill, wageBill } from './labor';
import { visitScore } from './score';

const VISITS = { perBranch: 4, most: 20 } as const;
const credit = (b: BusinessState, amount: number): void => { b.cash += amount; b.till!.paid += amount; };

/** What another branch should hand over this week. Its stock was paid for when it was ordered. */
function expected(b: BusinessState, branch: Branch): number {
  const row = b.reports.at(-1)?.branches.find((r) => r.branchId === branch.id);
  return row ? Math.max(0, row.profit - row.pnl.ingredients - row.pnl.waste) : 0;
}
export function openTill(b: BusinessState, homeId: string, emit: Emit): void {
  const home = findBranch(b, homeId);
  b.till = { paid: 0, sales: 0, rated: [], visits: 0 };
  if (!home || home.status === 'closed') return;
  const p = policiesFor(b, home.district), bills = wageBill(home, p) + trainingBill(home, p) + (MONEY.rent + MONEY.overheads) * districtMultiplier(home.district);
  credit(b, -bills);
  emit({ type: 'billsPaid', amount: bills });
}
export const jarSize = (b: BusinessState): number => Math.min(TIP_JAR.most, TIP_JAR.first + b.jar.filled * TIP_JAR.step);
export const jarCash = (b: BusinessState): number => Math.round((TIP_JAR.cash + Math.max(0, b.history.at(-1)?.profit ?? 0) * TIP_JAR.profitShare) / 10) * 10;
function fillJar(b: BusinessState, stars: number, emit: Emit): void {
  b.jar.have += stars;
  if (b.jar.have < jarSize(b)) return;
  b.jar.have -= jarSize(b);
  b.jar.filled++;
  const cash = jarCash(b);
  charge(b, 'tips', -cash, b.homeBranchId);
  emit({ type: 'tipJar', cash });
}
export function runTill(b: BusinessState, shift: ShiftState, emit: Emit): void {
  const { till } = b, t = shift.totals;
  if (!till) return;
  const sales = (t.sales + t.tips - Math.abs(t.refunds) - t.compensation) * ORDERS_PER_CUSTOMER;
  if (sales !== till.sales) { credit(b, sales - till.sales); till.sales = sales; }
  for (const c of shift.customers) {
    if ((c.stage !== 'leaving' && c.stage !== 'gone') || till.rated.includes(c.id)) continue;
    till.rated.push(c.id);
    const visit = shift.experiences.find((e) => e.customerId === c.id);
    if (!visit) continue;
    const stars = clamp(Math.round(visitScore(visit, shift.cleanliness)), 1, 5);
    emit({ type: 'guestRated', customerId: c.id, stars });
    fillJar(b, stars, emit);
  }
  const others = b.branches.filter((x) => x.id !== shift.setup.branchId && x.status === 'open'), visits = Math.min(VISITS.most, others.length * VISITS.perBranch);
  if (till.visits < visits && shift.time > ((till.visits + 1) * SHIFT.seconds) / (visits + 1)) {
    const from = others[till.visits % others.length], amount = others.reduce((s, x) => s + expected(b, x), 0) / visits;
    till.visits++;
    if (amount > 0) {
      credit(b, amount);
      emit({ type: 'branchTill', branchId: from.id, amount });
      fillJar(b, 1, emit);
    }
  }
}
export function closeTill(b: BusinessState): void {
  if (b.till) b.cash -= b.till.paid;
  b.till = null;
}
