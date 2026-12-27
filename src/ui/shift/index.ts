/** What floats over the live cafe: order bubbles, takings and short news. Nothing here needs a click. */
import type { GameEvent, GameState, UiModule } from '../../contract';
import { ORDERS_PER_CUSTOMER, STOCK } from '../../data';
import { formatMoney } from '../../selectors';
import { createBubbles } from './bubbles';
import { build, show } from './dom';
import { customerOf } from './model';
import { createScene } from './scene';
import './shift.css';
import { createToasts } from './toasts';

export function createShiftUi(): UiModule {
  let parts: { el: HTMLElement; bubbles: ReturnType<typeof createBubbles>; toasts: ReturnType<typeof createToasts> } | null = null;
  function announce(event: GameEvent, state: Readonly<GameState>): void {
    const { toasts, bubbles } = parts!;
    const name = (id: number) => (state.shift && customerOf(state.shift, id)?.name) || 'A guest';
    switch (event.type) {
      case 'drinkServed': {
        const total = (event.paid + event.tip) * ORDERS_PER_CUSTOMER;
        bubbles.float(total > 0 ? `+${formatMoney(Math.round(total))}` : 'On the house', 'good', `customer:${event.customerId}`);
        break;
      }
      case 'drinkSentBack': toasts.add(`${name(event.customerId)} sent it back.`, 'bad'); break;
      case 'customerLeft':
        if (event.reason === 'impatient') toasts.add(`${name(event.customerId)} got tired of waiting and left.`, 'bad');
        else if (event.reason === 'angry') toasts.add(`${name(event.customerId)} left angry.`, 'bad');
        break;
      case 'customerTurnedAway': toasts.add('No free seat. Someone walked past.', 'bad'); break;
      case 'dialogueClosed': if (event.line) toasts.add(`${name(event.customerId)}: “${event.line}”`, 'plain', 4); break;
      case 'itemOut': toasts.add(`Out of stock: ${STOCK[event.item].name}.`, 'bad', 5); break;
    }
  }
  const clear = () => { parts?.toasts.clear(); parts?.bubbles.clear(); };
  return {
    mount(ctx) {
      const { el } = build('<div class="shift-ui" data-testid="shift-ui" hidden></div>');
      parts = { el, bubbles: createBubbles(createScene(ctx)), toasts: createToasts() };
      el.append(parts.bubbles.el, parts.toasts.el);
      ctx.root.append(el);
    },
    update(state, view, dt) {
      if (!parts) return;
      const on = state.phase === 'shift' && state.shift !== null && view.camera === 'counter';
      show(parts.el, on);
      if (!on) return;
      parts.bubbles.update(state.shift!, dt);
      parts.toasts.update(dt);
    },
    onEvent(event, state) {
      if (!parts) return;
      if (event.type === 'stateReplaced' || event.type === 'phaseChanged') clear();
      if (state.phase === 'shift' && state.shift && state.view.camera === 'counter') announce(event, state);
    },
    onPick() {},
    dispose() { parts?.el.remove(); parts = null; },
  };
}
