/** Where fixed things stand in the room, and small maths for walking. Grid rules live in src/floor.ts. */
import * as THREE from 'three';
import type { CafeLayout, GridCell, StationId, StepKind } from '../../contract';
import { cellAt, cellCenter, defaultLayout, DOOR, findPath, sameCell, seatsOf, STATIONS, stationCell, type Seat } from '../../floor';

export const FLOOR_H = 8.8;
export const COUNTER = { top: 3, z: -20, back: -21, front: -19, left: -13, right: 11 } as const;
export const TABLE_TOP = 2.32;
export const WALK_Z = 7.1;
/** Direction from the room to the tilted camera: 45 degrees yaw, 35 degrees pitch. */
export const PITCH = THREE.MathUtils.degToRad(35);
export const YAW = Math.PI / 4;
export const TO_CAMERA = new THREE.Vector3(Math.cos(PITCH) * Math.sin(YAW), Math.sin(PITCH), Math.cos(PITCH) * Math.cos(YAW));

export const stationX = (id: StationId): number => cellCenter(stationCell(id)).x;
export const STATION_IDS = Object.keys(STATIONS) as StationId[];
export const STATION_FOR: Record<StepKind, StationId> = { vessel: 'shelf', sift: 'powder', water: 'kettle', whisk: 'whisk', pour: 'pour', finish: 'finish' };
/** Free counter space where trays rest while nobody carries them. */
export const TRAY_REST = [0, 4] as const;

export type Flat = readonly [number, number];
export const flat = (c: GridCell): Flat => { const p = cellCenter(c); return [p.x, p.z]; };
const INSIDE_DOOR = flat(DOOR);

/** Everything derived from the current layout, rebuilt only when it changes. */
export class Room {
  layout: CafeLayout = defaultLayout();
  seats: Seat[] = seatsOf(this.layout);
  private key = '';
  /** Returns true when the layout is different from the last call. */
  refresh(layout: CafeLayout | undefined): boolean {
    const next = layout ?? defaultLayout(), key = JSON.stringify(next);
    if (key === this.key) return false;
    this.key = key;
    this.layout = structuredClone(next);
    this.seats = seatsOf(this.layout);
    return true;
  }
  seat(id: number | null): Seat | null { return id === null ? null : this.seats[id] ?? null; }
  /** Spot on the table in front of a seat. */
  tableSpot(id: number, out = new THREE.Vector3()): THREE.Vector3 {
    const s = this.seat(id);
    return s ? out.set(s.x + Math.sin(s.heading) * 1.42, TABLE_TOP, s.z + Math.cos(s.heading) * 1.42) : out.set(0, TABLE_TOP, -10);
  }
  walk(from: GridCell, to: GridCell): Flat[] { return findPath(this.layout, from, to).map(flat); }
  private toSeat(seat: Seat): Flat[] { return [...this.walk(DOOR, seat.stand ?? DOOR), [seat.x, seat.z]]; }
  entry(from: Flat, seat: Seat): Flat[] { return [from, [-1.1, 1.2], ...this.toSeat(seat)]; }
  exit(from: Flat, seat: Seat | null, side: number): Flat[] {
    const inside = from[1] < -1 ? (seat ? this.toSeat(seat).reverse() : [from, INSIDE_DOOR]) : [from];
    return [...inside, [-1.3, 1], [side * 1.8 - 1.6, 5], [side * 5, WALK_Z], [side * 34, WALK_Z]];
  }
}
export class Path {
  readonly length: number;
  private readonly marks: number[] = [0];
  constructor(readonly points: readonly Flat[]) {
    let total = 0;
    for (let i = 1; i < points.length; i++) this.marks.push((total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])));
    this.length = total;
  }
  /** Writes the position and returns the direction of travel as a heading. */
  at(distance: number, out: THREE.Vector3): number {
    const d = THREE.MathUtils.clamp(distance, 0, this.length);
    if (this.points.length < 2) { out.x = this.points[0][0]; out.z = this.points[0][1]; return 0; }
    let i = 1;
    while (i < this.points.length - 1 && this.marks[i] < d) i++;
    const a = this.points[i - 1], b = this.points[i], span = this.marks[i] - this.marks[i - 1] || 1;
    const k = (d - this.marks[i - 1]) / span;
    out.x = a[0] + (b[0] - a[0]) * k;
    out.z = a[1] + (b[1] - a[1]) * k;
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }
}
/** Walks a figure over the grid towards a goal cell, at any time step. */
export class Walker {
  private path: Path | null = null;
  private walked = 0;
  private goal: GridCell | null = null;
  reset(): void { this.path = this.goal = null; }
  /** Returns the travel heading, or null on arrival. */
  step(room: Room, position: THREE.Vector3, goal: GridCell, distance: number): number | null {
    if (!this.goal || !sameCell(this.goal, goal)) {
      this.goal = { ...goal };
      const cells = room.walk(cellAt(position.x, position.z), goal);
      this.walked = 0;
      this.path = cells.length ? new Path([[position.x, position.z], ...cells.slice(cells.length > 1 ? 1 : 0)]) : null;
      if (!this.path) [position.x, position.z] = flat(goal);
    }
    if (!this.path) return null;
    this.walked += distance;
    const heading = this.path.at(this.walked, position);
    if (this.walked < this.path.length - 0.01) return heading;
    this.path = null;
    return null;
  }
}
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
export function turnTo(current: number, target: number, k: number): number {
  const d = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + d * k;
}
