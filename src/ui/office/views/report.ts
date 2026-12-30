import type { BranchReport, GameState, PnLLine, SystemId, WeeklyReport } from '../../../contract';
import { DISTRICTS, EMPIRE, ORDERS_PER_CUSTOMER, STOCK, SYSTEM_UNLOCKS } from '../../../data';
import { districtArt, glyph, type GlyphId, optionArt, supplierArt } from '../art';
import { pnlTable } from '../charts';
import { h, type Html, on } from '../html';
import { byDistrict, count, drinkQuality, money, percent, signed } from '../model';
import { button, cashSteps, confetti, drinkArt, empty, fact, talk } from '../parts';
import type { ViewContext } from '../uiState';
import { nextStep, smallStep } from '../steps';
import { row as offer, stepCard } from './runCard';
import { LINE_GLYPHS, LINE_NAMES } from '../words';

const newsOf = (): Partial<Record<SystemId, { name: string; art: Html }>> => ({
  'review-replies': { name: 'Iced matcha, and answers to reviews', art: drinkArt('iced-matcha-latte') }, hiring: { name: 'Pay, roster and training', art: optionArt('roster', 'full') }, suppliers: { name: 'Pick your supplier', art: supplierArt('green-hollow') },
});
/** The first reasons, and whatever is left in one line, so the list always adds up to the change it explains. */
function reasons(r: WeeklyReport, before: WeeklyReport): { amount: number; icon: GlyphId; text: string }[] {
  const all = r.profit - before.profit, top = r.changes.slice(0, r.changes.length > 3 ? 2 : 3).map((c) => ({ amount: c.amount, icon: LINE_GLYPHS[c.line], text: c.text })), rest = Math.round(all - top.reduce((n, c) => n + c.amount, 0));
  return Math.abs(rest) >= 5 ? [...top, { amount: rest, icon: 'rules', text: top.length ? 'Everything else.' : 'Small changes.' }] : top;
}
const GOOD = 0.75;
const districtOf = (row: BranchReport) => Number(row.branchId.split('-')[1]);
export function reportView({ state, ui }: ViewContext): Html {
  const b = state.business, r = b.reports.at(-1);
  if (!r) return h`<div class="o-report panel" data-testid="report">${empty('There is no report for this week.')}${close(state)}</div>`;
  const before = b.reports.at(-2) ?? null;
  const single = r.branches.length <= 1;
  const row = r.branches.find((x) => x.branchId === ui.reportBranch) ?? null;
  const pnl = row ? row.pnl : r.company, previous = row ? before?.branches.find((x) => x.branchId === row.branchId)?.pnl ?? null : before?.company ?? null;
  const sold = r.soldBranch, rating = Number(r.ratingAfter.toFixed(2)) - Number(r.ratingBefore.toFixed(2));
  const opening = r.grandOpening && DISTRICTS[Number(r.shift.branchId.split('-')[1]) - 1].name;
  const t = r.shift.totals, lost = t.walkedOut + t.turnedAway, cups = r.branches.reduce((n, x) => n + x.orders, 0);
  const best = r.changes.filter((c) => c.amount > 0).sort((x, y) => y.amount - x.amount)[0], worst = r.changes.filter((c) => c.amount < 0 && c.line !== 'tax').sort((x, y) => x.amount - y.amount)[0];
  const said = r.grandOpening === 'passed' ? `We did it! ${opening} is ours, boss!` : r.grandOpening === 'failed' ? 'So close. We try again next week.' : r.profit < 0 ? 'We spent more than we earned. Fewer costs or more guests, boss.' : r.shift.experiences.some((e) => e.causes.includes('out-of-stock')) ? `We ran out of ${ui.out.length ? ui.out.map((x) => STOCK[x].name.toLowerCase()).join(' and ') : 'something'}. A deeper stock budget helps.` : lost > 1 ? `${lost * ORDERS_PER_CUSTOMER} guests left without a drink. Faster tools would help.` : t.served && r.shift.averageQuality < 0.65 && drinkQuality(b) < GOOD && !(before && r.houseStandard > before.houseStandard + 0.005) ? 'My drinks were a bit off. A course would help.' : rating < -0.15 && r.profit > 0 ? 'Good money, but guests want better drinks.' : !before ? (r.profit > 0 ? 'A good first week, boss!' : 'We are still finding our feet.') : r.houseStandard > before.houseStandard + 0.03 ? 'Taste that! The training pays off.' : r.profit > before.profit ? 'Better than last week!' : worst ? `A bit less this time. ${worst.text}` : 'Steady money, boss. Every bit helps.';
  const cost = (...lines: PnLLine[]) => lines.reduce((n, line) => n + r.company[line], 0);
  const parts: { name: string; icon: GlyphId; value: number }[] = [{ name: 'Sales and tips', icon: 'coin', value: cost('sales', 'tips') }, { name: 'Ingredients', icon: 'leaf', value: cost('ingredients', 'waste') }, { name: 'Wages, rent, all else', icon: 'guest', value: 0 }];
  parts[2].value = r.profit - parts[0].value - parts[1].value;
  const flow = r.cashShown, NEWS = newsOf(), news = SYSTEM_UNLOCKS.filter((u) => u.week === b.week && NEWS[u.system]), details = !!ui.open.report;
  const earned: [string, boolean, string, string][] = [['Good drinks', t.served > 0 && Math.round(drinkQuality(b) * 100) >= GOOD * 100, `Your drink quality. ${percent(GOOD)} earns the star`, `${percent(drinkQuality(b))}, goal ${percent(GOOD)}`], ['Profit', r.profit > 0, 'More earned than spent', r.profit > 0 ? 'yes' : 'not yet'], ['Few walked out', t.served > 0 && lost <= 1, 'At most 100 guests left without a drink', `${lost * ORDERS_PER_CUSTOMER}, limit ${ORDERS_PER_CUSTOMER}`]];
  return h`<div class="o-report panel ${details ? 'wide' : ''}" data-testid="report">
    <header class="o-report-hero"><h2 class="o-ribbon ${r.profit < 0 ? 'bad' : ''}">Week ${r.week} ${r.profit < 0 ? 'was rough' : 'done!'}</h2>
      <div class="o-medal-stars" role="img" aria-label="${earned.filter((x) => x[1]).length} of 3 stars" data-testid="week-stars" data-stars="${earned.filter((x) => x[1]).length}">${earned.map(([name, on, tip, how]) => h`<span class="${on ? 'on' : ''}" data-tip="${tip}"><i>★</i><small>${name}</small><small class="num">${how}</small></span>`)}</div><strong class="num ${r.profit < 0 ? 'o-bad' : ''}" data-testid="report-profit">${signed(r.profit)}</strong>
      ${talk({ look: b.avatar, name: 'Head barista', mood: r.grandOpening === 'passed' ? 'happy' : r.profit < 0 ? 'sad' : lost > 1 ? 'worried' : 'happy', line: said })}</header>
    <div class="o-report-main">
      ${opening ? h`<div class="o-banner ${r.grandOpening === 'failed' ? 'bad' : 'won'}">${r.grandOpening === 'passed' ? h`<span class="o-art">${districtArt(Number(r.shift.branchId.split('-')[1]), 7, 1)}</span>${confetti}` : ''}<strong>${r.grandOpening === 'passed' ? `${opening} is open` : `${opening} did not open yet`}</strong><p>${r.grandOpening === 'passed' ? 'The other nine sites are for sale.' : `${r.shift.averageQuality >= EMPIRE.grandOpeningQuality ? 'The drinks were good enough, but fewer than half your guests were served.' : `You averaged ${percent(r.shift.averageQuality)}. It takes ${percent(EMPIRE.grandOpeningQuality)}.`} Your barista tries again next week.`}</p></div>` : ''}
      ${sold ? h`<div class="o-banner bad"><strong>The bank sold ${nameOf(sold)}</strong><p>Two weeks closed below zero. You got half its cost back.</p></div>` : ''}
      ${b.cash < 0 && !sold ? h`<div class="o-banner bad"><strong>Cash is below zero</strong><p>If the next week also closes below zero, ${b.branches.length > 1 ? 'your newest branch is sold' : 'the business closes'}.</p></div>` : ''}
      ${news.map((u) => h`<div class="o-news" data-testid="report-new"><span class="o-art">${NEWS[u.system]!.art}</span><span><i>New</i><b>${NEWS[u.system]!.name}</b></span></div>`)}
      <div class="o-sum">${parts.map((x) => h`<div class="${x.value < 0 ? 'bad' : 'good'}" data-testid="report-part" data-value="${x.value}">${glyph(x.icon)}<b class="num">${signed(x.value)}</b><small>${x.name}</small></div>`)}</div>
      ${flow && Math.abs(flow.after - flow.before) > 60 ? h`<div class="o-flow" data-testid="cash-flow" data-before="${Math.round(flow.before)}" data-after="${Math.round(flow.after)}">${glyph('coin')}<span class="num">${money(flow.before)}</span><i class="${flow.after < flow.before ? 'bad' : 'good'}"><b class="num">${signed(flow.after - flow.before)}</b> ${flow.after < flow.before ? 'stock for next week' : 'last sales, all cafes'}</i><span class="num">${money(flow.after)}</span></div>` : ''}
      ${stepCard(b)}${lost > 1 && nextStep(b) ? offer(smallStep(b, nextStep(b)!), 'treat', b) : ''}
      ${before && (best || worst) ? h`<div class="o-moved"><small>Against last week: ${signed(r.profit - before.profit)}</small>${reasons(r, before).map((c) => (h`<span class="${c.amount < 0 ? 'bad' : 'good'}" data-value="${c.amount}">${glyph(c.icon)}<b class="num">${signed(c.amount)}</b> ${c.text}</span>`))}</div>` : ''}
      ${ui.working.length ? h`<div class="o-worked" data-testid="report-worked"><small>Bought</small>${[...ui.working.filter((x) => x.what === 'branch'), ...ui.working.filter((x) => x.what !== 'branch').slice(-4)].map((x) => h`<span class="o-got" data-tip="${x.name}"><span class="o-art" role="img" aria-label="${x.name}">${x.art}</span><small>${x.gain}</small></span>`)}</div>` : ''}
    </div>
    ${details ? h`<div class="o-report-body"><div class="o-report-left">
      <div class="o-factbar">${fact('star', 'Rating, against last week. Good drinks, short waits and a clean room raise it', h`${Math.abs(rating) > 0.005 ? h`<small>${r.ratingBefore.toFixed(2)} →</small> ` : ''}${r.ratingAfter.toFixed(2)}`, rating > 0.005 ? 'good' : rating < -0.005 ? 'bad' : '')}${t.served ? fact('cup', 'Drink quality, against last week', h`<span data-testid="report-quality" data-value="${Math.round(drinkQuality(b) * 100)}">${before && Math.round(before.houseStandard * 100) !== Math.round(r.houseStandard * 100) ? h`<small>${percent(before.houseStandard)} →</small> ` : ''}${percent(drinkQuality(b))}</span>`, before && r.houseStandard > before.houseStandard + 0.005 ? 'good' : '') : ''}${fact('guest', 'Guests served in every cafe', Math.round(cups).toLocaleString('en-US'))}${lost ? fact('frown', 'Guests who left without a drink', (lost * ORDERS_PER_CUSTOMER).toLocaleString('en-US'), 'bad') : ''}${fact('coin', 'Cash now, with wages, rent and next week\'s stock paid', money(b.cash), b.cash < 0 ? 'bad' : '')}</div>
      ${cashSteps(r)}<h3>On the floor</h3>${shift(r)}
      ${r.notes.length ? h`<h3>What happened</h3><ul class="o-notes">${r.notes.slice(0, 6).map((n) => h`<li>${n}</li>`)}</ul>` : ''}
      ${r.changes.length > 1 ? h`<h3>Why profit moved</h3><ul class="o-notes">${r.changes.slice(0, 5).map((c) => h`<li><span>${c.text}</span><b class="num">${signed(c.amount)}</b></li>`)}</ul>` : ''}
      ${r.loanPayment || r.capitalSpend || r.dividend ? h`<p class="muted">Also paid: ${[r.loanPayment ? `${money(Math.abs(r.loanPayment))} on the loan` : '', r.dividend ? `${money(r.dividend)} to your investor` : '', r.capitalSpend ? `${money(Math.abs(r.capitalSpend))} on branches and equipment` : ''].filter(Boolean).join(', ')}.</p>` : ''}
    </div><div class="o-report-right">
      <div class="o-pnl-head"><h3>${row ? row.name : single ? 'Profit and loss' : 'Whole company'}</h3>${row && !single ? button('Whole company', { type: 'ui/reportBranch', branchId: null }, { small: true, kind: 'ghost' }) : ''}</div>
      ${row ? h`<p class="muted">${count(Math.round(row.orders), 'order')}, drinks ${percent(row.drinkQuality)}, staff skill ${percent(row.staffSkill)}. ${row.note}</p>` : ''}
      ${pnlTable(pnl, previous)}
      ${row && !single ? h`<p class="muted">Tax and loan interest are counted for the whole company.</p>` : ''}
      ${r.branches.length ? h`<h3>${single ? 'Branch' : 'Branches'}</h3>${branches(r, ui.open, row?.branchId ?? null)}` : ''}
    </div></div>` : ''}${close(state, details)}</div>`;

  function nameOf(id: string): string {
    const [, d, s] = id.split('-').map(Number);
    return r?.branches.find((x) => x.branchId === id)?.name ?? `${DISTRICTS[d - 1]?.name ?? 'a branch'} ${s + 1}`;
  }
}
const close = ({ auto }: Readonly<GameState>, details = false) => h`<footer>${button(details ? 'Hide details' : 'Details', { type: 'ui/reportDetails' }, { kind: 'ghost', id: 'report-details' })}<button type="button" class="o-key" data-testid="hold-report" aria-label="${auto.held ? 'Go on' : 'Stop time'}" data-tip="${auto.held ? 'Let time run' : 'Stop time'}" ${on({ type: 'shell/setAuto', held: !auto.held })}>${glyph(auto.held ? 'play' : 'pause')}</button>${button(auto.held ? 'Next week' : h`Next week <small class="num">in ${Math.max(1, Math.ceil(auto.left))} s</small>`, { type: 'office/closeReport' }, { kind: 'primary', id: 'close-report' })}</footer>`;
const guests = (n: number): string => (n * ORDERS_PER_CUSTOMER).toLocaleString('en-US');
function shift(r: WeeklyReport): Html {
  const t = r.shift.totals, lost = t.walkedOut + t.turnedAway;
  const facts: [string, string, boolean][] = [['Served', guests(t.served), false], ['Lost', guests(lost), lost > 0], ['Sent back', guests(t.sentBack), t.sentBack > 0], ['Patience left', t.served ? percent(r.shift.averagePatience) : '–', t.served > 0 && r.shift.averagePatience < 0.35]];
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
