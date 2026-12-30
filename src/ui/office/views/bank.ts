/** Raising capital: borrow at the bank desk, or sell a part of the company on the sofa beside it. */
import { CURRENCY, INVESTOR, MONEY } from '../../../data';
import type { BusinessState } from '../../../contract';
import { buyBackPrice, companyValue, investorShare, likelyDividend, loanPayment, sharePrice } from '../../../selectors';
import { bankArt, shareArt } from '../art';
import { h, type Html, on } from '../html';
import { money, percent } from '../model';
import { button, stranger, talk } from '../parts';
import type { ViewContext } from '../uiState';

const OFFERS = [2500, 5000, 10_000, MONEY.loanMax];
export function bankView({ state, ui }: ViewContext): Html {
  const b = state.business, { loan } = b, total = loanPayment(ui.loan) * MONEY.loanWeeks;
  const line = loan ? `${money(loan.balance)} to go. Pay it all back any time, no fee.` : b.cash < 0 ? 'Below zero? I can help you today.' : 'How much do you need?';
  return h`<div class="o-lender"><div class="o-counter"><span class="o-art">${bankArt}</span>${talk({ look: stranger('banker'), name: 'Your banker', mood: 'happy', line })}</div>
    ${loan ? h`<div class="o-contract"><h3>Your loan</h3><strong class="num">${money(loan.balance)}</strong>
        <span class="o-track"><u style="width:${Math.round(100 * (1 - loan.weeksLeft / MONEY.loanWeeks))}%"></u></span>
        <p class="num">${money(loan.weeklyPayment)} a week, ${loan.weeksLeft} weeks left</p>
        <footer>${button(h`Pay it back <span class="num">${money(loan.balance)}</span>`, { type: 'office/repayLoan' }, { kind: 'primary', disabled: b.cash < loan.balance, id: 'repay-loan' })}</footer></div>`
    : h`<div class="o-notes-row" role="group" aria-label="Amount">${OFFERS.map((v) => h`<button type="button" class="o-banknote" data-testid="loan-${v}" aria-pressed="${ui.loan === v ? 'true' : 'false'}" ${on({ type: 'ui/loan', amount: v })}><i>${CURRENCY}</i><b class="num">${v.toLocaleString('en-US')}</b><small class="num">${money(loanPayment(v))}/wk</small></button>`)}</div>
      ${ui.loan ? h`<div class="o-contract"><h3>Loan contract</h3><dl><div><dt>You get today</dt><dd class="num">${money(ui.loan)}</dd></div><div><dt>You pay</dt><dd class="num">${money(loanPayment(ui.loan), true)} × ${MONEY.loanWeeks} weeks</dd></div><div><dt>Cost of the loan</dt><dd class="num">${money(total - ui.loan)}</dd></div></dl>
        <footer><span class="o-sign" aria-hidden="true">Sign here</span>${button('Sign', { type: 'office/takeLoan', amount: ui.loan }, { kind: 'primary', id: 'take-loan' })}</footer></div>` : h`<div class="o-contract blank"><h3>Loan contract</h3><p>Pick a banknote to see the terms.</p><footer><span class="o-sign" aria-hidden="true"></span>${button('Sign', { type: 'office/takeLoan', amount: 0 }, { kind: 'primary', id: 'take-loan', disabled: true })}</footer></div>`}`}</div>${investor(b)}`;
}
function investor(b: BusinessState): Html {
  const share = investorShare(b), value = companyValue(b), price = sharePrice(b), back = buyBackPrice(b), full = share + INVESTOR.slice > INVESTOR.most + 1e-9;
  const line = value === null ? (share ? 'No profit, no price. Let us wait.' : `Show me ${INVESTOR.history} weeks with a profit.`) : full ? 'That is all I want. The rest is yours.' : share ? 'Good company. I would buy more.' : 'I pay now. You share the profit.';
  return h`<div class="o-investor" data-testid="investor" data-share="${share}">${talk({ look: stranger('investor'), name: 'Investor', mood: value === null ? 'worried' : 'happy', line })}
    <div class="o-shares">${shareArt(share)}<dl><div><dt>You own</dt><dd class="num">${percent(1 - share)}</dd></div><div data-tip="${INVESTOR.weeks} weeks of your usual profit, plus your cash, minus your loan"><dt>Company value</dt><dd class="num">${value === null ? '?' : money(value)}</dd></div>${b.investor?.paid ? h`<div><dt>Paid out so far</dt><dd class="num">${money(b.investor.paid)}</dd></div>` : ''}</dl></div>
    <p>${share ? h`${percent(share)} of each week's profit goes to the investor: about ${money(likelyDividend(b, share))} a week now.` : h`No instalments. ${percent(INVESTOR.slice)} of each week's profit goes to them${value === null ? '' : h`: about ${money(likelyDividend(b, INVESTOR.slice))} a week now, more as you grow`}.`}</p>
    <footer>${share ? button(h`Buy all back <span class="num">${value === null ? '' : money(back)}</span>`, { type: 'office/buyBackShares' }, { small: true, disabled: value === null || b.cash < back, id: 'buy-shares' }) : ''}${full ? '' : button(h`Sell ${percent(INVESTOR.slice)} <span class="num">${value === null ? '' : `+${money(price)}`}</span>`, { type: 'office/sellShares' }, { kind: 'primary', disabled: value === null, id: 'sell-shares' })}</footer></div>`;
}
