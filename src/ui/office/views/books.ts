import { DISTRICTS, MONEY } from '../../../data';
import { hasSystem } from '../../../selectors';
import { barChart, lineChart, pnlTable } from '../charts';
import { h, type Html } from '../html';
import { byDistrict, count, inTrouble, loanPayment, money, problemsFirst, signed } from '../model';
import { button, empty, health, section, segmented } from '../parts';
import type { ViewContext } from '../uiState';

export function booksView({ state, ui }: ViewContext): Html {
  const b = state.business, history = b.history.slice(-26), last = b.reports.at(-1), before = b.reports.at(-2);
  const recent = b.history.slice(-3), typical = recent.length ? recent.reduce((s, w) => s + w.profit, 0) / recent.length : 0;
  const fixed = last ? -(last.company.wages + last.company.rent + last.company.overheads + last.company.training + last.company.managers) : 0;
  return h`
    ${history.length ? section('Results', h`<div class="o-split"><figure>${barChart(history.map((w) => ({ week: w.week, value: w.profit })), 'Profit by week')}<figcaption>Profit by week</figcaption></figure>
      <figure>${lineChart(history.map((w) => ({ week: w.week, value: w.cash })), 'Cash by week')}<figcaption>Cash by week</figcaption></figure></div>
      <dl class="o-facts-row"><div><dt>Average of last ${count(recent.length, 'week')}</dt><dd class="num">${signed(typical)}</dd></div><div><dt>Cash in 4 weeks at this pace</dt><dd class="num">${money(b.cash + typical * 4)}</dd></div>${last ? h`<div><dt>Fixed costs per week</dt><dd class="num">${money(fixed)}</dd></div>` : ''}</dl>`)
      : section('Results', empty('Your first weekly report arrives when this week closes.'))}
    ${section('Bank loan', b.loan ? h`<div class="o-callout"><div><strong>${money(b.loan.balance)} left to repay</strong><p>${money(b.loan.weeklyPayment)} per week for ${count(b.loan.weeksLeft, 'more week')}.</p></div>${button('Repay now', { type: 'office/repayLoan' }, { small: true, disabled: b.cash < b.loan.balance, id: 'repay-loan' })}</div>`
      : h`<div class="o-callout"><div><strong>Borrow up to ${money(MONEY.loanMax)}</strong><p>12% a year over ${MONEY.loanWeeks} weeks. About ${money(loanPayment(ui.loan))} per week.</p></div><div class="o-row">${segmented('Amount', [2500, 5000, 10_000].map((v) => ({ label: money(v), active: ui.loan === v, command: { type: 'ui/loan', amount: v } })))}${button('Borrow', { type: 'office/takeLoan', amount: ui.loan }, { small: true, id: 'take-loan' })}</div></div>`)}
    ${last ? section(`Week ${last.week}, whole company`, pnlTable(last.company, before?.company ?? null)) : ''}
    ${b.branches.length > 1 ? section('Branches', h`<div class="o-groups">${byDistrict(b.branches, (x) => x.district, inTrouble).map((g) => {
      const key = `books-${g.district}`, open = ui.open[key] ?? (b.branches.length <= 10);
      return h`<div class="o-group"><button type="button" class="o-group-head" aria-expanded="${open ? 'true' : 'false'}" data-cmd="${JSON.stringify({ type: 'ui/toggle', key, open: !open })}"><b>${DISTRICTS[g.district - 1].name}</b><span>${count(g.rows.length, 'branch', 'branches')}</span><span class="${g.bad ? 'o-warn' : 'muted'}">${g.bad ? count(g.bad, 'problem') : 'All healthy'}</span><span class="num">${signed(g.rows.reduce((s, x) => s + x.lastProfit, 0))}</span></button>
      ${open ? h`<table class="o-table"><tbody>${g.rows.sort(problemsFirst).map((x) => h`<tr><th scope="row">${x.name}<small>${x.status === 'closed' ? x.closedReason ?? 'Closed' : x.healthReason}</small></th><td>${health(x)}</td><td class="num">${x.rating.toFixed(1)}★</td><td class="num">${signed(x.lastProfit)}</td><td class="end">${button('Open', { type: 'ui/site', district: x.district, site: x.site }, { small: true, kind: 'ghost' })}</td></tr>`)}</tbody></table>` : ''}</div>`;
    })}</div>`, hasSystem(b, 'policies') ? 'Problems first' : '') : ''}`;
}
