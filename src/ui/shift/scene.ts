/** Where the people of the room are on screen, for labels that must keep clear of them. */
import type { PickId, UiContext } from '../../contract';
import { GRID, STATIONS } from '../../floor';
import type { Box, Point } from './place';

const FALLBACK_STUD = 24;
export interface Scene { at(id: PickId): Point | null; person(p: Point, weight: number): Box }
export function createScene(ctx: UiContext): Scene {
  /** Pixels per stud. */
  const stud = (): number => {
    const a = ctx.project('station:powder'), b = ctx.project('station:pour');
    const size = a && b ? Math.hypot(a.x - b.x, a.y - b.y) / ((STATIONS.pour.col - STATIONS.powder.col) * GRID.cell) : 0;
    return size > 4 ? size : FALLBACK_STUD;
  };
  return {
    at: (id) => { const p = ctx.project(id); return p?.visible ? p : null; },
    person: (p, weight) => { const u = stud(); return { x: p.x - 1.3 * u, y: p.y - 0.3 * u, w: 2.6 * u, h: 4.8 * u, weight }; },
  };
}
