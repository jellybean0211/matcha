import type { FloorId, GameEvent, GameState, UpgradeId, WallId } from '../../contract';
import { BARISTA, DISTRICTS, PERKS, RECIPES, STOCK, TOOL_LIFT, UPGRADES } from '../../data';
import { FURNITURE } from '../../floor';
import { findBranch, homeBranch } from '../../selectors';
import { billArt, courseArt, districtArt, furnitureArt, jarArt, optionArt, perkArt, stockArt, surfaceArt, upgradeArt } from './art';
import { h, type Html, on } from './html';
import type { Command } from './uiState';
import { drinkQuality, money, percent } from './model';
import { confetti, drinkArt } from './parts';
import type { DrinkId } from '../../contract';

/** `big` news takes the middle of the screen for a moment. */
export interface Toast { text: string; title?: string; art?: Html; bad?: boolean; big?: boolean; /** Takes the purchase back. */ undo?: Command }
export function toastFor(event: GameEvent, state: Readonly<GameState>): Toast | null {
  const b = state.business, home = homeBranch(b)?.id, later = state.phase === 'shift' ? 'From next week' : '';
  switch (event.type) {
    case 'actionRejected': return { text: event.reason, bad: true };
    case 'branchOpened': { const x = findBranch(b, event.branchId); return { big: true, title: x?.name ?? 'New cafe', text: `Cafe ${event.count} of 100`, art: districtArt(x?.district ?? 1, 3, 3) }; }
    case 'branchSold': return event.forced ? null : { text: `Sold for ${money(event.refund)}.` };
    case 'districtUnlocked': return { big: true, title: DISTRICTS[event.district - 1].name, text: 'New district for sale', art: districtArt(event.district, 5, 0) };
    case 'milestone': return event.branches > 1 ? { big: true, title: `${event.branches} cafes!`, text: 'Look at what changed on your street', art: districtArt(1, 5, 5) } : null;
    case 'tipJar': return { title: `Star jar +${money(event.cash)}`, text: 'Your guests filled it', art: jarArt(1) };
    case 'furnitureUpgraded': { const kind = b.layout.items.find((i) => i.id === event.id)?.kind; return kind ? { title: `Level ${event.level}!`, text: `${FURNITURE[kind].name}: a nicer place to sit`, art: furnitureArt(kind) } : null; }
    case 'costsCovered': return { title: 'Costs covered!', text: 'All sales are profit now', art: billArt };
    case 'staffQuit': return event.branchId === home ? { text: `${event.name} quit. ${event.why}`, bad: true } : null;
    case 'staffHired': return event.branchId === home ? { text: `${findBranch(b, event.branchId)?.staff.find((s) => s.id === event.staffId)?.name ?? 'Somebody new'} started. They need 3 weeks to settle in.` } : null;
    case 'stockLate': return event.branchId === home ? { text: `${STOCK[event.item].name} is running a week late.`, art: stockArt(event.item), bad: true } : null;
    case 'purchase': switch (event.what) {
      case 'course': return { big: true, title: 'Barista trained', text: `Drink quality ${percent(drinkQuality(b) - BARISTA.lift)} → ${percent(drinkQuality(b))}`, art: courseArt(b.courses - 1) };
      case 'furniture': {
        const kind = b.layout.items.find((i) => i.id === event.id)?.kind, f = kind && FURNITURE[kind];
        return f ? { title: f.name, text: `${f.seats.length ? `+${f.seats.length} seats` : `+${f.ambience} ambience`}`, art: furnitureArt(kind), undo: { type: 'office/returnItem', itemId: event.id } } : null;
      }
      case 'surface': return { title: 'Fresh look', text: state.phase === 'shift' ? 'The builders come tonight' : 'More guests, longer patience', art: surfaceArt(event.id as FloorId | WallId) };
      case 'perk': { const [d, n] = event.id.split(':').map(Number); return { title: PERKS[n - 1].name, text: `More guests in all of ${DISTRICTS[d - 1].name}`, art: perkArt(n - 1) }; }
      case 'raise': return { title: `${event.id} is happier`, text: 'A raise and a thank you', art: optionArt('pay', 'above') };
      case 'help': return { title: 'Help is there', text: `${findBranch(b, event.id)?.name}: staffed, cleaned and happier`, art: optionArt('roster', 'full') };
      case 'recipe': return { big: true, title: RECIPES[event.id as DrinkId].name, text: later || 'On the menu now', art: drinkArt(event.id as DrinkId) };
      case 'upgrade': return { title: UPGRADES[event.id as UpgradeId].name, text: TOOL_LIFT[event.id as UpgradeId] ? `Drink quality ${percent(drinkQuality(b) - TOOL_LIFT[event.id as UpgradeId]!)} → ${percent(drinkQuality(b))}` : later || UPGRADES[event.id as UpgradeId].effect, art: upgradeArt(event.id as UpgradeId) };
      default: return null;
    }
    default: return null;
  }
}
const SECONDS = 3.6, UNDO_SECONDS = 9, LIMIT = 2;
export function createToasts(): { el: HTMLElement; show(t: Toast): void; update(dt: number): void; clear(): void; /** Closes the message in the middle. false when there is none. */ dismiss(): boolean; /** Closes every message that holds this. */ drop(selector: string): void } {
  const el = document.createElement('div');
  el.className = 'o-toasts';
  el.setAttribute('role', 'status');
  let live: { node: HTMLElement; left: number; big: boolean }[] = [];
  const drop = (n: number) => { for (const t of live.splice(0, n)) t.node.remove(); };
  return {
    el,
    show({ text, title, art, bad, big, undo }) {
      const key = `${title ?? ''}${text}`, same = live.find((t) => t.node.dataset.key === key);
      if (same) { same.left = SECONDS; return; }
      const node = document.createElement('div');
      node.className = `o-pop panel ${bad ? 'bad' : ''} ${big ? 'big' : ''}`;
      node.dataset.key = key;
      node.innerHTML = h`${art ? h`<span class="o-art">${art}</span>` : ''}<span>${title ? h`<b>${title}</b>` : ''}<p>${text}</p></span>${undo ? h`<button type="button" class="btn btn-blue o-small" data-testid="undo" ${on(undo)}>Undo</button>` : ''}${big ? confetti : ''}`.text;
      el.append(node);
      live.push({ node, left: undo ? UNDO_SECONDS : SECONDS, big: !!big });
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
    dismiss() { const bigs = live.filter((t) => t.big && t.left > 0 && getComputedStyle(t.node).position === 'fixed'); for (const t of bigs) t.left = 0; return bigs.length > 0; },
    drop(selector) { for (const t of live) if (t.node.querySelector(selector)) t.left = 0; },
  };
}
