/** The card in the corner: how the open cafe is doing, or when the next week starts. It is drawn on its own, several times a second. */
import type { GameState } from '../../../contract';
import { EMPIRE, MONEY, ORDERS_PER_CUSTOMER, SHIFT, SPEEDS } from '../../../data';
import { clamp, homeBranch } from '../../../selectors';
import { jarCash, jarSize } from '../../../sim/business/till';
import { glyph, jarArt } from '../art';
import { h, type Html, off, on } from '../html';
import { expectedCustomers, money, percent } from '../model';
import { button, fact, segmented } from '../parts';
import { nextStep } from '../steps';

export const inDanger = ({ phase, business: b }: Readonly<GameState>): boolean => b.negativeWeeks > 0 || (b.cash < 0 && phase !== 'shift');
/** Picture, bar and one button. The bar is your cash against the price. */
export function stepCard(b: GameState['business']): Html | '' {
  const s = nextStep(b);
  if (!s) return '';
  const ready = b.cash >= s.cost && !s.wait, share = s.wait ? s.wait.have / s.wait.need : clamp(b.cash / s.cost);
  return h`<div class="o-step ${ready ? 'ready' : ''}" data-testid="next-step" data-step="${s.id}" data-key="${s.id}">
    <span class="o-art">${s.art}</span><div><b>${s.name}</b><small>${s.why}</small></div>
    <button type="button" class="btn ${ready ? 'btn-primary' : ''} o-small num" data-testid="step-buy" ${off(!ready)} ${on(s.command)}>${money(s.cost)}</button>
    ${s.wait ? h`<span class="o-pips" data-testid="step-wait" data-have="${s.wait.have}" data-tip="${s.wait.why}">${Array.from({ length: s.wait.need }, (_, i) => h`<i class="${i < s.wait!.have ? 'on' : ''}">${glyph(i < s.wait!.have ? 'check' : 'chart')}</i>`)}<small>${s.wait.need} weeks with a profit</small></span>`
      : h`<span class="o-track"><u style="width:${(share * 100).toFixed(1)}%"></u></span>`}</div>`;
}
function jar(b: GameState['business']): Html {
  const size = jarSize(b);
  return h`<div class="o-jar" data-testid="tip-jar" data-have="${b.jar.have}" data-tip="Every guest leaves the stars they would give you. A full jar pays ${money(jarCash(b))}">${jarArt(b.jar.have / size)}<span class="o-track"><u style="width:${((b.jar.have / size) * 100).toFixed(1)}%"></u></span><b class="num">+${money(jarCash(b))}</b></div>`;
}
export function runCard(state: Readonly<GameState>): Html {
  const s = state.shift, b = state.business, home = homeBranch(b), danger = inDanger(state);
  const low = danger ? h`<div class="o-low"><strong>Below zero. ${b.negativeWeeks >= MONEY.negativeWeeksAllowed - 1 ? 'Last week to fix it' : 'Two weeks to fix it'}</strong>${button(b.loan ? 'Books' : 'Loan', { type: 'ui/tab', tab: 'books' }, { small: true, id: 'go-loan' })}</div>` : '';
  const controls = h`<div class="o-run-row">${segmented('Speed', SPEEDS.map((v) => ({ label: `${v}×`, id: `speed-${v}`, active: state.settings.speed === v, command: { type: 'shell/setSpeed', speed: v } })))}
    ${button('Pause', { type: 'shell/setPaused', paused: true }, { small: true, kind: 'ghost', id: 'pause', title: 'Esc' })}</div>`;
  if (state.phase === 'shift' && s) {
    const minutes = Math.floor((s.hour * 60) / 5) * 5, t = s.totals, lost = t.walkedOut + t.turnedAway;
    const quality = s.drinks.length ? s.drinks.reduce((sum, d) => sum + d.quality, 0) / s.drinks.length : null;
    const taken = (t.sales + t.tips - t.refunds - t.compensation) * ORDERS_PER_CUSTOMER;
    return h`<aside class="o-start panel ${danger ? 'danger' : ''}" data-testid="run-card">${low}
      <div class="o-run-day"><span class="num" data-testid="clock">${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}</span><span class="o-track"><u style="width:${(clamp(s.time / SHIFT.seconds) * 100).toFixed(1)}%"></u></span></div>
      <div class="o-factbar">${fact('coin', 'Taken this week', h`<span data-testid="till">${money(taken)}</span>`)}${fact('cup', `Cups sold. Each guest you see stands for ${ORDERS_PER_CUSTOMER}`, (t.served * ORDERS_PER_CUSTOMER).toLocaleString('en-US'))}${quality === null ? '' : fact('star', `Drink quality ${percent(quality)}`, percent(quality), quality < 0.6 ? 'bad' : '')}${lost ? fact('frown', 'Guests who left without a drink', String(lost), 'bad') : ''}</div>
      ${s.setup.grandOpening ? h`<p><strong>Grand opening.</strong> Needs ${percent(EMPIRE.grandOpeningQuality)} quality.</p>` : ''}
      ${jar(b)}${stepCard(b)}${controls}</aside>`;
  }
  const first = b.week === 1 && !b.history.length, open = b.inbox.length, closed = b.branches.every((x) => x.status === 'closed'), guests = expectedCustomers(b, home);
  return h`<aside class="o-start panel ${danger ? 'danger' : ''}" data-testid="run-card">${low}
    <div class="o-start-where"><strong data-testid="run-status">${open ? 'Your answer?' : first ? 'Ready to open' : state.auto.held ? 'On hold' : `Opens in ${Math.max(1, Math.ceil(state.auto.left))} s`}</strong>${closed ? h`<span class="o-bad">Closed this week</span>` : h`<span class="o-crowd" data-testid="expected-guests" data-value="${guests}" data-tip="About ${guests} guests this week. Seats, ambience and stars bring more">${Array.from({ length: guests }, () => glyph('guest'))}</span>`}</div>
    ${home.status === 'pending' ? h`<p><strong>Grand opening.</strong> Needs ${percent(EMPIRE.grandOpeningQuality)} quality.</p>` : ''}
    ${open ? '' : stepCard(b)}
    <div class="o-run-row">${button(open ? 'Skip and open' : 'Open now', { type: 'office/startShift' }, { kind: open ? 'ghost' : 'primary', id: 'start-shift' })}${first || open ? '' : button(state.auto.held ? 'Release' : 'Hold', { type: 'shell/setAuto', held: !state.auto.held }, { small: true, id: 'hold-week' })}</div>${first || open ? '' : controls}</aside>`;
}
