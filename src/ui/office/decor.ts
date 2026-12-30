/** The tool in the player's hand while decorating: a new piece, or one that already stands in the room. */
import type { BusinessState, CafeLayout, DecorGhost, FurnitureKind, GridCell, PickId, PlacedItem, ScreenPoint } from '../../contract';
import { DOOR, FURNITURE, GRID, itemCells, layoutProblem, sameCell } from '../../floor';

export type Rot = PlacedItem['rot'];
export interface Tool {
  kind: FurnitureKind; rot: Rot;
  /** null = a new piece from the catalogue. */
  itemId: string | null;
  /** null = off the floor, or not moved yet since it was picked up. */
  cell: GridCell | null;
  /** Screen point where a standing piece was picked up. It stays put until the pointer really moves. */
  grabbed: { x: number; y: number } | null;
}
export const nextRot = (rot: Rot): Rot => ((rot + 1) % 4) as Rot;
export const itemOf = (b: BusinessState, id: string | null): PlacedItem | undefined => b.layout.items.find((i) => i.id === id);
export const itemAt = (b: BusinessState, cell: GridCell): PlacedItem | undefined => b.layout.items.find((i) => itemCells(i).some((c) => sameCell(c, cell)));
export const pickUp = (item: PlacedItem, grabbed: Tool['grabbed']): Tool => ({ kind: item.kind, rot: item.rot, itemId: item.id, cell: null, grabbed });

/** The cashier and the floor hand stand here. */
const CREW: GridCell[] = [{ col: 11, row: 2 }, { col: 1, row: 9 }];
/** Room to breathe: tables keep away from everything, decor hugs a wall away from the chairs. */
function comfort(b: BusinessState, item: PlacedItem): number {
  const cells = itemCells(item), others = b.layout.items.flatMap((i) => itemCells(i));
  const near = Math.min(4, ...cells.flatMap((c) => others.map((o) => Math.max(Math.abs(c.col - o.col), Math.abs(c.row - o.row)))));
  const wall = cells.some((c) => c.col === 0 || c.col === GRID.cols - 1), door = Math.min(3, ...cells.map((c) => Math.abs(c.col - DOOR.col) + (GRID.lastFreeRow - c.row)));
  const table = FURNITURE[item.kind].seats.length > 0;
  const crew = cells.some((c) => CREW.some((p) => Math.max(Math.abs(c.col - p.col), Math.abs(c.row - p.row)) <= 1));
  return (crew ? -30 : 0) + Math.min(near, table ? 3 : 2) * 10 + (wall === table ? 0 : 6) + door * 2 + (item.rot === 0 ? 1 : 0) - (table ? 0 : item.row * 0.1);
}
/** The most comfortable place in the room where a new piece fits without blocking anybody. */
export function freeSpot(b: BusinessState, kind: FurnitureKind): (GridCell & { rot: Rot }) | null {
  let best: (GridCell & { rot: Rot }) | null = null, most = -Infinity;
  for (let row: number = GRID.firstFreeRow; row <= GRID.lastFreeRow; row++) for (let col = 0; col < GRID.cols; col++) for (const rot of [0, 1, 2, 3] as const) {
    const item: PlacedItem = { id: 'new', kind, col, row, rot };
    if (layoutProblem({ ...b.layout, items: [...b.layout.items, item] })) continue;
    const score = comfort(b, item);
    if (score > most) { most = score; best = { col, row, rot }; }
  }
  return best;
}
/** Turns and shifts a new piece until it covers this tile and blocks nobody. */
export function spotAt(b: BusinessState, kind: FurnitureKind, cell: GridCell): (GridCell & { rot: Rot }) | null {
  const reach = Math.max(FURNITURE[kind].w, FURNITURE[kind].d) - 1;
  for (const rot of [0, 1, 2, 3] as const) for (let row = cell.row; row >= cell.row - reach; row--) for (let col = cell.col; col >= cell.col - reach; col--) {
    const piece: PlacedItem = { id: 'new', kind, col, row, rot };
    if (itemCells(piece).some((c) => sameCell(c, cell)) && !layoutProblem({ ...b.layout, items: [...b.layout.items, piece] })) return { col, row, rot };
  }
  return null;
}
export const without = (layout: CafeLayout, id: string): CafeLayout => ({ ...layout, items: layout.items.filter((i) => i.id !== id) });
export function problemAt(b: BusinessState, tool: Tool, cell: GridCell): string | null {
  if (!tool.itemId && b.cash < FURNITURE[tool.kind].cost) return 'Not enough cash.';
  const placed: PlacedItem = { id: tool.itemId ?? 'new', kind: tool.kind, rot: tool.rot, col: cell.col, row: cell.row };
  const items = tool.itemId ? b.layout.items.map((i) => (i.id === tool.itemId ? placed : i)) : [...b.layout.items, placed];
  return layoutProblem({ ...b.layout, items });
}
/** Where the piece would land now. A standing piece falls back to its own place. */
export function targetOf(b: BusinessState, tool: Tool): GridCell | null {
  const home = itemOf(b, tool.itemId);
  return tool.cell ?? (home ? { col: home.col, row: home.row } : null);
}
export function previewOf(b: BusinessState, tool: Tool | null): { ghost: DecorGhost | null; problem: string | null } {
  const cell = tool && targetOf(b, tool);
  // A piece that was only picked shows itself, not a ghost of itself.
  const still = tool?.itemId && !tool.cell && itemOf(b, tool.itemId)?.rot === tool.rot;
  if (!tool || !cell || still) return { ghost: null, problem: null };
  const problem = problemAt(b, tool, cell);
  return { ghost: { kind: tool.kind, rot: tool.rot, col: cell.col, row: cell.row, itemId: tool.itemId, valid: !problem }, problem };
}
export const sameGhost = (x: DecorGhost | null, y: DecorGhost | null): boolean =>
  x === y || (!!x && !!y && x.kind === y.kind && x.col === y.col && x.row === y.row && x.rot === y.rot && x.valid === y.valid && x.itemId === y.itemId);
/** The first turn that fits where the piece stands, or null. */
export function turnInPlace(b: BusinessState, item: PlacedItem): Rot | null {
  for (let rot = nextRot(item.rot); rot !== item.rot; rot = nextRot(rot)) {
    if (!problemAt(b, { kind: item.kind, rot, itemId: item.id, cell: null, grabbed: null }, item)) return rot;
  }
  return null;
}

/** Floor cell under a screen point, found from four projected corners. Tall furniture hides the cells behind it from the 3D picker. */
export function cellUnder(x: number, y: number, project: (id: PickId) => ScreenPoint | null): GridCell | null {
  const right = GRID.cols - 1, near = GRID.firstFreeRow, far = GRID.lastFreeRow;
  const [p0, p1, p2, p3] = [[0, near], [right, near], [right, far], [0, far]].map(([col, row]) => project(`cell:${col}:${row}`));
  if (!p0 || !p1 || !p2 || !p3) return null;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y;
  const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y, den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  const a = p1.x - p0.x + g * p1.x - g * x, b = p3.x - p0.x + h * p3.x - h * x, c = x - p0.x;
  const d = p1.y - p0.y + g * p1.y - g * y, e = p3.y - p0.y + h * p3.y - h * y, f = y - p0.y;
  const det = a * e - b * d;
  const col = Math.round(((c * e - b * f) / det) * right), row = near + Math.round(((a * f - c * d) / det) * (far - near));
  return Number.isFinite(col + row) && col >= 0 && col <= right && row >= near && row <= far ? { col, row } : null;
}
