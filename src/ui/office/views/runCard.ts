/** The card in the corner: how the open cafe is doing, or when the next week starts. It is drawn on its own, several times a second. */
import type { GameState } from '../../../contract';
import { EMPIRE, ORDERS_PER_CUSTOMER, SHIFT, SPEEDS } from '../../../data';
import { clamp, homeBranch } from '../../../selectors';
import { h, type Html } from '../html';
import { count, expectedCustomers, money, percent } from '../model';
import { button, segmented } from '../parts';

export function runCard(state: Readonly<GameState>): Html {
  const s = state.shift, b = state.business, home = homeBranch(b);
  const controls = h`<div class="o-run-row">${segmented('Speed', SPEEDS.map((v) => ({ label: `${v}×`, id: `speed-${v}`, active: state.settings.speed === v, command: { type: 'shell/setSpeed', speed: v } })))}
    ${button('Pause', { type: 'shell/setPaused', paused: true }, { small: true, kind: 'ghost', id: 'pause', title: 'Esc' })}</div>`;
  if (state.phase === 'shift' && s) {
    const minutes = Math.floor((s.hour * 60) / 5) * 5, t = s.totals, lost = t.walkedOut + t.turnedAway;
    const quality = s.drinks.length ? s.drinks.reduce((sum, d) => sum + d.quality, 0) / s.drinks.length : null;
    const taken = (t.sales + t.tips - t.refunds - t.compensation) * ORDERS_PER_CUSTOMER;
    return h`<aside class="o-start panel" data-testid="run-card"><div class="o-start-where"><span class="muted">${s.setup.grandOpening ? 'Grand opening' : 'Open now'}</span><strong>${b.branches.find((x) => x.id === s.setup.branchId)?.name}</strong></div>
      <div class="o-run-day"><span class="num" data-testid="clock">${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}</span><span class="o-track"><u style="width:${(clamp(s.time / SHIFT.seconds) * 100).toFixed(1)}%"></u></span></div>
      <dl class="o-facts-row"><div><dt>Taken</dt><dd class="num" data-testid="till">${money(taken)}</dd></div><div><dt>Served</dt><dd class="num">${t.served}</dd></div><div><dt>Lost</dt><dd class="num ${lost ? 'o-warn' : ''}">${lost}</dd></div><div><dt>Quality</dt><dd class="num">${quality === null ? '–' : percent(quality)}</dd></div></dl>
      ${s.setup.grandOpening ? h`<p>Needs ${percent(EMPIRE.grandOpeningQuality)} quality to open the district.</p>` : ''}${controls}</aside>`;
  }
  const first = b.week === 1 && !b.history.length, open = b.inbox.length, closed = b.branches.every((x) => x.status === 'closed');
  return h`<aside class="o-start panel" data-testid="run-card"><div class="o-start-where"><span class="muted">Week ${b.week}</span><strong>${home.name}</strong></div>
    <p data-testid="run-status">${first ? 'Your team is ready. Open the doors, then spend whenever you like.' : open ? `${count(open, 'request')} for money ${open === 1 ? 'waits' : 'wait'} for your answer.` : state.auto.held ? 'On hold until you open.' : `Opens in ${Math.max(1, Math.ceil(state.auto.left))} s.`}</p>
    ${closed ? h`<p class="o-bad">Every branch is closed this week.</p>` : h`<p>Expect about ${expectedCustomers(b, home)} guests.</p>`}
    ${home.status === 'pending' ? h`<p><strong>Grand opening.</strong> Your barista needs ${percent(EMPIRE.grandOpeningQuality)} quality or better.</p>` : ''}
    <div class="o-run-row">${button(open ? 'Turn down and open' : 'Open now', { type: 'office/startShift' }, { kind: 'primary', id: 'start-shift' })}${first || open ? '' : button(state.auto.held ? 'Release' : 'Hold', { type: 'shell/setAuto', held: !state.auto.held }, { small: true, id: 'hold-week' })}</div>${first ? '' : controls}</aside>`;
}
