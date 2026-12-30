/** The card in the corner: how the open cafe is doing, or when the next week starts. It is drawn on its own, several times a second. */
import type { EventKind, GameState } from '../../../contract';
import { AUTO, EMPIRE, MONEY, ORDERS_PER_CUSTOMER, SHIFT, SPEEDS } from '../../../data';
import { clamp, findBranch, homeBranch } from '../../../selectors';
import { jarCash, jarSize } from '../../../sim/business/till';
import { billArt, glyph, jarArt } from '../art';
import { h, type Html, off, on } from '../html';
import { expectedCustomers, money, percent } from '../model';
import { button, fact } from '../parts';
import { nextStep, perkStep, reserve, smallStep, type Step } from '../steps';
import type { Command } from '../uiState';

export const inDanger = ({ business: b }: Readonly<GameState>): boolean => b.negativeWeeks > 0 || b.cash < 0;
export interface CardLook { folded: boolean; locked: boolean; more: boolean }
/** Picture, bar and one button. The bar is your cash against the price. Its size never changes, so the button stays under the pointer. */
export function stepCard(b: GameState['business'], locked = false): Html | '' {
  const s = nextStep(b);
  if (!s) return '';
  const keep = reserve(b, s), short = s.cost - b.cash, can = short <= 0 && !s.wait, ready = can && b.cash >= s.cost + keep, share = clamp(b.cash / s.cost);
  const word = s.wait ? s.wait.label : short > 0 ? `${money(short)} to go` : locked ? 'Bought!' : ready ? 'You can afford it' : `Leaves only ${money(-short)}`;
  return h`<div class="o-step ${ready ? 'ready' : can ? 'risky' : ''}" data-testid="next-step" data-step="${s.id}">
    <span class="o-art">${s.art}</span><div><small>Next goal</small><b>${s.name}</b><small>${s.why}</small></div>
    ${ready || locked ? h`<span class="o-have">${glyph('check')} ${word}</span>` : h`<span class="o-track" role="img" aria-label="${money(Math.min(b.cash, s.cost))} of ${money(s.cost)}">${s.wait ? h`<span class="o-pips" data-testid="step-wait" data-have="${s.wait.have}" data-tip="${s.wait.why}">${Array.from({ length: s.wait.need }, (_, i) => h`<i class="${i < s.wait!.have ? 'on' : ''}">${glyph(i < s.wait!.have ? 'check' : 'chart')}</i>`)}</span>` : h`<u style="width:${(share * 100).toFixed(1)}%"></u>`}<em>${word}</em></span>`}
    <button type="button" class="btn ${ready ? 'btn-primary' : can ? 'btn-gold' : ''} num ${locked ? 'settling' : ''}" data-testid="step-buy" ${off(!can || locked)} ${on(s.command)} ${can && !ready ? h`data-tip="A bad week could take you below zero"` : ''}>${locked ? h`${glyph('check')}` : h`${s.verb} <span>${money(s.cost)}</span>`}</button></div>`;
}
/** A second choice under the big one: a district upgrade, or something small while the big step is out of reach. */
export function row(t: Step | null, id: 'treat' | 'perk', b: GameState['business']): Html | '' {
  return t ? h`<div class="o-treat ${id}" data-testid="${id}" data-key="${id}"><span class="o-art">${t.art}</span><div><b>${t.name}</b><small>${t.why}</small></div><button type="button" class="btn btn-primary o-small num" data-testid="${id}-buy" ${off(t.cost > b.cash)} ${on(t.command)}>${money(t.cost)}</button></div>` : '';
}
/** Fills with the stars guests leave. Full, it waits for a tap. */
function jar(b: GameState['business']): Html {
  const size = jarSize(b), full = b.jar.have >= size;
  return h`<button type="button" class="o-jar ${full ? 'full' : ''}" data-testid="tip-jar" data-have="${b.jar.have}" ${off(!full)} ${on({ type: 'office/openJar' })} data-tip="${full ? 'Tap to empty it' : `Guests leave the stars they would give you. A full jar pays ${money(jarCash(b))}`}">${jarArt(b.jar.have / size)}<b class="num">${full ? 'Tap!' : `${b.jar.have}/${size}`}</b></button>`;
}
/** Sales pay wages, rent and stock first. What is left over goes to cash. */
function costs(b: GameState['business']): Html | '' {
  const { till } = b;
  if (!till?.due) return '';
  const done = till.covered >= till.due;
  return h`<div class="o-meter costs ${done ? 'done' : ''}" data-testid="costs" data-have="${Math.round(till.covered)}" data-tip="${done ? 'Wages, rent, stock and tax are paid. The rest of the week is profit' : `Wages, rent, stock and tax of this cafe: ${money(till.due)}. Each sale pays a part of them, the rest is yours at once`}">${billArt}<span class="o-track"><u style="width:${((till.covered / till.due) * 100).toFixed(1)}%"></u></span><small>This week's costs</small><b class="num">${done ? 'Paid' : h`${money(till.covered)}<small> / ${money(till.due)}</small>`}</b></div>`;
}
/** The most common reason to leave, and what helps against it. */
function lostWhy(s: NonNullable<GameState['shift']>): { word: string; tip: string } {
  const gone = s.experiences.filter((e) => e.outcome !== 'served'), n = (o: string) => gone.filter((e) => e.outcome === o).length;
  if (gone.some((e) => e.causes.includes('out-of-stock'))) return { word: 'sold out', tip: 'Their drink was sold out. A deeper stock budget helps' };
  if (n('turned-away') >= Math.max(1, gone.length / 2)) return { word: 'no seat', tip: 'Every seat was taken. More tables help' };
  if (n('walked-out') >= gone.length / 2) return { word: 'waited', tip: 'They waited too long. Faster tools or a nicer room help' };
  return { word: 'unhappy', tip: 'The drink was wrong. Courses and a fine sieve help' };
}
/** The drinks of this week against the bar for a new district. */
function opening(s: NonNullable<GameState['shift']>): Html {
  const now = s.drinks.length ? s.drinks.reduce((n, d) => n + d.quality, 0) / s.drinks.length : 0, need = EMPIRE.grandOpeningQuality, good = now >= need;
  return h`<div class="o-opening ${good ? 'good' : ''}" data-testid="opening" data-value="${Math.round(now * 100)}"><b>Grand opening</b><span class="num">${now ? percent(now) : '…'}<small> / ${percent(need)}</small></span><span class="o-track"><u style="width:${(now * 100).toFixed(1)}%"></u><i style="left:${need * 100}%"></i></span></div>`;
}
/** The team on screen, so an offer that costs mood has a place to show it. */
function mood(b: GameState['business']): Html {
  const crew = homeBranch(b).staff, v = crew.reduce((n, x) => n + x.morale, 0) / Math.max(1, crew.length);
  return fact(v < 0.4 ? 'frown' : v < 0.55 ? 'meh' : 'smile', 'Mood of the team. Happy people work better and stay', String(Math.round(v * 100)), v < 0.4 ? 'bad' : '');
}
const NEWS_NAMES: Partial<Record<EventKind, string>> = { 'office-opening': 'New office', 'street-festival': 'Festival', roadworks: 'Roadworks', 'transport-strike': 'Strike', 'viral-review': 'Viral review', 'rival-opens': 'Rival nearby', 'holiday-rush': 'Holidays' };
/** What is going on in town, and what it does to the number of guests. */
function news(b: GameState['business']): Html[] {
  const home = homeBranch(b);
  return b.events.filter((e) => e.demand !== 1 && e.startWeek <= b.week && e.endWeek >= b.week && (e.branchId === null || e.branchId === home.id) && (e.district === null || e.district === home.district)).slice(0, 2)
    .map((e) => fact(e.demand > 1 ? 'smile' : 'frown', `${e.title}. ${e.detail}`, h`<small>${NEWS_NAMES[e.kind] ?? e.title.split(/ on | in | at |[,.:]/)[0]}</small> ${e.demand > 1 ? '+' : '−'}${Math.round(Math.abs(e.demand - 1) * 100)}%`, e.demand > 1 ? 'good' : 'bad'));
}
/** A clock face. The green part is the day so far, or the time until the doors open. */
const dial = (share: number, word: string): Html => { const at = clamp(share, 0.001, 0.999) * Math.PI * 2; return h`<svg class="o-dial" viewBox="0 0 48 48" role="img" aria-label="${word}"><circle cx="24" cy="24" r="21" fill="#fffdf5" stroke="#2a1708" stroke-width="4"/><path d="M24 24 V6 A18 18 0 ${share > 0.5 ? 1 : 0} 1 ${(24 + 18 * Math.sin(at)).toFixed(2)} ${(24 - 18 * Math.cos(at)).toFixed(2)} Z" fill="#8cc152"/><path d="M24 24 L${(24 + 15 * Math.sin(at)).toFixed(2)} ${(24 - 15 * Math.cos(at)).toFixed(2)}" stroke="#2a1708" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="24" r="3.500" fill="#2a1708"/></svg>`; };
/** Always the same four rows at the same height: time, bills or doors, goal, controls. Numbers for the curious sit behind the dots. */
export function runCard(state: Readonly<GameState>, { folded, locked, more }: CardLook): Html {
  const s = state.phase === 'shift' ? state.shift : null, b = state.business, home = homeBranch(b), danger = inDanger(state), first = b.week === 1 && !b.history.length, asks = !s && b.inbox.length > 0;
  const low = danger ? h`<div class="o-low"><strong>${b.cash < 0 ? 'Below zero. ' : ''}${b.negativeWeeks >= MONEY.negativeWeeksAllowed - 1 ? 'Finish this week above zero' : 'You have until next week to fix it'}</strong>${button('Bank', { type: 'ui/tab', tab: 'bank' }, { small: true, kind: 'primary', id: 'go-loan' })}</div>` : '';
  const guests = expectedCustomers(b, home), closed = b.branches.every((x) => x.status === 'closed'), over = s?.status === 'done', stopped = !s && !first && !asks && state.auto.held;
  const minutes = s ? Math.floor((s.hour * 60) / 5) * 5 : 0, clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const wait = Math.max(1, Math.ceil(state.auto.left)), where = findBranch(b, s?.setup.branchId ?? home.id)?.name ?? home.name;
  const word = over ? 'Closed' : s ? clock : asks ? (b.inbox[0].staffId ? 'Your team asks' : 'A visitor asks') : closed ? 'Closed this week' : first ? 'Ready to open' : stopped ? 'Time stopped' : folded ? 'Waits for you' : `Opens in ${wait} s`;
  const time = h`<div class="o-now">${dial(s ? s.time / SHIFT.seconds : first || asks || folded ? 0 : 1 - state.auto.left / AUTO.officeSeconds, word)}<div><small data-testid="cafe-name">${where}</small><strong data-testid="${s ? 'clock' : 'run-status'}">${word}</strong></div>${jar(b)}</div>`;
  const doors = over ? button('See the report', { type: 'ui/close' }, { kind: 'primary', id: 'see-report' }) : s ? costs(b)
    : asks ? h`${folded ? button('Hear them out', { type: 'ui/close' }, { kind: 'primary', id: 'go-request' }) : ''}${button(b.inbox.length > 1 ? 'Skip all' : 'Skip', { type: 'office/startShift' }, { kind: 'plain', id: 'start-shift', title: 'Open without an answer' })}` : button('Open now', { type: 'office/startShift' }, { kind: 'primary', id: 'start-shift' });
  const stop: Command = s ? { type: 'shell/setPaused', paused: true } : { type: 'shell/setAuto', held: !state.auto.held };
  const controls = h`<div class="o-controls"><button type="button" class="o-key" data-testid="${s ? 'pause' : 'hold-week'}" aria-label="${stopped ? 'Go on' : 'Stop time'}" data-tip="${stopped ? 'Let time run' : 'Stop time'}" ${off((!s && (first || asks)) || over)} ${on(stop)}>${glyph(stopped ? 'play' : 'pause')}</button>
    <span class="o-speeds" role="group" aria-label="Speed">${SPEEDS.map((v) => h`<button type="button" class="o-key num" data-testid="speed-${v}" aria-pressed="${state.settings.speed === v ? 'true' : 'false'}" ${on({ type: 'shell/setSpeed', speed: v })}>${v}×</button>`)}</span>
    <button type="button" class="o-key" data-testid="card-more" ${off(asks && !folded)} aria-label="${more ? 'Less' : 'More'}" aria-expanded="${more ? 'true' : 'false'}" data-tip="${more ? 'Hide the numbers' : 'Guests, mood, news and small buys'}" ${on({ type: 'ui/toggle', key: 'card', open: !more })}>${glyph(more ? 'down' : 'dots')}</button></div>`;
  const step = nextStep(b), t = s?.totals, lost = t ? t.walkedOut + t.turnedAway : 0;
  const taken = t ? (t.sales + t.tips - t.refunds - t.compensation) * ORDERS_PER_CUSTOMER : 0;
  const extra = more ? h`<div class="o-extra">
      <div class="o-factbar">${s && t ? h`${fact('coin', 'Taken this week', h`<span data-testid="till">${money(taken)}</span>`)}${fact('guest', `Guests served. Each one you see stands for ${ORDERS_PER_CUSTOMER}`, (t.served * ORDERS_PER_CUSTOMER).toLocaleString('en-US'))}${lost ? fact('frown', `${lostWhy(s).tip}`, h`${(lost * ORDERS_PER_CUSTOMER).toLocaleString('en-US')} <small>${lostWhy(s).word}</small>`, 'bad') : ''}` : ''}${mood(b)}${news(b)}</div>
      ${row(perkStep(b), 'perk', b)}${step ? row(smallStep(b, step), 'treat', b) : ''}</div>` : '';
  return h`<aside class="o-start panel ${danger ? 'danger' : ''}" data-testid="run-card">${low}${extra}${s?.setup.grandOpening ? opening(s) : home.status === 'pending' && !s ? h`<p class="o-due"><strong>Grand opening!</strong> Needs ${percent(EMPIRE.grandOpeningQuality)} quality</p>` : ''}${time}<div class="o-doors">${doors}${!s && !asks && !closed ? h`<span class="o-crowd" data-testid="expected-guests" data-value="${guests}" data-tip="About ${guests * ORDERS_PER_CUSTOMER} guests this week. Seats, ambience and stars bring more">${glyph('guest')}<b class="num">${(guests * ORDERS_PER_CUSTOMER).toLocaleString('en-US')}</b></span>` : ''}</div>${step?.wait && !more ? row(smallStep(b, step), 'treat', b) : ''}${stepCard(b, locked)}${controls}</aside>`;
}
