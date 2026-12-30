import type { ActionResult, BusinessState } from '../../contract';
import { INVESTOR, MONEY, WEEKS_PER_YEAR } from '../../data';
import { buyBackPrice, companyValue, fail, formatMoney, investorShare, loanPayment, OK, sharePrice } from '../../selectors';
import { raise } from './books';

const weeklyRate = MONEY.loanRate / WEEKS_PER_YEAR;
export function takeLoan(b: BusinessState, amount: number): ActionResult {
  if (b.loan) return fail('Repay your loan first.');
  if (!Number.isFinite(amount) || amount < 100 || amount > MONEY.loanMax) return fail(`The bank lends between ${formatMoney(100)} and ${formatMoney(MONEY.loanMax)}.`);
  raise(b, amount);
  b.loan = { principal: amount, balance: amount, weeklyPayment: loanPayment(amount), weeksLeft: MONEY.loanWeeks };
  return OK;
}
export function repayLoan(b: BusinessState): ActionResult {
  if (!b.loan) return fail('You have no loan.');
  if (b.cash < b.loan.balance) return fail('Not enough cash.');
  raise(b, -b.loan.balance);
  b.loan = null;
  return OK;
}
/** The interest is a cost. The rest only pays the debt down. */
export function loanInstalment(b: BusinessState): { interest: number; principal: number } {
  if (!b.loan) return { interest: 0, principal: 0 };
  const interest = b.loan.balance * weeklyRate;
  const principal = b.loan.weeksLeft <= 1 ? b.loan.balance : Math.min(b.loan.balance, b.loan.weeklyPayment - interest);
  b.loan.balance -= principal;
  b.loan.weeksLeft--;
  if (b.loan.balance < 0.01) b.loan = null;
  return { interest, principal };
}
export function sellShares(b: BusinessState): ActionResult {
  const share = investorShare(b);
  if (companyValue(b) === null) return fail(`Investors want ${INVESTOR.history} weeks with a profit first.`);
  if (share + INVESTOR.slice > INVESTOR.most + 1e-9) return fail('Keep the rest. It is your company.');
  raise(b, sharePrice(b));
  b.investor = { share: Math.round((share + INVESTOR.slice) * 100) / 100, paid: b.investor?.paid ?? 0 };
  return OK;
}
export function buyBackShares(b: BusinessState): ActionResult {
  if (!investorShare(b)) return fail('You own everything already.');
  if (companyValue(b) === null) return fail('Nobody can name a price after weeks without a profit.');
  if (b.cash < buyBackPrice(b)) return fail('Not enough cash.');
  raise(b, -buyBackPrice(b));
  b.investor!.share = 0;
  return OK;
}
/** The investor's part of a week with a profit. */
export function payDividend(b: BusinessState, profit: number): number {
  const amount = Math.max(0, profit) * investorShare(b);
  if (!b.investor || !amount) return 0;
  b.cash -= amount;
  b.investor.paid += amount;
  return amount;
}
