/** What a cafe is likely to earn, for prices and promises shown before the week is over. */
import type { Branch, BusinessState } from '../../contract';
import { MONEY, ORDERS_PER_CUSTOMER, SHIFT, STOCK_IDS } from '../../data';
import { districtMultiplier, matchaStockId, policiesFor, priceMultiplier, unitPrice, weeklyUse } from '../../selectors';
import { averageTicket, demandFactors, totalDemand } from './demand';
import { trainingBill, wageBill } from './labor';
import { TUNING } from './tuning';

export function fixedBills(b: BusinessState, branch: Branch): number {
  const p = policiesFor(b, branch.district), m = districtMultiplier(branch.district);
  if (branch.status === 'pending' && branch.id !== b.homeBranchId) return (MONEY.rent + MONEY.overheads * 0.25) * m;
  return wageBill(branch, p) + trainingBill(branch, p) + (MONEY.rent + MONEY.overheads) * m;
}
/** Ingredients for one week at today's prices. */
export function weeklyGoods(b: BusinessState, branch: Branch, orders: number): number {
  const p = policiesFor(b, branch.district), grade = matchaStockId(p);
  const perWeek = STOCK_IDS.filter((id) => !id.startsWith('matcha') || id === grade).reduce((s, id) => s + weeklyUse(b, branch, id) * unitPrice(b, branch, id, p.supplier), 0);
  const usual = Math.max(1, weeklyUse(b, branch, 'packaging'));
  return (perWeek / usual + TUNING.sundriesPerOrder * districtMultiplier(branch.district)) * orders;
}
export function likelyProfit(b: BusinessState, branch: Branch): number {
  if (branch.status !== 'open') return -fixedBills(b, branch);
  const orders = SHIFT.baseCustomers * ORDERS_PER_CUSTOMER * totalDemand(demandFactors(b, branch));
  return orders * averageTicket(b) * priceMultiplier(branch.district) - weeklyGoods(b, branch, orders) - fixedBills(b, branch);
}
