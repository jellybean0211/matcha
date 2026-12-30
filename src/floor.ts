/**
 * The cafe room as a grid, shared by the sims, the world and the UI so all of them agree on where things are.
 * Pure rules: no DOM, no Three.js. Units are studs, same space as the cafe group.
 */
import type { CafeLayout, FurnitureKind, GridCell, PlacedItem, StaffRole, StationId } from './contract';

export const GRID = { cols: 13, rows: 10, cell: 2, originX: -12, originZ: -20, laneRow: 1, firstFreeRow: 3, lastFreeRow: 8 } as const;
export const WALK_SPEED = 10;
export const DOOR: GridCell = { col: 6, row: 9 };
/** Guests wait here, outside the door, when every seat is taken. */
export const DOOR_QUEUE = [{ x: 0, z: 1.4 }, { x: 2.2, z: 1.6 }, { x: 4.4, z: 1.6 }, { x: 6.6, z: 1.6 }] as const;
/** Stations stand against the back wall in row 0. The player works from the same column in the lane, row 1. */
export const STATIONS: Record<StationId, { col: number; name: string }> = {
  sink: { col: 0, name: 'Sink' }, shelf: { col: 2, name: 'Bowls and cups' }, powder: { col: 4, name: 'Matcha bar' },
  kettle: { col: 5, name: 'Kettle' }, whisk: { col: 7, name: 'Whisking mat' }, pour: { col: 9, name: 'Milk and syrup' },
  finish: { col: 10, name: 'Ice and toppings' }, bin: { col: 12, name: 'Bin' },
};

/** Where staff stand with nothing to do. Rows 1, 2 and 9 never hold furniture, so these cells are always free. */
export const STAFF_SPOTS: Record<StaffRole, GridCell> = { till: { col: 11, row: 2 }, floor: { col: 1, row: 9 }, wash: { col: 1, row: 1 } };

export interface FurnitureSpec {
  name: string; group: 'seating' | 'decor' | 'light'; cost: number; ambience: number;
  /** Footprint at rot 0, in cells. */
  w: number; d: number;
  /** Chairs at rot 0: cell inside the footprint and the direction the guest faces (0 = +z, quarter turns towards +x). */
  seats: readonly { col: number; row: number; face: number }[];
}
export const FURNITURE: Record<FurnitureKind, FurnitureSpec> = {
  'table-one': { name: 'Solo table', group: 'seating', cost: 690, ambience: 1, w: 2, d: 1, seats: [{ col: 0, row: 0, face: 1 }] },
  'table-two': { name: 'Table for two', group: 'seating', cost: 1200, ambience: 2, w: 3, d: 1, seats: [{ col: 0, row: 0, face: 1 }, { col: 2, row: 0, face: 3 }] },
  'booth-four': { name: 'Velvet booth', group: 'seating', cost: 3100, ambience: 7, w: 3, d: 2, seats: [{ col: 0, row: 0, face: 1 }, { col: 0, row: 1, face: 1 }, { col: 2, row: 0, face: 3 }, { col: 2, row: 1, face: 3 }] },
  'bamboo-pot': { name: 'Bamboo pot', group: 'decor', cost: 430, ambience: 4, w: 1, d: 1, seats: [] },
  bonsai: { name: 'Bonsai stand', group: 'decor', cost: 1000, ambience: 8, w: 1, d: 1, seats: [] },
  'stone-lantern': { name: 'Stone lantern', group: 'light', cost: 860, ambience: 6, w: 1, d: 1, seats: [] },
  'paper-lamp': { name: 'Paper floor lamp', group: 'light', cost: 510, ambience: 5, w: 1, d: 1, seats: [] },
  'tea-shelf': { name: 'Tea tin shelf', group: 'decor', cost: 1400, ambience: 9, w: 2, d: 1, seats: [] },
  'zen-garden': { name: 'Zen garden', group: 'decor', cost: 2600, ambience: 14, w: 2, d: 2, seats: [] },
  'koi-tank': { name: 'Koi tank', group: 'decor', cost: 4300, ambience: 18, w: 2, d: 1, seats: [] },
  'record-player': { name: 'Record player', group: 'decor', cost: 2100, ambience: 11, w: 1, d: 1, seats: [] },
  'cat-tree': { name: 'Cafe cat', group: 'decor', cost: 5100, ambience: 20, w: 1, d: 1, seats: [] },
};
export const FURNITURE_KINDS = Object.keys(FURNITURE) as FurnitureKind[];
export const FLOORS = { charcoal: { name: 'Charcoal tile', cost: 0, ambience: 0 }, sage: { name: 'Sage tile', cost: 0, ambience: 0 }, sand: { name: 'Sand tile', cost: 0, ambience: 0 }, 'dark-oak': { name: 'Dark oak', cost: 2100, ambience: 6 }, checker: { name: 'Black and cream checks', cost: 2600, ambience: 8 }, tatami: { name: 'Tatami', cost: 3800, ambience: 12 } } as const;
export const WALLS = { 'black-brick': { name: 'Black brick', cost: 0, ambience: 0 }, 'navy-brick': { name: 'Navy brick', cost: 0, ambience: 0 }, 'plum-brick': { name: 'Plum brick', cost: 0, ambience: 0 }, 'forest-brick': { name: 'Forest brick', cost: 0, ambience: 0 }, 'slat-wood': { name: 'Slatted wood', cost: 2400, ambience: 7 }, 'matcha-tile': { name: 'Matcha tile', cost: 3100, ambience: 10 }, 'moss-wall': { name: 'Moss wall', cost: 5500, ambience: 16 } } as const;
/** Each new cafe opens in the next of these, until the boss buys something nicer. */
export const STYLES = [{ floor: 'charcoal', wall: 'black-brick' }, { floor: 'sand', wall: 'navy-brick' }, { floor: 'sage', wall: 'plum-brick' }, { floor: 'charcoal', wall: 'forest-brick' }, { floor: 'sage', wall: 'navy-brick' }, { floor: 'sand', wall: 'plum-brick' }, { floor: 'sand', wall: 'forest-brick' }] as const;
export const DECOR = { maxAmbience: 100, patienceBonus: 0.15, ratingBonus: 0.1, resale: 0.5 } as const;

export const cellCenter = (c: GridCell): { x: number; z: number } => ({ x: GRID.originX + c.col * GRID.cell, z: GRID.originZ + c.row * GRID.cell });
export const cellAt = (x: number, z: number): GridCell => ({ col: Math.round((x - GRID.originX) / GRID.cell), row: Math.round((z - GRID.originZ) / GRID.cell) });
export const stationCell = (id: StationId): GridCell => ({ col: STATIONS[id].col, row: GRID.laneRow });
export const sameCell = (a: GridCell, b: GridCell): boolean => a.col === b.col && a.row === b.row;
const key = (c: GridCell) => c.row * GRID.cols + c.col;
const inside = (c: GridCell) => c.col >= 0 && c.col < GRID.cols && c.row >= 0 && c.row < GRID.rows;

/** Turns a footprint cell by quarter turns, keeping the item's top-left corner at (0, 0). */
function turn(col: number, row: number, w: number, d: number, rot: number): GridCell {
  return rot === 0 ? { col, row } : rot === 1 ? { col: row, row: w - 1 - col } : rot === 2 ? { col: w - 1 - col, row: d - 1 - row } : { col: d - 1 - row, row: col };
}
export function itemCells(item: PlacedItem): GridCell[] {
  const { w, d } = FURNITURE[item.kind];
  const cells: GridCell[] = [];
  for (let r = 0; r < d; r++) for (let c = 0; c < w; c++) {
    const t = turn(c, r, w, d, item.rot);
    cells.push({ col: item.col + t.col, row: item.row + t.row });
  }
  return cells;
}
export interface Seat {
  /** Index in seatsOf(layout). Equals Table.id in the shift. */
  id: number; itemId: string; cell: GridCell; x: number; z: number;
  /** Radians about y; 0 faces +z. */
  heading: number;
  /** Free floor next to the chair. Guests leave the path here and the player serves from here. null when walled in. */
  stand: GridCell | null;
}
export function blockedCells(layout: CafeLayout): Set<number> {
  const blocked = new Set<number>();
  for (let col = 0; col < GRID.cols; col++) blocked.add(col);
  for (const item of layout.items) for (const c of itemCells(item)) blocked.add(key(c));
  return blocked;
}
const AROUND: readonly GridCell[] = [{ col: 0, row: -1 }, { col: 0, row: 1 }, { col: -1, row: 0 }, { col: 1, row: 0 }];
function reachable(blocked: Set<number>): Set<number> {
  const seen = new Set<number>([key(DOOR)]), open: GridCell[] = [DOOR];
  for (const c of open) for (const a of AROUND) {
    const n = { col: c.col + a.col, row: c.row + a.row };
    if (inside(n) && !blocked.has(key(n)) && !seen.has(key(n))) { seen.add(key(n)); open.push(n); }
  }
  return seen;
}
export function seatsOf(layout: CafeLayout): Seat[] {
  const free = reachable(blockedCells(layout));
  const seats: Seat[] = [];
  for (const item of layout.items) {
    const spec = FURNITURE[item.kind];
    for (const s of spec.seats) {
      const t = turn(s.col, s.row, spec.w, spec.d, item.rot);
      const cell = { col: item.col + t.col, row: item.row + t.row };
      const stand = AROUND.map((a) => ({ col: cell.col + a.col, row: cell.row + a.row })).find((n) => inside(n) && free.has(key(n))) ?? null;
      seats.push({ id: seats.length, itemId: item.id, cell, ...cellCenter(cell), heading: (((s.face + item.rot) % 4) * Math.PI) / 2, stand });
    }
  }
  return seats;
}
export function layoutProblem(layout: CafeLayout): string | null {
  const used = new Set<number>();
  for (const item of layout.items) for (const c of itemCells(item)) {
    if (c.col < 0 || c.col >= GRID.cols || c.row < GRID.firstFreeRow || c.row > GRID.lastFreeRow) return 'It does not fit there.';
    if (used.has(key(c))) return 'Something is already there.';
    used.add(key(c));
  }
  if (used.has(key({ col: DOOR.col, row: GRID.lastFreeRow }))) return 'Keep the entrance clear.';
  const seats = seatsOf(layout);
  if (!seats.length) return 'Guests need at least one seat.';
  if (seats.some((s) => !s.stand)) return 'That would block a seat.';
  if (!reachable(blockedCells(layout)).has(key(stationCell('shelf')))) return 'That would block the way to the bar.';
  return null;
}
export const FURNITURE_LEVELS = 3;
export const levelOfItem = (i: Pick<PlacedItem, 'level'>): number => i.level ?? 1;
/** Each level adds this much, so a table for two ends at 10. */
export const ambienceAt = (kind: FurnitureKind, level: number): number => FURNITURE[kind].ambience + (level - 1) * (2 + Math.round(FURNITURE[kind].ambience * 0.4));
/** Price of the next level. */
export const upgradeCost = (kind: FurnitureKind, level: number): number => Math.round((FURNITURE[kind].cost * 0.6 * level) / 10) * 10;
/** What was paid for a piece and its levels. */
export const paidFor = (i: PlacedItem): number => FURNITURE[i.kind].cost + Array.from({ length: levelOfItem(i) - 1 }, (_, k) => upgradeCost(i.kind, k + 1)).reduce((s, v) => s + v, 0);
export function ambienceOf(layout: CafeLayout): number {
  const items = layout.items.reduce((sum, i) => sum + ambienceAt(i.kind, levelOfItem(i)), 0);
  return Math.min(DECOR.maxAmbience, items + FLOORS[layout.floor].ambience + WALLS[layout.wall].ambience);
}
/** Shortest walk between two floor cells, both ends included. Empty when there is none. */
export function findPath(layout: CafeLayout, from: GridCell, to: GridCell): GridCell[] {
  const blocked = blockedCells(layout), came = new Map<number, GridCell | null>([[key(from), null]]), open: GridCell[] = [from];
  for (const c of open) {
    if (sameCell(c, to)) {
      const path: GridCell[] = [];
      for (let at: GridCell | null = c; at; at = came.get(key(at)) ?? null) path.unshift(at);
      return path;
    }
    for (const a of AROUND) {
      const n = { col: c.col + a.col, row: c.row + a.row };
      if (inside(n) && !blocked.has(key(n)) && !came.has(key(n))) { came.set(key(n), c); open.push(n); }
    }
  }
  return [];
}
export function defaultLayout(): CafeLayout {
  return {
    floor: 'charcoal', wall: 'black-brick',
    items: [
      { id: 'f-1', kind: 'table-two', col: 1, row: 4, rot: 0 }, { id: 'f-2', kind: 'table-two', col: 8, row: 4, rot: 0 },
      { id: 'f-3', kind: 'table-two', col: 1, row: 7, rot: 0 }, { id: 'f-4', kind: 'bamboo-pot', col: 0, row: 3, rot: 0 },
    ],
  };
}
