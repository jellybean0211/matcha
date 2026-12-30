import type { Branch, BusinessState, CapexLine, PnL, PnLLine } from '../../../contract';
import { capexTotal, clamp } from '../../../selectors';
import { builtArt, costArt, glyph, houseMark, profitArt, salesArt } from '../art';
import { barChart, pnlTable } from '../charts';
import { h, type Html, on } from '../html';
import { brief, count, money, percent, signed } from '../model';
import { button, cashSteps, empty, section, segmented } from '../parts';
import type { UiState, ViewContext } from '../uiState';

const WEEKS = 12, CHART = { w: 460, h: 210 }, ENDS = 5;
const PARTS: { id: 'ingredients' | 'staff' | 'rent' | 'other'; name: string; color: string; lines: PnLLine[] }[] = [
  { id: 'ingredients', name: 'Ingredients', color: '#6fae35', lines: ['ingredients', 'waste'] },
  { id: 'staff', name: 'Team', color: '#3f97d6', lines: ['wages', 'training', 'managers'] },
  { id: 'rent', name: 'Rent, bills', color: '#e58b1e', lines: ['rent', 'overheads'] },
  { id: 'other', name: 'Other', color: '#8d6bd6', lines: ['refunds', 'equipment', 'events', 'interest', 'tax'] },
];
const CAPEX: { id: CapexLine; name: string }[] = [
  { id: 'renovation', name: 'Renovation' }, { id: 'deposit', name: 'Rental deposit' }, { id: 'equipment', name: 'Equipment' }, { id: 'menu', name: 'Menu, courses' }, { id: 'decor', name: 'Decor' },
];
const TRENDS = { profit: 'Profit', cash: 'Cash', invested: 'Built' } as const;

/** A scrapbook: the gold of the week, a receipt for each cost, and what was built. */
export function booksView({ state, ui }: ViewContext): Html {
  const b = state.business, now = b.history.at(-1), before = b.history.at(-2), last = b.reports.at(-1);
  if (!now) return h`<div class="o-page"><h3 class="o-tape">Week 1</h3>${empty('Your first profit lands here when the week closes.')}</div><div class="o-page">${invested(b)}</div>`;
  const change = before ? now.profit - before.profit : null, trend = ui.trend, sales = last ? last.company.sales + last.company.tips : now.sales;
  return h`<div class="o-page">
    <header class="o-gold"><span class="o-art">${profitArt(clamp(now.profit / Math.max(1, sales) * 2.5))}</span><div><h3 class="o-tape">Week ${now.week} ${now.profit < 0 ? 'lost' : 'earned'}</h3><strong class="num ${now.profit < 0 ? 'o-bad' : ''}" data-testid="books-profit">${money(now.profit)}</strong>
        ${change === null ? '' : h`<span class="o-chip ${change < 0 ? 'bad' : 'good'}" data-tip="Against the week before"><b class="num">${change < 0 ? '▼' : '▲'} ${money(Math.abs(change))}</b></span>`}</div>
      <div class="o-purse" data-tip="Cash">${glyph('coin')}<b class="num ${b.cash < 0 ? 'o-bad' : ''}" data-testid="books-cash">${money(b.cash)}</b></div></header>
    ${last ? split(last.company, b.reports.at(-2)?.company ?? null) : ''}
    ${b.branches.length > 1 ? ranking(b.branches, !!ui.open['books-all']) : ''}
    ${last ? cashSteps(last) : ''}
    ${last ? h`<div class="o-sec">${button(ui.open['books-details'] ? 'Hide the list' : 'Every line', { type: 'ui/toggle', key: 'books-details', open: !ui.open['books-details'] }, { small: true, id: 'books-details' })}${ui.open['books-details'] ? pnlTable(last.company, b.reports.at(-2)?.company ?? null) : ''}</div>` : ''}</div>
    <div class="o-page">
    ${invested(b)}
    ${section(TRENDS[trend], chart(b, trend), segmented('Trend', (['profit', 'cash', 'invested'] as const).map((id) => ({ label: TRENDS[id], id: `books-trend-${id}`, active: trend === id, command: { type: 'ui/trend', trend: id } }))))}</div>`;
}
function chart(b: BusinessState, trend: UiState['trend']): Html {
  const points = b.history.slice(-WEEKS);
  if (trend === 'cash') return barChart(points.map((w) => ({ week: w.week, value: w.cash })), 'Cash by week', CHART);
  if (trend === 'profit') return barChart(points.map((w) => ({ week: w.week, value: w.profit })), 'Profit by week', CHART);
  return barChart(points.flatMap((w) => (w.capex === undefined ? [] : [{ week: w.week, value: w.capex }])), 'Invested by week', CHART);
}
/** One-off spending since the start. It leaves cash but is no part of the weekly profit. */
function invested({ capex }: BusinessState): Html {
  const whole = capexTotal(capex.total), week = capexTotal(capex.week);
  return section(h`You built <span class="num">${money(whole)}</span>`, h`<div class="o-stamps" role="group" aria-label="Invested ${money(whole)}">${CAPEX.map((c) => h`<div class="o-stamp-card ${capex.total[c.id] > 0 ? '' : 'none'}" data-testid="books-capex-${c.id}" data-value="${capex.total[c.id]}" data-tip="${percent(Math.max(0, capex.total[c.id]) / Math.max(1, whole))} of everything you built, ${signed(capex.week[c.id])} this week"><span class="o-art">${builtArt(c.id)}</span><b class="num">${brief(capex.total[c.id])}</b><small>${c.name}</small></div>`)}</div>`,
    Math.round(week) ? h`<span class="o-chip" data-testid="books-capex-week" data-tip="Not part of the weekly profit"><b class="num">${money(week)} this week</b></span>` : '');
}
/** Where every ringgit of sales went: a coloured bar of gold and one receipt per cost. */
function split(pnl: PnL, before: PnL | null): Html {
  const cost = (p: PnL, lines: PnLLine[]) => -lines.reduce((s, line) => s + p[line], 0);
  const income = pnl.sales + pnl.tips, parts = PARTS.map((p) => ({ ...p, value: cost(pnl, p.lines), was: before ? cost(before, p.lines) : null }));
  const spent = parts.reduce((s, p) => s + p.value, 0), profit = income - spent, whole = Math.max(income, spent, 1);
  const share = (v: number) => (income > 0 ? percent(v / income) : '–');
  const bar = (name: string, value: number, color: string) => (value > 0 ? h`<i style="flex-grow:${(value / whole).toFixed(4)};background-color:${color}" data-tip="${name}: ${money(value)}, ${share(value)} of sales"></i>` : '');
  return h`<div class="o-sales"><span class="o-art">${salesArt}</span><div><small>Guests paid</small><b class="num">${money(income)}</b></div></div>
    <div class="o-money" role="img" aria-label="Sales of ${money(income)}: ${parts.map((p) => `${p.name} ${money(p.value)}`).join(', ')}, ${profit < 0 ? 'loss' : 'profit'} ${money(Math.abs(profit))}">
      ${parts.map((p) => bar(p.name, p.value, p.color))}${bar('Profit', profit, '#ffc928')}${profit < 0 ? h`<u style="left:${((income / whole) * 100).toFixed(2)}%" data-tip="Sales ran out here"></u>` : ''}</div>
    <div class="o-receipts">${parts.map((p) => h`<div class="o-receipt" style="--ink:${p.color}" data-testid="books-part-${p.id}" data-value="${p.value}" data-tip="${share(p.value)} of sales${p.was === null ? '' : `, ${signed(p.value - p.was)} against the week before`}"><span class="o-art">${costArt(p.id)}</span><b class="num">${brief(p.value)}</b><small>${p.name}</small></div>`)}</div>
    ${profit < 0 ? h`<p class="o-lost" data-testid="books-loss">${glyph('frown')} You paid <b class="num">${money(-profit)}</b> more than guests did</p>` : ''}`;
}
/** Best first. A long list shows both ends until it is opened. */
function ranking(branches: Branch[], all: boolean): Html {
  const ranked = [...branches].sort((x, y) => y.lastProfit - x.lastProfit), long = ranked.length > ENDS * 2;
  const lo = Math.min(0, ranked.at(-1)!.lastProfit), hi = Math.max(1, ranked[0].lastProfit), at = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const place = new Map(ranked.map((x, i) => [x.id, i]));
  const row = (x: Branch) => h`<button type="button" class="o-rank" data-key="${x.id}" data-testid="books-branch-${x.id}" data-tip="${x.status === 'closed' ? x.closedReason ?? 'Closed' : x.healthReason}" ${on({ type: 'ui/site', district: x.district, site: x.site })}>
    <i class="o-place p${Math.min(3, place.get(x.id)!)} ${x.health}">${place.get(x.id)! < 3 ? place.get(x.id)! + 1 : houseMark}</i><b>${x.name}</b><span class="o-rank-bar"><i class="${x.lastProfit < 0 ? 'loss' : ''}" style="left:${at(Math.min(0, x.lastProfit)).toFixed(2)}%;width:${(at(Math.max(0, x.lastProfit)) - at(Math.min(0, x.lastProfit))).toFixed(2)}%"></i></span><span class="num">${signed(x.lastProfit)}</span></button>`;
  return section(count(ranked.length, 'cafe'), h`<div class="o-ranks">${long && !all ? h`${ranked.slice(0, ENDS).map(row)}<hr/>${ranked.slice(-ENDS).map(row)}` : ranked.map(row)}</div>`,
    long ? button(all ? 'Show less' : 'Show all', { type: 'ui/toggle', key: 'books-all', open: !all }, { small: true, kind: 'ghost', id: 'books-all' }) : '');
}
