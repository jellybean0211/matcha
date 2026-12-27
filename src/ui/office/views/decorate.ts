import type { BusinessState, FloorId, WallId } from '../../../contract';
import { FLOORS, FURNITURE, FURNITURE_KINDS, WALLS } from '../../../floor';
import { effectChip, surfaceArt } from '../art';
import { h, type Html, off, on } from '../html';
import { money } from '../model';
import { section, segmented } from '../parts';
import type { ViewContext } from '../uiState';
import { furnitureTile, roomPanel } from './catalogue';
import { characterView } from './character';

const GROUPS = [['decor', 'Decor'], ['light', 'Lamps']] as const;
export function decorateView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business;
  return h`${segmented('Decoration', [{ label: 'The room', id: 'decorate-room', active: ui.decorate === 'room', command: { type: 'ui/decorate', part: 'room' } }, { label: 'Head barista', id: 'decorate-you', active: ui.decorate === 'you', command: { type: 'ui/decorate', part: 'you' } }])}
    ${ui.decorate === 'you' ? characterView(b.avatar) : h`${roomPanel(view)}
    ${GROUPS.map(([group, name]) => section(name, h`<div class="o-tiles two">${FURNITURE_KINDS.filter((k) => FURNITURE[k].group === group).map((k) => furnitureTile(b, k, ui.confirm))}</div>`))}
    ${section('Floor', h`<div class="o-goods">${(Object.keys(FLOORS) as FloorId[]).map((id) => surface(b, 'floor', id, FLOORS[id], b.layout.floor === id))}</div>`)}
    ${section('Walls', h`<div class="o-goods">${(Object.keys(WALLS) as WallId[]).map((id) => surface(b, 'wall', id, WALLS[id], b.layout.wall === id))}</div>`)}`}`;
}
function surface(b: BusinessState, what: 'floor' | 'wall', id: FloorId | WallId, spec: { name: string; cost: number; ambience: number }, used: boolean): Html {
  const short = spec.cost - b.cash;
  const tip = `${spec.ambience ? `+${spec.ambience} ambience` : 'Plain'}${!used && short > 0 ? `. ${money(short)} more needed` : ''}`;
  return h`<button type="button" class="o-tile o-good" data-testid="${what}-${id}" data-tip="${tip}" aria-label="${spec.name}, ${used ? 'in use' : money(spec.cost)}. ${tip}" aria-pressed="${used ? 'true' : 'false'}" ${off(!used && short > 0)} ${used ? '' : on(what === 'floor' ? { type: 'office/setFloor', floor: id as FloorId } : { type: 'office/setWall', wall: id as WallId })}>
    <span class="o-art">${surfaceArt(id)}${spec.ambience ? h`<span class="o-chips">${effectChip('leaf', `+${spec.ambience}`, 'good')}</span>` : ''}</span>
    <span class="o-cap"><b>${spec.name}</b><span class="num">${used ? h`<span class="o-owned">In use</span>` : spec.cost ? money(spec.cost) : 'Free'}</span></span></button>`;
}
