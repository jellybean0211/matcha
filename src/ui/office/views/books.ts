import type { Branch, PnL, PnLLine } from '../../../contract';
import { MONEY } from '../../../data';
import { bankArt, glyph, type GlyphId } from '../art';
import { barChart, lineChart, pnlTable } from '../charts';
import { h, type Html, on } from '../html';
import { count, loanPayment, money, percent, signed } from '../model';
import { button, empty, health, section, segmented } from '../parts';
import type { UiState, ViewContext } from '../uiState';

const WEEKS = 26, CHART = { w: 640, h: 210 }, ENDS = 5;
/** Colours keep this order: neighbours stay apart for colour-blind readers. */
const PARTS: { id: string; name: string; icon: GlyphId; color: string; lines: PnLLine[] }[] = [
  { id: 'ingredients', name: 'Ingredients', icon: 'leaf', color: '#d95926', lines: ['ingredients', 'waste'] },
  { id: 'staff', name: 'Staff', icon: 'guest', color: '#3987e5', lines: ['wages', 'training', 'managers'] },
  { id: 'rent', name: 'Rent, bills', icon: 'house', color: '#c98500', lines: ['rent', 'overheads'] },
  { id: 'other', name: 'Other', icon: 'wrench', color: '#9085e9', lines: ['refunds', 'equipment', 'events', 'interest', 'tax'] },
];
const PROFIT = '#199e70';

export function booksView({ state, ui }: ViewContext): Html {
  const b = state.business, now = b.history.at(-1), before = b.history.at(-2), last = b.reports.at(-1);
  if (!now) return h`${section('Books', empty('First numbers when this week closes.'))}${loan(state.business, ui)}`;
  const change = before ? now.profit - before.profit : null, points = b.history.slice(-WEEKS), trend = ui.trend;
  return h`
    <header class="o-books-head"><div><small>Profit, week ${now.week}</small><strong class="num ${now.profit < 0 ? 'o-bad' : ''}" data-testid="books-profit">${money(now.profit)}</strong>
        ${change === null ? '' : h`<span class="o-chip ${change < 0 ? 'bad' : 'good'}" data-tip="Against the week before"><b class="num">${change < 0 ? '▼' : '▲'} ${money(Math.abs(change))}</b></span>`}</div>
      <div><small>Cash</small><strong class="num ${b.cash < 0 ? 'o-bad' : ''}" data-testid="books-cash">${money(b.cash)}</strong></div></header>
    ${last ? split(last.company, b.reports.at(-2)?.company ?? null) : ''}
    ${section('Trend', trend === 'profit' ? barChart(points.map((w) => ({ week: w.week, value: w.profit })), 'Profit by week', CHART) : lineChart(points.map((w) => ({ week: w.week, value: w.cash })), 'Cash by week', undefined, undefined, CHART),
      segmented('Trend', (['profit', 'cash'] as const).map((id) => ({ label: id === 'profit' ? 'Profit' : 'Cash', id: `books-trend-${id}`, active: trend === id, command: { type: 'ui/trend', trend: id } }))))}
    ${loan(b, ui)}
    ${b.branches.length > 1 ? ranking(b.branches, !!ui.open['books-all']) : ''}
    ${last ? h`<div class="o-sec">${button(ui.open['books-details'] ? 'Hide details' : 'Details', { type: 'ui/toggle', key: 'books-details', open: !ui.open['books-details'] }, { small: true, kind: 'ghost', id: 'books-details' })}${ui.open['books-details'] ? pnlTable(last.company, b.reports.at(-2)?.company ?? null) : ''}</div>` : ''}`;
}
/** Where every dollar of sales went. When costs are higher than sales, a mark shows where the sales ran out. */
function split(pnl: PnL, before: PnL | null): Html {
  const cost = (p: PnL, lines: PnLLine[]) => -lines.reduce((s, line) => s + p[line], 0);
  const income = pnl.sales + pnl.tips, parts = PARTS.map((p) => ({ ...p, value: cost(pnl, p.lines), was: before ? cost(before, p.lines) : null }));
  const spent = parts.reduce((s, p) => s + p.value, 0), profit = income - spent, whole = Math.max(income, spent, 1);
  const share = (v: number) => (income > 0 ? percent(v / income) : '–');
  const bar = (name: string, value: number, color: string) => (value > 0 ? h`<i style="flex-grow:${(value / whole).toFixed(4)};background:${color}" data-tip="${name}: ${money(value)}, ${share(value)} of sales"></i>` : '');
  return section(h`Sales <span class="num">${money(income)}</span>`, h`<div class="o-money" role="img" aria-label="Sales of ${money(income)}: ${parts.map((p) => `${p.name} ${money(p.value)}`).join(', ')}, ${profit < 0 ? 'loss' : 'profit'} ${money(Math.abs(profit))}">
      ${parts.map((p) => bar(p.name, p.value, p.color))}${bar('Profit', profit, PROFIT)}${profit < 0 ? h`<u style="left:${((income / whole) * 100).toFixed(2)}%" data-tip="Sales ran out here"></u>` : ''}</div>
    <div class="o-parts">${parts.map((p) => h`<div data-testid="books-part-${p.id}" data-value="${p.value}" data-tip="${share(p.value)} of sales${p.was === null ? '' : `, ${signed(p.value - p.was)} against the week before`}"><span><i style="background:${p.color}"></i>${glyph(p.icon)}</span><b class="num">${money(p.value)}</b><small>${p.name}</small></div>`)}
      ${profit < 0 ? h`<div data-testid="books-loss"><span>${glyph('frown')}</span><b class="num o-bad">${money(profit)}</b><small>Loss</small></div>` : h`<div data-tip="${share(profit)} of sales"><span><i style="background:${PROFIT}"></i>${glyph('smile')}</span><b class="num">${money(profit)}</b><small>Profit</small></div>`}</div>`);
}
function loan(b: ViewContext['state']['business'], ui: UiState): Html {
  return h`<div class="o-callout"><span class="o-art">${bankArt}</span>${b.loan
    ? h`<div class="o-grow"><strong class="num">${money(b.loan.balance)} left</strong><span class="o-track"><u style="width:${Math.round(100 * (1 - b.loan.weeksLeft / MONEY.loanWeeks))}%"></u></span><p class="num">${money(b.loan.weeklyPayment)}/wk × ${b.loan.weeksLeft}</p></div>${button('Repay', { type: 'office/repayLoan' }, { small: true, disabled: b.cash < b.loan.balance, id: 'repay-loan' })}`
    : h`<div class="o-grow">${segmented('Loan', [2500, 5000, 10_000].map((v) => ({ label: money(v), active: ui.loan === v, command: { type: 'ui/loan', amount: v } })))}<p class="num" data-tip="12% a year over ${MONEY.loanWeeks} weeks">${money(loanPayment(ui.loan))}/wk × ${MONEY.loanWeeks}</p></div>${button('Borrow', { type: 'office/takeLoan', amount: ui.loan }, { small: true, id: 'take-loan' })}`}</div>`;
}
/** Best first. A long list shows both ends until it is opened. */
function ranking(branches: Branch[], all: boolean): Html {
  const ranked = [...branches].sort((x, y) => y.lastProfit - x.lastProfit), long = ranked.length > ENDS * 2;
  const lo = Math.min(0, ranked.at(-1)!.lastProfit), hi = Math.max(1, ranked[0].lastProfit), at = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const row = (x: Branch) => h`<button type="button" class="o-rank" data-key="${x.id}" data-testid="books-branch-${x.id}" data-tip="${x.status === 'closed' ? x.closedReason ?? 'Closed' : x.healthReason}" ${on({ type: 'ui/site', district: x.district, site: x.site })}>
    <b>${x.name}</b><span class="o-rank-bar"><i class="${x.lastProfit < 0 ? 'loss' : ''}" style="left:${at(Math.min(0, x.lastProfit)).toFixed(2)}%;width:${(at(Math.max(0, x.lastProfit)) - at(Math.min(0, x.lastProfit))).toFixed(2)}%"></i></span>${health(x)}<span class="num">${signed(x.lastProfit)}</span></button>`;
  return section(count(ranked.length, 'branch', 'branches'), h`<div class="o-ranks">${long && !all ? h`${ranked.slice(0, ENDS).map(row)}<hr/>${ranked.slice(-ENDS).map(row)}` : ranked.map(row)}</div>`,
    long ? button(all ? 'Show less' : 'Show all', { type: 'ui/toggle', key: 'books-all', open: !all }, { small: true, kind: 'ghost', id: 'books-all' }) : '');
}
