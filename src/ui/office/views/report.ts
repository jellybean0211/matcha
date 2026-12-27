import type { BranchReport, GameState, WeeklyReport } from '../../../contract';
import { DISTRICTS, EMPIRE, SEASONS, WEATHER } from '../../../data';
import { pnlTable } from '../charts';
import { h, type Html } from '../html';
import { byDistrict, count, money, percent, signed } from '../model';
import { button, empty } from '../parts';
import type { ViewContext } from '../uiState';
import { LINE_NAMES } from '../words';

const districtOf = (row: BranchReport) => Number(row.branchId.split('-')[1]);
export function reportView({ state, ui }: ViewContext): Html {
  const b = state.business, r = b.reports.at(-1);
  if (!r) return h`<div class="o-report panel" data-testid="report">${empty('There is no report for this week.')}${close(state)}</div>`;
  const before = b.reports.at(-2) ?? null;
  const single = r.branches.length <= 1;
  const row = r.branches.find((x) => x.branchId === ui.reportBranch) ?? null;
  const pnl = row ? row.pnl : r.company, previous = row ? before?.branches.find((x) => x.branchId === row.branchId)?.pnl ?? null : before?.company ?? null;
  const main = r.changes[0], sold = r.soldBranch, rating = r.ratingAfter - r.ratingBefore;
  const opening = r.grandOpening && DISTRICTS[Number(r.shift.branchId.split('-')[1]) - 1].name;
  return h`<div class="o-report panel" data-testid="report">
    <header class="o-report-head"><div><p class="muted">Week ${r.week}, ${SEASONS[r.season].name.toLowerCase()}, ${WEATHER[r.weather].name.toLowerCase()}</p>
      <h2>${r.profit >= 0 ? h`You made <span class="num">${money(r.profit)}</span>` : h`You lost <span class="num o-bad">${money(-r.profit)}</span>`}</h2>
      ${main ? h`<p>${before ? 'Biggest change' : 'Biggest factor'}: ${main.text} <span class="num">${signed(main.amount)}</span></p>` : ''}</div>
      <dl class="o-facts-row"><div><dt>Cash</dt><dd class="num ${r.cashAfter < 0 ? 'o-bad' : ''}">${money(r.cashAfter)}</dd><small class="num">was ${money(r.cashBefore)}</small></div>
        <div><dt>Rating</dt><dd class="num">${r.ratingAfter.toFixed(2)}</dd><small class="num ${rating < -0.005 ? 'o-warn' : ''}">${Math.abs(rating) < 0.005 ? 'no change' : `${rating > 0 ? '+' : '−'}${Math.abs(rating).toFixed(2)}`}</small></div>
        <div><dt>House standard</dt><dd class="num">${percent(r.houseStandard)}</dd><small>last 3 weeks</small></div></dl></header>
    <div class="o-report-body"><div class="o-report-left">
      ${opening ? h`<div class="o-banner ${r.grandOpening === 'failed' ? 'bad' : ''}"><strong>${r.grandOpening === 'passed' ? `${opening} is open` : `${opening} did not open yet`}</strong><p>${r.grandOpening === 'passed' ? 'The other nine sites are for sale.' : `${r.shift.averageQuality >= EMPIRE.grandOpeningQuality ? 'The drinks were good enough, but fewer than half your guests were served.' : `You averaged ${percent(r.shift.averageQuality)}. It takes ${percent(EMPIRE.grandOpeningQuality)}.`} Your barista tries again next week.`}</p></div>` : ''}
      ${sold ? h`<div class="o-banner bad"><strong>The bank sold ${nameOf(sold)}</strong><p>Two weeks closed below zero. You got half its cost back.</p></div>` : ''}
      ${b.cash < 0 && !sold ? h`<div class="o-banner bad"><strong>Cash is below zero</strong><p>If the next week also closes below zero, ${b.branches.length > 1 ? 'your newest branch is sold' : 'the business closes'}.</p></div>` : ''}
      <h3>On the floor</h3>${shift(r)}
      ${r.notes.length ? h`<h3>What happened</h3><ul class="o-notes">${r.notes.slice(0, 6).map((n) => h`<li>${n}</li>`)}</ul>` : ''}
      ${r.changes.length > 1 ? h`<h3>Why profit moved</h3><ul class="o-notes">${r.changes.slice(0, 5).map((c) => h`<li><span>${c.text} <em class="muted">${LINE_NAMES[c.line]}</em></span><b class="num">${signed(c.amount)}</b></li>`)}</ul>` : ''}
      ${r.loanPayment || r.capitalSpend ? h`<p class="muted">Also paid: ${[r.loanPayment ? `${money(Math.abs(r.loanPayment))} on the loan` : '', r.capitalSpend ? `${money(Math.abs(r.capitalSpend))} on branches and equipment` : ''].filter(Boolean).join(', ')}.</p>` : ''}
    </div><div class="o-report-right">
      <div class="o-pnl-head"><h3>${row ? row.name : single ? 'Profit and loss' : 'Whole company'}</h3>${row && !single ? button('Whole company', { type: 'ui/reportBranch', branchId: null }, { small: true, kind: 'ghost' }) : ''}</div>
      ${row ? h`<p class="muted">${count(Math.round(row.orders), 'order')}, drinks ${percent(row.drinkQuality)}, staff skill ${percent(row.staffSkill)}. ${row.note}</p>` : ''}
      ${pnlTable(pnl, previous)}
      ${row && !single ? h`<p class="muted">Tax and loan interest are counted for the whole company.</p>` : ''}
      ${r.branches.length ? h`<h3>${single ? 'Branch' : 'Branches'}</h3>${branches(r, ui.open, row?.branchId ?? null)}` : ''}
    </div></div>${close(state)}</div>`;

  function nameOf(id: string): string {
    const [, d, s] = id.split('-').map(Number);
    return r?.branches.find((x) => x.branchId === id)?.name ?? `${DISTRICTS[d - 1]?.name ?? 'a branch'} ${s + 1}`;
  }
}
const close = ({ auto }: Readonly<GameState>) => h`<footer>${button(auto.held ? 'Held open' : `Keep open (${Math.max(1, Math.ceil(auto.left))} s)`, { type: 'shell/setAuto', held: !auto.held }, { kind: 'ghost', id: 'hold-report' })}${button('Next week', { type: 'office/closeReport' }, { kind: 'primary', id: 'close-report' })}</footer>`;
function shift(r: WeeklyReport): Html {
  const t = r.shift.totals, lost = t.walkedOut + t.turnedAway;
  const facts: [string, string, boolean][] = [['Served', String(t.served), false], ['Lost', String(lost), lost > 0], ['Sent back', String(t.sentBack), t.sentBack > 0], ['Drink quality', t.served ? percent(r.shift.averageQuality) : '–', t.served > 0 && r.shift.averageQuality < 0.7], ['Patience left', t.served ? percent(r.shift.averagePatience) : '–', t.served > 0 && r.shift.averagePatience < 0.35]];
  return h`<dl class="o-facts-row">${facts.map(([name, value, warn]) => h`<div><dt>${name}</dt><dd class="num ${warn ? 'o-warn' : ''}">${value}</dd></div>`)}</dl>`;
}
function branches(r: WeeklyReport, open: Record<string, boolean>, selected: string | null): Html {
  const line = (x: BranchReport) => h`<button type="button" class="o-branch-row" data-testid="report-branch-${x.branchId}" aria-pressed="${selected === x.branchId ? 'true' : 'false'}" data-cmd="${JSON.stringify({ type: 'ui/reportBranch', branchId: x.branchId })}">
    <b>${x.name}${x.handMade ? h` <em>on screen</em>` : ''}</b><span class="num ${x.profit < 0 ? 'o-bad' : ''}">${signed(x.profit)}</span><small>${x.biggestChange ? `${x.biggestChange.text} ${signed(x.biggestChange.amount)}` : x.note}</small><small class="num">${x.rating.toFixed(1)}★ ${Math.round(x.orders).toLocaleString('en-US')} orders</small></button>`;
  const ordered = [...r.branches].sort((x, y) => x.profit - y.profit);
  if (ordered.length <= 10) return h`<div class="o-branch-rows">${ordered.map(line)}</div>`;
  return h`<div class="o-groups">${byDistrict(ordered, districtOf, (x) => x.profit < 0).map((g) => {
    const key = `report-${g.district}`, isOpen = !!open[key], worst = g.rows[0];
    return h`<div class="o-group"><button type="button" class="o-group-head" aria-expanded="${isOpen ? 'true' : 'false'}" data-cmd="${JSON.stringify({ type: 'ui/toggle', key, open: !isOpen })}"><b>${DISTRICTS[g.district - 1].name}</b><span>${count(g.rows.length, 'branch', 'branches')}</span><span class="${g.bad ? 'o-bad' : 'muted'}">${g.bad ? `${g.bad} losing money` : `Lowest ${signed(worst.profit)}`}</span><span class="num">${signed(g.rows.reduce((s, x) => s + x.profit, 0))}</span></button>${isOpen ? h`<div class="o-branch-rows">${g.rows.map(line)}</div>` : ''}</div>`;
  })}</div>`;
}
