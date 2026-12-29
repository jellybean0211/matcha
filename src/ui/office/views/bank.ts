/** Raising capital: a desk, a banker and a contract to sign. */
import { CURRENCY, MONEY } from '../../../data';
import { bankArt } from '../art';
import { h, type Html, on } from '../html';
import { loanPayment, money } from '../model';
import { button, stranger, talk } from '../parts';
import type { ViewContext } from '../uiState';

const OFFERS = [2500, 5000, 10_000, MONEY.loanMax];
export function bankView({ state, ui }: ViewContext): Html {
  const b = state.business, { loan } = b, total = loanPayment(ui.loan) * MONEY.loanWeeks;
  const line = loan ? `${money(loan.balance)} to go. Pay it all back any time, no fee.` : b.cash < 0 ? 'Below zero? I can help you today.' : 'How much do you need?';
  return h`<div class="o-counter"><span class="o-art">${bankArt}</span>${talk({ look: stranger('banker'), name: 'Your banker', mood: 'happy', line })}</div>
    ${loan ? h`<div class="o-contract"><h3>Your loan</h3><strong class="num">${money(loan.balance)}</strong>
        <span class="o-track"><u style="width:${Math.round(100 * (1 - loan.weeksLeft / MONEY.loanWeeks))}%"></u></span>
        <p class="num">${money(loan.weeklyPayment)} a week, ${loan.weeksLeft} weeks left</p>
        <footer>${button(h`Pay it back <span class="num">${money(loan.balance)}</span>`, { type: 'office/repayLoan' }, { kind: 'primary', disabled: b.cash < loan.balance, id: 'repay-loan' })}</footer></div>`
    : h`<div class="o-notes-row" role="group" aria-label="Amount">${OFFERS.map((v) => h`<button type="button" class="o-banknote" data-testid="loan-${v}" aria-pressed="${ui.loan === v ? 'true' : 'false'}" ${on({ type: 'ui/loan', amount: v })}><i>${CURRENCY}</i><b class="num">${v.toLocaleString('en-US')}</b><small class="num">${money(loanPayment(v))}/wk</small></button>`)}</div>
      <div class="o-contract"><h3>Loan contract</h3><dl><div><dt>You get today</dt><dd class="num">${money(ui.loan)}</dd></div><div><dt>You pay</dt><dd class="num">${money(loanPayment(ui.loan))} × ${MONEY.loanWeeks} weeks</dd></div><div><dt>Cost of the loan</dt><dd class="num">${money(total - ui.loan)}</dd></div></dl>
        <footer><span class="o-sign" aria-hidden="true">Sign here</span>${button('Sign', { type: 'office/takeLoan', amount: ui.loan }, { kind: 'primary', id: 'take-loan' })}</footer></div>`}`;
}
