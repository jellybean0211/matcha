/** The house design: furniture, surfaces and the player's own look. */
import type { ActionResult, BusinessAction, BusinessState, CafeLayout, Emit, FloorId, MinifigLook, PlacedItem, WallId } from '../../contract';
import { DECOR, FLOORS, FURNITURE, layoutProblem, WALLS } from '../../floor';
import { fail, OK } from '../../selectors';
import { spendCapital } from './books';
import { newId } from './factory';

type Place = Extract<BusinessAction, { type: 'office/placeItem' }>;
type Move = Extract<BusinessAction, { type: 'office/moveItem' }>;

function useLayout(b: BusinessState, items: PlacedItem[]): ActionResult {
  const layout: CafeLayout = { ...b.layout, items };
  const whole = items.every((i) => Number.isInteger(i.col) && Number.isInteger(i.row) && [0, 1, 2, 3].includes(i.rot));
  const problem = whole ? layoutProblem(layout) : 'It does not fit there.';
  if (problem) return fail(problem);
  b.layout = layout;
  return OK;
}
export function placeItem(b: BusinessState, { kind, col, row, rot }: Place, emit: Emit): ActionResult {
  const spec = FURNITURE[kind];
  if (!spec) return fail('There is no such furniture.');
  if (b.cash < spec.cost) return fail('Not enough cash.');
  const id = newId(b, 'f');
  const placed = useLayout(b, [...b.layout.items, { id, kind, col, row, rot }]);
  if (!placed.ok) return placed;
  spendCapital(b, 'decor', spec.cost);
  emit({ type: 'purchase', what: 'furniture', id, cost: spec.cost });
  return OK;
}
export function moveItem(b: BusinessState, { itemId, col, row, rot }: Move): ActionResult {
  if (!b.layout.items.some((i) => i.id === itemId)) return fail('This is not in your cafe.');
  return useLayout(b, b.layout.items.map((i) => (i.id === itemId ? { ...i, col, row, rot } : i)));
}
export function sellItem(b: BusinessState, itemId: string, emit: Emit): ActionResult {
  const item = b.layout.items.find((i) => i.id === itemId);
  if (!item) return fail('This is not in your cafe.');
  const sold = useLayout(b, b.layout.items.filter((i) => i !== item));
  if (sold.ok) {
    spendCapital(b, 'decor', -FURNITURE[item.kind].cost * DECOR.resale);
    emit({ type: 'furnitureSold', id: itemId, cash: FURNITURE[item.kind].cost * DECOR.resale });
  }
  return sold;
}
function buySurface(b: BusinessState, id: string, spec: { cost: number } | undefined, current: boolean, use: Partial<CafeLayout>, emit: Emit): ActionResult {
  if (!spec) return fail('There is no such finish.');
  if (current) return fail('You already have this.');
  if (b.cash < spec.cost) return fail('Not enough cash.');
  b.layout = { ...b.layout, ...use };
  spendCapital(b, 'decor', spec.cost);
  emit({ type: 'purchase', what: 'surface', id, cost: spec.cost });
  return OK;
}
export const setFloor = (b: BusinessState, floor: FloorId, emit: Emit): ActionResult => buySurface(b, floor, FLOORS[floor], b.layout.floor === floor, { floor }, emit);
export const setWall = (b: BusinessState, wall: WallId, emit: Emit): ActionResult => buySurface(b, wall, WALLS[wall], b.layout.wall === wall, { wall }, emit);
export function setAvatar(b: BusinessState, look: MinifigLook): ActionResult {
  b.avatar = { ...look };
  return OK;
}
