/** Employees in black aprons. They take orders at the table, clear up and wash. They never make drinks. */
import type * as THREE from 'three';
import type { GameState, GridCell, MinifigLook, StaffRole, WorldView } from '../../contract';
import { SHIFT } from '../../data';
import { cellCenter, STAFF_SPOTS } from '../../floor';
import { type Minifig, type MinifigCrowd, PALETTE } from '../../bricks';
import { randomLook, staffLook } from '../../looks';
import { policiesFor } from '../../selectors';
import { makeRandom } from '../../rng';
import { TERRACE_SEATS } from './dressing';
import { COUNTER, damp, type Room, stationX, turnTo, Walker } from './layout';
import { Emitter, type Puffs } from './particles';

const SPEED = 7.5;
export const CHEER_SECONDS = 1.8;
const HOME: Record<StaffRole, { cell: GridCell; heading: number }> = {
  till: { cell: STAFF_SPOTS.till, heading: -0.3 }, floor: { cell: STAFF_SPOTS.floor, heading: 2.4 }, wash: { cell: STAFF_SPOTS.wash, heading: Math.PI + 0.5 },
};
/** `joy`: seconds left of a jump for a promotion or a raise. */
interface Worker { fig: Minifig; id: string; role: StaffRole; walker: Walker; joy: number }
const HELPER = 'helper', HELPER_SPOT = { cell: { col: 10, row: 9 }, heading: -2.6 };
interface Person { id: string; role: StaffRole; look: MinifigLook }

export class StaffCrew {
  private readonly workers = new Map<string, Worker>();
  private readonly loungers: Minifig[] = [];
  private readonly suds = new Emitter();
  constructor(private readonly room: Room, private readonly crowd: MinifigCrowd, private readonly puffs: Puffs) {}
  reset(): void {
    for (const w of this.workers.values()) this.crowd.remove(w.fig);
    this.workers.clear();
  }
  update(state: Readonly<GameState>, view: WorldView, dt: number, gameDt: number, layoutChanged: boolean): void {
    const home = state.business.branches.find((b) => b.id === state.business.homeBranchId) ?? state.business.branches[0];
    const people: Person[] = state.shift?.setup.staff ?? home?.staff.filter((s) => !s.absent) ?? [];
    // A full roster pays for more hands, so they show.
    if (home && people.length && policiesFor(state.business, home.district).roster === 'full') people.push({ id: HELPER, role: 'floor', look: this.helperLook(state.seed) });
    const shown = new Set<string>();
    for (const p of people) {
      // One person per role is enough on screen.
      if (p.id !== HELPER && [...shown].some((id) => this.workers.get(id)?.role === p.role)) continue;
      shown.add(p.id);
      let w = this.workers.get(p.id);
      if (!w) {
        w = { id: p.id, role: p.role, fig: this.crowd.add(p.look), walker: new Walker(), joy: 0 };
        const at = cellCenter(p.id === HELPER ? HELPER_SPOT.cell : HOME[p.role].cell);
        w.fig.position.set(at.x, 0, at.z);
        w.fig.heading = HOME[p.role].heading;
        this.workers.set(p.id, w);
      }
      if (layoutChanged) w.walker.reset();
      w.role = p.role;
      w.fig.pick = p.id === HELPER ? HELPER : `staff:${p.role}`;
      w.fig.look = inBlackApron(p.look);
      this.act(w, state, view, dt, gameDt);
    }
    for (const [id, w] of this.workers) if (!shown.has(id)) { this.crowd.remove(w.fig); this.workers.delete(id); }
    this.lounge(state, view);
  }
  spot(role: string): THREE.Vector3 | null { return (role === HELPER ? this.workers.get(HELPER) : [...this.workers.values()].find((w) => w.role === role && w.id !== HELPER))?.fig.position ?? null; }
  cheer(role: string): void { const w = [...this.workers.values()].find((x) => x.role === role && x.id !== HELPER); if (w) w.joy = CHEER_SECONDS; }
  private helper: MinifigLook | null = null;
  private helperLook(seed: number): MinifigLook { return (this.helper ??= staffLook(makeRandom(seed + 311))); }
  private act(w: Worker, state: Readonly<GameState>, view: WorldView, dt: number, gameDt: number): void {
    const { fig } = w, shift = state.shift, seats = this.room.seats;
    const helper = w.id === HELPER, base = helper ? HELPER_SPOT : HOME[w.role];
    let goal = base.cell, heading = base.heading, pose: Minifig['pose'] = 'idle', target: { x: number; z: number } | null = null;
    if (w.role === 'till') {
      const guest = shift?.customers.filter((c) => c.stage === 'ordering' && c.tableId !== null).sort((a, b) => b.stageTime - a.stageTime)[0];
      const seat = guest ? seats[guest.tableId!] : undefined;
      if (seat?.stand) { goal = seat.stand; target = seat; pose = 'hold'; }
    } else if (w.role === 'floor') {
      const waiting = shift?.tables.filter((t) => t.dirty && t.customerId === null) ?? [], dirty = helper ? waiting[1] : waiting[0], seat = dirty ? seats[dirty.id] : undefined;
      if (seat?.stand) { goal = seat.stand; target = this.room.tableSpot(dirty!.id); pose = 'work'; }
    } else if (shift && shift.cleanVessels < SHIFT.vessels) pose = 'work';

    const travel = w.walker.step(this.room, fig.position, goal, SPEED * gameDt);
    if (travel !== null) { heading = travel; pose = 'walk'; } else if (target) heading = Math.atan2(target.x - fig.position.x, target.z - fig.position.z);
    if (w.role === 'wash' && pose === 'work') for (let i = this.suds.take(3, dt); i > 0; i--)
      this.puffs.emit(stationX('sink') + (Math.random() - 0.5) * 1.2, COUNTER.top + 0.3, COUNTER.z, 0.5, 0.6, 0.55, 0xe8f6ff, 1.3);
    fig.speed = SPEED;
    fig.pose = pose;
    fig.expression = 'happy';
    fig.heading = turnTo(fig.heading, heading, damp(10, Math.max(dt, gameDt)));
    fig.position.y = 0;
    if (w.joy > 0) {
      w.joy = Math.max(0, w.joy - dt);
      fig.pose = 'wave';
      fig.heading = turnTo(fig.heading, Math.PI / 4, damp(14, dt));
      fig.position.y = Math.abs(Math.sin(w.joy * 7)) * 1.1;
    }
  }
  /** Two regulars enjoy the terrace once it is built. */
  private lounge(state: Readonly<GameState>, view: WorldView): void {
    const upgrades = state.shift?.setup.upgrades ?? state.business.upgrades;
    const on = upgrades.includes('terrace') && view.weather !== 'rain' && view.weather !== 'storm' && view.hour > 8.5 && view.hour < 20.2;
    if (on && !this.loungers.length) {
      const rand = makeRandom(state.seed + 77);
      for (const seat of TERRACE_SEATS) {
        const fig = this.crowd.add(randomLook(rand, view.season));
        fig.position.set(seat.x, 0, seat.z);
        fig.heading = seat.heading;
        fig.pose = 'sit';
        fig.expression = 'happy';
        this.loungers.push(fig);
      }
    } else if (!on && this.loungers.length) for (const f of this.loungers.splice(0)) this.crowd.remove(f);
  }
}
const aprons = new WeakMap<MinifigLook, MinifigLook>();
function inBlackApron(look: MinifigLook): MinifigLook {
  let dressed = aprons.get(look);
  if (!dressed) aprons.set(look, (dressed = { ...look, top: PALETTE.matcha, apron: PALETTE.black }));
  return dressed;
}
