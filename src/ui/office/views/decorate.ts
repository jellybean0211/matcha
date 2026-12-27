import type { BusinessState, FloorId, FurnitureKind, WallId } from '../../../contract';
import { ambienceOf, DECOR, FLOORS, FURNITURE, FURNITURE_KINDS, type FurnitureSpec, layoutProblem, seatsOf, WALLS } from '../../../floor';
import { itemOf, previewOf, resaleOf, turnInPlace, without } from '../decor';
import { h, type Html, off, on } from '../html';
import { count, money } from '../model';
import { button, section, segmented } from '../parts';
import type { ViewContext } from '../uiState';
import { characterView } from './character';

const GROUPS: [FurnitureSpec['group'], string][] = [['seating', 'Seating'], ['decor', 'Plants and decor'], ['light', 'Lamps']];
export function decorateView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business;
  return h`${segmented('Decorate', [{ label: 'The room', id: 'decorate-room', active: ui.decorate === 'room', command: { type: 'ui/decorate', part: 'room' } }, { label: 'Head barista', id: 'decorate-you', active: ui.decorate === 'you', command: { type: 'ui/decorate', part: 'you' } }])}
    ${ui.decorate === 'you' ? characterView(b.avatar) : room(view, b)}`;
}
function room({ state, ui }: ViewContext, b: BusinessState): Html {
  const live = state.phase === 'shift';
  const seats = seatsOf(b.layout).length, ambience = ambienceOf(b.layout), full = ambience / DECOR.maxAmbience;
  return h`<div class="o-hand" data-testid="decorate-status">
      <dl class="o-facts-row"><div><dt>Seats</dt><dd class="num" data-testid="seats">${seats}</dd></div><div><dt>Ambience</dt><dd class="num" data-testid="ambience">${ambience}<small>/${DECOR.maxAmbience}</small></dd></div></dl>
      <span class="o-track"><u style="width:${full * 100}%"></u></span>
      ${ui.tool ? hand(ui, b) : h`<p>${ambience ? `Guests wait ${(full * DECOR.patienceBonus * 100).toFixed(1)}% longer and rate you ${(full * DECOR.ratingBonus).toFixed(2)} stars higher. ` : ''}${live ? 'New pieces go in tonight. You can move things between weeks.' : 'Buy a piece and it finds its own spot. Click one in the room to move it.'}</p>${ui.refusal ? h`<p class="o-bad" data-testid="decorate-reason" role="status">${ui.refusal}</p>` : ''}`}</div>
    ${GROUPS.map(([group, name]) => section(name, h`<div class="o-goods">${FURNITURE_KINDS.filter((k) => FURNITURE[k].group === group).map((k) => piece(b, k))}</div>`, group === 'seating' ? 'More seats, more orders at once' : ''))}
    ${section('Floor', h`<div class="o-goods">${(Object.keys(FLOORS) as FloorId[]).map((id) => surface(b, 'floor', id, FLOORS[id], b.layout.floor === id))}</div>`)}
    ${section('Walls', h`<div class="o-goods">${(Object.keys(WALLS) as WallId[]).map((id) => surface(b, 'wall', id, WALLS[id], b.layout.wall === id))}</div>`)}`;
}
function hand(ui: ViewContext['ui'], b: BusinessState): Html {
  const tool = ui.tool!, item = itemOf(b, tool.itemId), { problem } = previewOf(b, tool), text = ui.refusal ?? problem;
  const seatless = item && layoutProblem(without(b.layout, item.id));
  return h`<h4>${FURNITURE[tool.kind].name}</h4>
    <p class="${text ? 'o-bad' : ''}" data-testid="decorate-reason" role="status">${text ?? (item ? 'Click a new spot, or turn or sell it here.' : `Click the floor to place it for ${money(FURNITURE[tool.kind].cost)}.`)}</p>
    <div class="o-row">${item ? h`${button(h`Turn <span class="kbd">R</span>`, { type: 'ui/turn' }, { small: true, id: 'decorate-turn', disabled: turnInPlace(b, item) === null })}${button(h`Sell <span class="num">${money(resaleOf(item.kind))}</span>`, { type: 'ui/sell' }, { small: true, id: 'decorate-sell', disabled: !!seatless, title: seatless || undefined })}`
      : button(h`Turn <span class="kbd">R</span>`, { type: 'ui/turn' }, { small: true, id: 'decorate-turn' })}${button(h`${item ? 'Done' : 'Cancel'} <span class="kbd">Esc</span>`, { type: 'ui/putDown' }, { small: true, kind: 'ghost', id: 'decorate-cancel' })}</div>`;
}
function piece(b: BusinessState, kind: FurnitureKind): Html {
  const f = FURNITURE[kind], short = f.cost - b.cash;
  return h`<button type="button" class="o-good" data-testid="furniture-${kind}" ${short > 0 ? h`data-tip="${money(short)} more needed"` : ''} ${off(short > 0)} ${on({ type: 'ui/buyPiece', kind })}>${footprint(kind)}<span><b>${f.name}</b><small>${f.seats.length ? `${count(f.seats.length, 'seat')}, ` : ''}+${f.ambience} ambience</small></span><span class="num">${money(f.cost)}</span></button>`;
}
const SWATCH: Record<FloorId | WallId, [string, string]> = {
  charcoal: ['#2b2e30', '#383c3e'], 'dark-oak': ['#3a2619', '#4d3424'], checker: ['#1a1b1b', '#e6dcc4'], tatami: ['#b4b173', '#6c7442'],
  'black-brick': ['#1c1e1f', '#2c2f30'], 'slat-wood': ['#5b3d28', '#2b1d13'], 'matcha-tile': ['#7ba14a', '#94bb60'], 'moss-wall': ['#3f6b2c', '#5b8c3b'],
};
function surface(b: BusinessState, what: 'floor' | 'wall', id: FloorId | WallId, spec: { name: string; cost: number; ambience: number }, used: boolean): Html {
  const [base, mark] = SWATCH[id], short = spec.cost - b.cash;
  return h`<button type="button" class="o-good" data-testid="${what}-${id}" aria-pressed="${used ? 'true' : 'false'}" ${!used && short > 0 ? h`data-tip="${money(short)} more needed"` : ''} ${off(!used && short > 0)} ${used ? '' : on(what === 'floor' ? { type: 'office/setFloor', floor: id as FloorId } : { type: 'office/setWall', wall: id as WallId })}>
    <svg class="o-foot" viewBox="0 0 32 24" aria-hidden="true"><rect width="32" height="24" rx="3" fill="${base}"/>${[0, 1, 2].map((y) => [0, 1].map((x) => h`<rect x="${x * 16 + (y % 2) * 8}" y="${y * 8}" width="8" height="8" fill="${mark}"/>`))}</svg>
    <span><b>${spec.name}</b><small>${spec.ambience ? `+${spec.ambience} ambience` : 'Plain'}</small></span><span class="num">${used ? h`<span class="o-owned">In use</span>` : spec.cost ? money(spec.cost) : 'Free'}</span></button>`;
}
/** Seen from above: how much floor it takes, with a round mark on each chair. */
function footprint(kind: FurnitureKind): Html {
  const { w, d, seats, group } = FURNITURE[kind], x0 = (32 - w * 10) / 2, y0 = (24 - d * 10) / 2;
  const chair = (c: number, r: number) => seats.some((s) => s.col === c && s.row === r);
  return h`<svg class="o-foot" viewBox="0 0 32 24" aria-hidden="true">${Array.from({ length: w * d }, (_, i) => { const c = i % w, r = Math.floor(i / w); return h`<rect x="${x0 + c * 10 + 0.5}" y="${y0 + r * 10 + 0.5}" width="9" height="9" rx="1.5" class="${group} ${chair(c, r) ? 'chair' : ''}"/><circle cx="${x0 + c * 10 + 5}" cy="${y0 + r * 10 + 5}" r="2.4" class="${chair(c, r) ? 'chair' : ''}"/>`; })}</svg>`;
}
