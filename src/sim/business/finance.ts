import type { ActionResult, BusinessState } from '../../contract';
import { MONEY, WEEKS_PER_YEAR } from '../../data';
import { fail, formatMoney, OK } from '../../selectors';

const weeklyRate = MONEY.loanRate / WEEKS_PER_YEAR;
export function takeLoan(b: BusinessState, amount: number): ActionResult {
  if (b.loan) return fail('Repay your loan first.');
  if (!Number.isFinite(amount) || amount < 100 || amount > MONEY.loanMax) return fail(`The bank lends between ${formatMoney(100)} and ${formatMoney(MONEY.loanMax)}.`);
  b.cash += amount;
  b.loan = { principal: amount, balance: amount, weeklyPayment: (amount * weeklyRate) / (1 - (1 + weeklyRate) ** -MONEY.loanWeeks), weeksLeft: MONEY.loanWeeks };
  return OK;
}
export function repayLoan(b: BusinessState): ActionResult {
  if (!b.loan) return fail('You have no loan.');
  if (b.cash < b.loan.balance) return fail('Not enough cash.');
  b.cash -= b.loan.balance;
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
