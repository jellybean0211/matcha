import type { FurnitureKind, GameEvent, GameState, UpgradeId } from '../../contract';
import { DISTRICTS, RECIPES, STOCK, UPGRADES } from '../../data';
import { FURNITURE } from '../../floor';
import { findBranch, homeBranch } from '../../selectors';
import { billArt, courseArt, districtArt, furnitureArt, jarArt, stockArt, upgradeArt } from './art';
import { h, type Html } from './html';
import { expectedCustomers, money } from './model';
import { drinkArt } from './parts';
import type { DrinkId } from '../../contract';

/** `big` news takes the middle of the screen for a moment. */
export interface Toast { text: string; title?: string; art?: Html; bad?: boolean; big?: boolean }
export function toastFor(event: GameEvent, state: Readonly<GameState>): Toast | null {
  const b = state.business, home = homeBranch(b)?.id, later = state.phase === 'shift' ? 'From next week' : '';
  switch (event.type) {
    case 'actionRejected': return { text: event.reason, bad: true };
    case 'branchOpened': { const x = findBranch(b, event.branchId); return { big: true, title: x?.name ?? 'New cafe', text: `Cafe ${event.count} of 100`, art: districtArt(x?.district ?? 1, 3, 3) }; }
    case 'branchSold': return event.forced ? null : { text: `Sold for ${money(event.refund)}.` };
    case 'districtUnlocked': return { big: true, title: DISTRICTS[event.district - 1].name, text: 'New district for sale', art: districtArt(event.district, 5, 0) };
    case 'milestone': return event.branches > 1 ? { big: true, title: `${event.branches} cafes!`, text: 'Look at what changed on your street', art: districtArt(1, 5, 5) } : null;
    case 'tipJar': return { title: `Tip jar +${money(event.cash)}`, text: 'From happy guests', art: jarArt(1) };
    case 'billsPaid': return { title: `−${money(event.amount)}`, text: 'Wages and rent paid', art: billArt };
    case 'staffQuit': return event.branchId === home ? { text: `${event.name} quit. ${event.why}`, bad: true } : null;
    case 'staffHired': return event.branchId === home ? { text: 'Somebody new started. They take 3 weeks to settle in.' } : null;
    case 'stockLate': return event.branchId === home ? { text: `${STOCK[event.item].name} is running a week late.`, art: stockArt(event.item), bad: true } : null;
    case 'purchase': switch (event.what) {
      case 'course': return { title: 'Barista trained', text: later || 'Better drinks everywhere', art: courseArt(b.courses - 1) };
      case 'furniture': { const f = FURNITURE[event.id as FurnitureKind]; return f ? { title: f.name, text: later || `${f.seats.length ? `+${f.seats.length} seats. ` : ''}About ${expectedCustomers(b, homeBranch(b))} guests now`, art: furnitureArt(event.id as FurnitureKind) } : null; }
      case 'recipe': return { title: RECIPES[event.id as DrinkId].name, text: later || 'On the menu now', art: drinkArt(event.id as DrinkId) };
      case 'upgrade': return { title: UPGRADES[event.id as UpgradeId].name, text: later || UPGRADES[event.id as UpgradeId].effect, art: upgradeArt(event.id as UpgradeId) };
      default: return null;
    }
    default: return null;
  }
}
const SECONDS = 3.6, LIMIT = 3;
export function createToasts(): { el: HTMLElement; show(t: Toast): void; update(dt: number): void; clear(): void } {
  const el = document.createElement('div');
  el.className = 'o-toasts';
  el.setAttribute('role', 'status');
  let live: { node: HTMLElement; left: number; big: boolean }[] = [];
  const drop = (n: number) => { for (const t of live.splice(0, n)) t.node.remove(); };
  return {
    el,
    show({ text, title, art, bad, big }) {
      const key = `${title ?? ''}${text}`, same = live.find((t) => t.node.dataset.key === key);
      if (same) { same.left = SECONDS; return; }
      const node = document.createElement('div');
      node.className = `o-pop panel ${bad ? 'bad' : ''} ${big ? 'big' : ''}`;
      node.dataset.key = key;
      node.innerHTML = h`${art ? h`<span class="o-art">${art}</span>` : ''}<span>${title ? h`<b>${title}</b>` : ''}<p>${text}</p></span>${big ? h`<span class="o-confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => h`<i style="--a:${i * 15 + (i % 3) * 5}deg;--d:${120 + ((i * 37) % 90)}px;--c:${['#9ccb5f', '#e6c25a', '#ec9fb2', '#8fc6dc'][i % 4]}"></i>`)}</span>` : ''}`.text;
      el.append(node);
      live.push({ node, left: SECONDS, big: !!big });
      const small = live.filter((t) => !t.big);
      if (small.length > LIMIT) { small[0].node.remove(); live = live.filter((t) => t !== small[0]); }
      const bigs = live.filter((t) => t.big);
      if (bigs.length > 1) { bigs[0].node.remove(); live = live.filter((t) => t !== bigs[0]); }
    },
    update(dt) {
      for (const t of live) t.left -= dt;
      live = live.filter((t) => t.left > 0 || (t.node.remove(), false));
    },
    clear() { drop(live.length); },
  };
}
