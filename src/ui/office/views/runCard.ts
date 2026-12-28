/** The card in the corner: how the open cafe is doing, or when the next week starts. It is drawn on its own, several times a second. */
import type { EventKind, GameState } from '../../../contract';
import { EMPIRE, MONEY, ORDERS_PER_CUSTOMER, SHIFT, SPEEDS } from '../../../data';
import { clamp, findBranch, homeBranch } from '../../../selectors';
import { jarCash, jarSize } from '../../../sim/business/till';
import { billArt, glyph, jarArt } from '../art';
import { h, type Html, off, on } from '../html';
import { expectedCustomers, money, percent } from '../model';
import { button, fact, segmented } from '../parts';
import { nextStep, perkStep, reserve, smallStep, type Step } from '../steps';

export const inDanger = ({ business: b }: Readonly<GameState>): boolean => b.negativeWeeks > 0 || b.cash < 0;
/** Picture, bar and one button. The bar is your cash against the price. */
export function stepCard(b: GameState['business'], more = true): Html | '' {
  const s = nextStep(b);
  if (!s) return '';
  const keep = reserve(b, s), ready = b.cash >= s.cost + keep && !s.wait, share = clamp(b.cash / (s.cost + keep));
  return h`<div class="o-step ${ready ? 'ready' : ''}" data-testid="next-step" data-step="${s.id}" data-key="${s.id}">
    <span class="o-art">${s.art}</span><div><b>${s.name}</b><small>${keep && !ready && !s.wait ? `+ ${money(keep)} safety` : s.why}</small></div>
    <button type="button" class="btn ${ready ? 'btn-primary' : ''} o-small num" data-testid="step-buy" ${off(!ready)} ${on(s.command)} ${keep && !ready && !s.wait ? h`data-tip="${money(s.cost + keep - b.cash)} to go. ${money(keep)} is safety money for a bad week"` : ''}>${!ready && !s.wait && b.cash >= s.cost ? `${money(s.cost + keep - b.cash)} to go` : money(s.cost)}</button>
    ${s.wait ? h`<span class="o-pips" data-testid="step-wait" data-have="${s.wait.have}" data-tip="${s.wait.why}">${Array.from({ length: s.wait.need }, (_, i) => h`<i class="${i < s.wait!.have ? 'on' : ''}">${glyph(i < s.wait!.have ? 'check' : 'chart')}</i>`)}<small>${s.wait.label}</small></span>`
      : h`<span class="o-track"><u style="width:${(share * 100).toFixed(1)}%"></u>${keep ? h`<em style="left:${((s.cost / (s.cost + keep)) * 100).toFixed(1)}%"></em><i style="left:${((s.cost / (s.cost + keep)) * 100).toFixed(1)}%"></i>` : ''}</span>`}</div>${more ? row(perkStep(b), 'perk', b) : ''}${ready ? '' : row(smallStep(b, s), 'treat', b)}`;
}
/** A second choice under the big one: a district upgrade, or something small while the big step is out of reach. */
function row(t: Step | null, id: 'treat' | 'perk', b: GameState['business']): Html | '' {
  return t ? h`<div class="o-treat ${id}" data-testid="${id}" data-key="${id}"><span class="o-art">${t.art}</span><div><b>${t.name}</b><small>${t.why}</small></div><button type="button" class="btn o-small num" data-testid="${id}-buy" ${off(t.cost > b.cash)} ${on(t.command)}>${money(t.cost)}</button></div>` : '';
}
function jar(b: GameState['business']): Html {
  const size = jarSize(b);
  return h`<div class="o-meter" data-testid="tip-jar" data-have="${b.jar.have}" data-tip="Every guest leaves the stars they would give you. A full jar pays ${money(jarCash(b))}">${jarArt(b.jar.have / size)}<span class="o-track"><u style="width:${((b.jar.have / size) * 100).toFixed(1)}%"></u></span><small>Stars</small><b class="num">+${money(jarCash(b))}</b></div>`;
}
/** Sales pay wages, rent and stock first. What is left over goes to cash. */
function costs(b: GameState['business']): Html | '' {
  const { till } = b;
  if (!till?.due) return '';
  const done = till.covered >= till.due;
  return h`<div class="o-meter costs ${done ? 'done' : ''}" data-testid="costs" data-have="${Math.round(till.covered)}" data-tip="${done ? 'Wages, rent, stock and tax are paid. The rest of the week is profit' : `Wages, rent, stock and tax: ${money(till.due)} this week. Each sale pays a part, the rest is yours`}">${billArt}<span class="o-track"><u style="width:${((till.covered / till.due) * 100).toFixed(1)}%"></u></span><small>Bills</small><b class="num">${done ? 'Paid' : h`${money(till.covered)}<small> / ${money(till.due)}</small>`}</b></div>`;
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
export function runCard(state: Readonly<GameState>): Html {
  const s = state.shift, b = state.business, home = homeBranch(b), danger = inDanger(state);
  const low = danger ? h`<div class="o-low"><strong>${b.cash < 0 ? 'Below zero. ' : ''}${b.negativeWeeks >= MONEY.negativeWeeksAllowed - 1 ? 'Finish this week above zero' : 'You have until next week to fix it'}</strong>${button(b.loan ? 'Books' : 'Loan', { type: 'ui/tab', tab: 'books' }, { small: true, id: 'go-loan' })}</div>` : '';
  const controls = h`<div class="o-run-row">${segmented('Speed', SPEEDS.map((v) => ({ label: `${v}×`, id: `speed-${v}`, active: state.settings.speed === v, command: { type: 'shell/setSpeed', speed: v } })))}
    ${button('Pause', { type: 'shell/setPaused', paused: true }, { small: true, kind: 'ghost', id: 'pause', title: 'Esc' })}</div>`;
  if (state.phase === 'shift' && s) {
    const minutes = Math.floor((s.hour * 60) / 5) * 5, t = s.totals, lost = t.walkedOut + t.turnedAway;
    const taken = (t.sales + t.tips - t.refunds - t.compensation) * ORDERS_PER_CUSTOMER;
    return h`<aside class="o-start panel ${danger ? 'danger' : ''}" data-testid="run-card">${low}
      <small class="o-here" data-testid="cafe-name">${findBranch(b, s.setup.branchId)?.name ?? ''}</small><div class="o-run-day"><span class="num" data-testid="clock">${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}</span><span class="o-track"><u style="width:${(clamp(s.time / SHIFT.seconds) * 100).toFixed(1)}%"></u></span></div>
      <div class="o-factbar">${fact('coin', 'Taken this week', h`<span data-testid="till">${money(taken)}</span>`)}${fact('guest', `Guests served. Each one you see stands for ${ORDERS_PER_CUSTOMER}`, (t.served * ORDERS_PER_CUSTOMER).toLocaleString('en-US'))}${mood(b)}${news(b)}${lost ? fact('frown', `${lostWhy(s).tip}`, h`${(lost * ORDERS_PER_CUSTOMER).toLocaleString('en-US')} <small>${lostWhy(s).word}</small>`, 'bad') : ''}</div>
      ${s.setup.grandOpening ? opening(s) : ''}
      <div class="o-meters">${costs(b)}${jar(b)}</div>${stepCard(b)}${controls}</aside>`;
  }
  const view = state.view.camera, first = b.week === 1 && !b.history.length, open = b.inbox.length, closed = b.branches.every((x) => x.status === 'closed'), guests = expectedCustomers(b, home);
  return h`<aside class="o-start panel ${danger ? 'danger' : ''}" data-testid="run-card">${low}
    <div class="o-start-where"><span><small data-testid="cafe-name">${home.name}</small><strong data-testid="run-status">${open ? h`Your answer?` : first ? 'Ready to open' : state.auto.held ? 'On hold' : `Opens in ${Math.max(1, Math.ceil(state.auto.left))} s`}</strong></span>${closed ? h`<span class="o-bad">Closed this week</span>` : h`<span class="o-crowd" data-testid="expected-guests" data-value="${guests}" data-tip="About ${guests * ORDERS_PER_CUSTOMER} guests this week. Seats, ambience and stars bring more"><b class="num">${(guests * ORDERS_PER_CUSTOMER).toLocaleString('en-US')}</b>${Array.from({ length: Math.min(10, guests) }, () => glyph('guest'))}</span>`}</div>
    ${news(b).length ? h`<div class="o-factbar">${news(b)}</div>` : ''}
    ${home.status === 'pending' ? h`<p><strong>Grand opening.</strong> Needs ${percent(EMPIRE.grandOpeningQuality)} quality.</p>` : ''}
    ${open ? '' : stepCard(b)}
    <div class="o-run-row">${open && view === 'map' ? button('Hear them out', { type: 'ui/close' }, { kind: 'primary', id: 'go-request' }) : ''}${button(open ? 'Skip and open' : 'Open now', { type: 'office/startShift' }, { kind: open ? 'ghost' : 'primary', id: 'start-shift' })}${first || open ? '' : button(state.auto.held ? 'Release' : 'Hold', { type: 'shell/setAuto', held: !state.auto.held }, { small: true, id: 'hold-week' })}</div>${first || open ? '' : controls}</aside>`;
}
