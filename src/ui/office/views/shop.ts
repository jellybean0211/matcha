import type { BusinessState, FloorId, UpgradeId, WallId } from '../../../contract';
import { UPGRADES, UPGRADE_IDS } from '../../../data';
import { FLOORS, FURNITURE, FURNITURE_KINDS, WALLS } from '../../../floor';
import { canBuyUpgrade } from '../../../selectors';
import { effectChip, glyph, surfaceArt, upgradeArt } from '../art';
import { h, type Html, off, on } from '../html';
import { money } from '../model';
import { priceButton, tile } from '../parts';
import type { ViewContext } from '../uiState';
import { furnitureTile, roomPanel, sellButton } from './catalogue';

const EFFECTS: Record<UpgradeId, Html> = {
  whisk: effectChip('speed', 'Faster', 'good'), sieve: effectChip('cup', '+2%', 'good'), gooseneck: effectChip('cup', '+2%', 'good'), insulated: effectChip('speed', 'Faster', 'good'),
  'second-tray': effectChip('speed', '2 at once', 'good'), terrace: effectChip('smile', 'Patient', 'good'), neon: effectChip('guest', '+100 guests', 'good'),
};
/** One long shelf at the bottom, so the room stays in sight. */
export function shopView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business;
  const bay = (id: string, name: string, goods: Html[]) => h`<section class="o-bay" data-part="${id}"><h3>${name}</h3><div>${goods}</div></section>`;
  const pieces = (group: string) => FURNITURE_KINDS.filter((k) => FURNITURE[k].group === group).map((k) => furnitureTile(b, k, ui.confirm));
  return h`<header class="o-awning"><h2>Shop</h2>${roomPanel(view)}</header>
    <button type="button" class="o-roll back" data-testid="shelf-back" aria-label="Back" data-roll="-1">${glyph('left')}</button><button type="button" class="o-roll" data-testid="shelf-on" aria-label="More" data-roll="1">${glyph('right')}</button>
    <div class="o-shelf">${bay('tables', 'Tables, this cafe', pieces('seating'))}${bay('tools', 'Tools, every cafe', UPGRADE_IDS.map((id) => tool(b, id, ui.confirm)))}
      ${bay('decor', 'Decor, this cafe', pieces('decor'))}${bay('lamps', 'Lamps', pieces('light'))}
      ${bay('floors', 'Floors', (Object.keys(FLOORS) as FloorId[]).map((id) => surface(b, 'floor', id, FLOORS[id], b.layout.floor === id)))}
      ${bay('walls', 'Walls', (Object.keys(WALLS) as WallId[]).map((id) => surface(b, 'wall', id, WALLS[id], b.layout.wall === id)))}</div>`;
}
function tool(b: BusinessState, id: UpgradeId, armed: string | null): Html {
  const u = UPGRADES[id], owned = b.upgrades.includes(id);
  return tile({ id, name: u.name, detail: `${u.effect}. Changes count from next week`, art: upgradeArt(id), chips: EFFECTS[id], state: owned ? 'owned' : undefined,
    end: h`<div class="o-deal">${owned ? sellButton(armed, `sell-upgrade-${id}`, u.cost, { type: 'office/sellUpgrade', upgrade: id }) : priceButton(u.cost, b.cash, { type: 'office/buyUpgrade', upgrade: id }, { id: `buy-upgrade-${id}`, disabled: !canBuyUpgrade(b, id).ok })}</div>` });
}
function surface(b: BusinessState, what: 'floor' | 'wall', id: FloorId | WallId, spec: { name: string; cost: number; ambience: number }, used: boolean): Html {
  const short = spec.cost - b.cash;
  const tip = `${spec.ambience ? `+${spec.ambience} ambience` : 'Plain'}${!used && short > 0 ? `. ${money(short)} more needed` : ''}`;
  return h`<button type="button" class="o-tile o-good" data-testid="${what}-${id}" data-tip="${tip}" aria-label="${spec.name}, ${used ? 'in use' : money(spec.cost)}. ${tip}" aria-pressed="${used ? 'true' : 'false'}" ${off(!used && short > 0)} ${used ? '' : on(what === 'floor' ? { type: 'office/setFloor', floor: id as FloorId } : { type: 'office/setWall', wall: id as WallId })}>
    <span class="o-art">${surfaceArt(id)}${spec.ambience ? h`<span class="o-chips">${effectChip('leaf', `+${spec.ambience}`, 'good')}</span>` : ''}</span>
    <span class="o-cap"><b>${spec.name}</b><span class="num">${used ? h`<span class="o-owned">In use</span>` : spec.cost ? money(spec.cost) : 'Free'}</span></span></button>`;
}
