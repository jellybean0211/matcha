/** Plain SVG charts. One series each, so no legend: the heading names the series. */
import type { PnL } from '../../contract';
import { CURRENCY } from '../../data';
import { pnlTotal } from '../../selectors';
import { glyph } from './art';
import { h, type Html } from './html';
import { money, signed } from './model';
import { LINE_GLYPHS, PNL_LINES } from './words';

export interface Size { w: number; h: number }
const SMALL: Size = { w: 300, h: 118 };
const LEFT = 52, RIGHT = 8, TOP = 10, BOTTOM = 26;
interface Point { week: number; value: number }
const shortMoney = (v: number) => (Math.abs(v) >= 1e6 ? `${v < 0 ? '−' : ''}${CURRENCY}${(Math.abs(v) / 1e6).toFixed(1)}m` : Math.abs(v) >= 1000 ? `${v < 0 ? '−' : ''}${CURRENCY}${(Math.abs(v) / 1000).toFixed(Math.abs(v) < 10_000 ? 1 : 0)}k` : money(v));
function frame(points: Point[], lo: number, hi: number, label: string, format: (v: number) => string, marks: (x: (i: number) => number, y: (v: number) => number, step: number) => Html, { w: W, h: H }: Size = SMALL): Html {
  const step = (W - LEFT - RIGHT) / Math.max(1, points.length);
  const x = (i: number) => LEFT + step * (i + 0.5);
  const y = (v: number) => TOP + ((hi - v) / (hi - lo || 1)) * (H - TOP - BOTTOM);
  const ticks = [...new Set([hi, lo < 0 && hi > 0 ? 0 : (hi + lo) / 2, lo])];
  const usable = ticks.filter((t, i) => i === 0 || Math.abs(y(t) - y(ticks[i - 1])) > 11);
  return h`<svg class="o-chart ${W > SMALL.w ? 'big' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
    ${usable.map((t) => h`<line x1="${LEFT}" x2="${W - RIGHT}" y1="${y(t)}" y2="${y(t)}" class="grid ${t === 0 ? 'zero' : ''}"/><text x="${LEFT - 6}" y="${y(t) + 3.5}" text-anchor="end">${format(t)}</text>`)}
    ${marks(x, y, step)}
    ${points.length ? h`<text x="${x(0)}" y="${H - 4}" text-anchor="middle">${points[0].week}</text>` : ''}
    ${points.length > 1 ? h`<text x="${x(points.length - 1)}" y="${H - 4}" text-anchor="middle">${points[points.length - 1].week}</text>` : ''}
    ${points.map((p, i) => h`<rect class="hit" x="${x(i) - step / 2}" y="0" width="${step}" height="${H - BOTTOM}" data-tip="Week ${p.week}: ${format === shortMoney ? money(p.value) : format(p.value)}"/>`)}</svg>`;
}
/** Every week is a pile of coins. A week with a loss digs a red hole. */
export function barChart(points: Point[], label: string, size?: Size): Html {
  const values = points.map((p) => p.value);
  return frame(points, Math.min(0, ...values), Math.max(0, ...values) || 1, label, shortMoney, (x, y, step) => {
    const w = Math.min(30, Math.max(5, step - 3)), lid = w * 0.17, coin = Math.max(5, w * 0.24);
    const pile = (at: number, top: number, floor: number) => h`<g class="pile"><path d="M${at - w / 2} ${top} V${floor} a${w / 2} ${lid} 0 0 0 ${w} 0 V${top} Z"/>${Array.from({ length: Math.max(0, Math.floor((floor - top) / coin)) }, (_, k) => h`<path class="rim" d="M${at - w / 2} ${(floor - k * coin).toFixed(1)} a${w / 2} ${lid} 0 0 0 ${w} 0"/>`)}<ellipse cx="${at}" cy="${top}" rx="${w / 2}" ry="${lid}"/></g>`;
    return h`${points.map((p, i) => (p.value < 0 ? h`<rect class="hole" x="${x(i) - w / 2}" width="${w}" y="${y(0)}" height="${Math.max(3, y(p.value) - y(0))}" rx="4"/>` : pile(x(i), Math.min(y(p.value), y(0) - 2), y(0))))}`;
  }, size);
}
export function lineChart(points: Point[], label: string, format: (v: number) => string = shortMoney, range?: [number, number], size?: Size): Html {
  const values = points.map((p) => p.value);
  const lo = range?.[0] ?? Math.min(0, ...values), hi = range?.[1] ?? Math.max(1, ...values);
  return frame(points, lo, hi, label, format, (x, y) => {
    const last = points.length - 1;
    return h`<polyline class="line" points="${points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}"/>${last >= 0 ? h`<circle class="dot" cx="${x(last)}" cy="${y(points[last].value)}" r="4"/>` : ''}`;
  }, size);
}
/** Profit and loss as a table whose bars run from sales down to profit. */
export function pnlTable(pnl: PnL, before: PnL | null): Html {
  const lines = PNL_LINES.filter(([line]) => Math.round(pnl[line]) || (before && Math.round(before[line])));
  let run = 0;
  const spans = lines.map(([line]) => { const from = run; run += pnl[line]; return [Math.min(from, run), Math.max(from, run)]; });
  const lo = Math.min(0, ...spans.map((s) => s[0])), hi = Math.max(1, ...spans.map((s) => s[1])), scale = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const mark = (a: number, b: number, kind: string) => h`<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><line x1="${scale(0)}" x2="${scale(0)}" y1="0" y2="10"/><rect class="${kind}" x="${scale(a)}" width="${Math.max(0.6, scale(b) - scale(a))}" y="1" height="8"/></svg>`;
  const total = pnlTotal(pnl), previous = before ? pnlTotal(before) : 0;
  const change = (now: number, then: number) => (before ? h`<td class="num o-change ${now - then < 0 ? 'down' : ''}">${Math.round(now - then) ? signed(now - then) : '–'}</td>` : '');
  return h`<table class="o-pnl"><thead><tr><th scope="col">Per week</th><th></th><th scope="col">Amount</th>${before ? h`<th scope="col">Change</th>` : ''}</tr></thead><tbody>
    ${lines.map(([line, name], i) => h`<tr><th scope="row">${glyph(LINE_GLYPHS[line])}${name}</th><td class="o-pnl-bar">${mark(spans[i][0], spans[i][1], pnl[line] >= 0 ? 'gain' : 'cost')}</td><td class="num">${money(pnl[line])}</td>${change(pnl[line], before?.[line] ?? 0)}</tr>`)}
    </tbody><tfoot><tr><th scope="row">Profit</th><td class="o-pnl-bar">${mark(Math.min(0, total), Math.max(0, total), total >= 0 ? 'gain' : 'loss')}</td><td class="num">${money(total)}</td>${change(total, previous)}</tr></tfoot></table>`;
}
