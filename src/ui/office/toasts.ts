import type { GameEvent, GameState } from '../../contract';
import { DISTRICTS, STOCK } from '../../data';
import { findBranch, homeBranch } from '../../selectors';
import { money } from './model';

export interface Toast { text: string; bad?: boolean }
/** Short news for things the open screen does not already show. */
export function toastFor(event: GameEvent, state: Readonly<GameState>): Toast | null {
  const b = state.business, home = homeBranch(b)?.id;
  switch (event.type) {
    case 'actionRejected': return { text: event.reason, bad: true };
    case 'branchOpened': return { text: `${findBranch(b, event.branchId)?.name ?? 'A new branch'} is yours. That makes ${event.count}.` };
    case 'branchSold': return event.forced ? null : { text: `Sold for ${money(event.refund)}.` };
    case 'districtUnlocked': return { text: `${DISTRICTS[event.district - 1].name} is ready for its first cafe.` };
    case 'milestone': return event.branches > 1 ? { text: `${event.branches} cafes. Look at what changed on your street and map.` } : null;
    case 'staffQuit': return event.branchId === home ? { text: `${event.name} quit. ${event.why}`, bad: true } : null;
    case 'staffHired': return event.branchId === home ? { text: 'Somebody new started. They take 3 weeks to settle in.' } : null;
    case 'stockLate': return event.branchId === home ? { text: `${STOCK[event.item].name} is running a week late.`, bad: true } : null;
    case 'purchase': return event.what === 'course' ? { text: 'Booked. Your barista is better from the next week.' } : event.what === 'furniture' ? { text: state.phase === 'shift' ? 'Bought. It goes in tonight.' : 'Bought and placed.' } : null;
    default: return null;
  }
}
const SECONDS = 4, LIMIT = 3;
export function createToasts(): { el: HTMLElement; show(t: Toast): void; update(dt: number): void; clear(): void } {
  const el = document.createElement('div');
  el.className = 'o-toasts';
  el.setAttribute('role', 'status');
  let live: { node: HTMLElement; left: number }[] = [];
  const drop = (n: number) => { for (const t of live.splice(0, n)) t.node.remove(); };
  return {
    el,
    show({ text, bad }) {
      const same = live.find((t) => t.node.textContent === text);
      if (same) { same.left = SECONDS; return; }
      const node = Object.assign(document.createElement('p'), { className: `panel ${bad ? 'bad' : ''}`, textContent: text });
      el.append(node);
      live.push({ node, left: SECONDS });
      if (live.length > LIMIT) drop(1);
    },
    update(dt) {
      for (const t of live) t.left -= dt;
      live = live.filter((t) => t.left > 0 || (t.node.remove(), false));
    },
    clear() { drop(live.length); },
  };
}
