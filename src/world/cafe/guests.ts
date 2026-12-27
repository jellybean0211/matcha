/** Customers in the room and at the door. The sim decides stages; this file walks, poses and reacts. */
import * as THREE from 'three';
import type { Customer, FigurePose, GameEvent, GameState, MinifigLook, PickId, VesselId, WorldView } from '../../contract';
import { SHIFT } from '../../data';
import { type Minifig, type MinifigCrowd, PALETTE } from '../../bricks';
import { DOOR_QUEUE } from '../../floor';
import { damp, type Flat, Path, type Room, turnTo, WALK_Z } from './layout';
import { type Crumbs, Emitter, type Puffs } from './particles';
import { makeServed } from './vessels';

type Mood = 'happy' | 'impatient' | 'angry' | 'refunded';
interface Guest {
  id: number; fig: Minifig; side: number; c: Customer | null;
  path: Path | null; walked: number; speed: number; stage: string; goal: string;
  /** Seconds left of a jump for joy or a shake of the head. */
  joy: number; upset: number; mood: Mood | null;
  /** Flies from the player's tray to the table, then stays there. */
  cup: { group: THREE.Group; from: THREE.Vector3; fly: number } | null;
  seat: number | null;
  puff: Emitter; phase: number;
}
const FACE_DOOR = Math.PI, LEAVING = 'leaving';
const SPOT = new THREE.Vector3();
const slotPoint = (slot: number): Flat => { const p = DOOR_QUEUE[THREE.MathUtils.clamp(slot, 0, DOOR_QUEUE.length - 1)]; return [p.x, p.z]; };

export class Guests {
  private readonly guests = new Map<number, Guest>();
  /** People still walking away after the sim has forgotten them. */
  private readonly passing: Guest[] = [];
  private readonly served = new Map<number, { vessel: VesselId; tray: number }>();
  private readonly passers = new Map<number, MinifigLook>();
  constructor(private readonly room: Room, private readonly crowd: MinifigCrowd, private readonly root: THREE.Group, private readonly crumbs: Crumbs, private readonly puffs: Puffs, private readonly trayPoint: (tray: number) => THREE.Vector3) {}

  figure(id: number): Minifig | null { return this.guests.get(id)?.fig ?? null; }

  private spawn(id: number, look: MinifigLook, at: Flat): Guest {
    const fig = this.crowd.add(look);
    fig.position.set(at[0], 0, at[1]);
    fig.heading = FACE_DOOR;
    const g: Guest = { id, fig, side: id % 2 ? 1 : -1, c: null, path: null, walked: 0, speed: 6, stage: '', goal: '', joy: 0, upset: 0, mood: null, cup: null, seat: null, puff: new Emitter(), phase: (id * 1.7) % 6 };
    return g;
  }
  private drop(g: Guest): void {
    this.crowd.remove(g.fig);
    g.cup?.group.removeFromParent();
  }
  reset(): void {
    for (const g of [...this.guests.values(), ...this.passing]) this.drop(g);
    this.guests.clear();
    this.passing.length = 0;
    this.served.clear();
    this.passers.clear();
  }
  onEvent(e: GameEvent, state: Readonly<GameState>): void {
    if (e.type === 'stateReplaced') return this.reset();
    if (e.type === 'drinkServed') {
      const g = this.guests.get(e.customerId), drink = state.shift?.customers.find((c) => c.id === e.customerId)?.order ?? 'usucha';
      if (!g) return;
      const made = this.served.get(e.customerId);
      const cup = makeServed(made?.vessel ?? 'cup', drink);
      cup.position.copy(this.trayPoint(made?.tray ?? 0));
      this.root.add(cup);
      g.cup?.group.removeFromParent();
      g.cup = { group: cup, from: cup.position.clone(), fly: 0 };
      if (e.quality >= 0.7) {
        g.joy = 1.15;
        this.crumbs.burst(g.fig.headTop(new THREE.Vector3()), e.quality > 0.9 ? 34 : 16, [PALETTE.matcha, PALETTE.gold, PALETTE.cream, 0xe86a8a], 6, 0.17, 0);
      }
      if (e.tip > 0 && g.seat !== null) this.crumbs.burst(this.room.tableSpot(g.seat).clone(), 10, [PALETTE.gold], 4.5, 0.2, 2.34);
    }
    if (e.type === 'drinkSentBack') {
      const g = this.guests.get(e.customerId);
      if (g) g.upset = 1.6;
    }
    if (e.type === 'customerLeft') {
      const g = this.guests.get(e.customerId);
      if (g) { g.mood = e.reason; if (e.reason === 'angry' || e.reason === 'impatient') g.upset = 0.7; }
    }
    if (e.type === 'customerTurnedAway') {
      const look = state.shift?.customers.find((c) => c.id === e.customerId)?.look ?? this.passers.get(e.customerId);
      const walker = this.guests.get(e.customerId);
      if (walker || !look) return;
      const g = this.spawn(e.customerId, look, [(e.customerId % 2 ? 1 : -1) * 5, WALK_Z]);
      g.mood = 'impatient';
      this.walk(g, [[g.side * 5, WALK_Z], [g.side * 1, 5.4], [g.side * -34, WALK_Z]], 5.5);
      this.passing.push(g);
    }
  }
  private walk(g: Guest, points: Flat[], speed: number): void {
    g.path = new Path(points);
    g.walked = 0;
    g.speed = speed;
  }
  private here(g: Guest): Flat { return [g.fig.position.x, g.fig.position.z]; }

  update(state: Readonly<GameState>, view: WorldView, dt: number, gameDt: number): void {
    const shift = state.shift;
    const live = new Set<number>();
    for (const t of shift?.trays ?? []) if (t.drink?.vessel) this.served.set(t.drink.customerId, { vessel: t.drink.vessel, tray: t.index });
    for (const c of shift?.customers ?? []) {
      if (c.stage === 'gone') continue;
      live.add(c.id);
      let g = this.guests.get(c.id);
      if (!g) this.guests.set(c.id, (g = this.spawn(c.id, c.look, this.startOf(c))));
      g.c = c;
      if (g.fig.look !== c.look) g.fig.look = c.look;
      this.plan(g, c);
      this.animate(g, view, dt, gameDt);
    }
    for (const [id, g] of this.guests) {
      if (live.has(id)) continue;
      this.guests.delete(id);
      g.c = null;
      g.fig.pick = null;
      if (g.stage !== LEAVING) this.walk(g, this.room.exit(this.here(g), this.room.seat(g.seat), g.side), 8);
      this.passing.push(g);
    }
    this.approach(shift, live, gameDt);
    for (let i = this.passing.length - 1; i >= 0; i--) {
      const g = this.passing[i];
      this.animate(g, view, dt, gameDt);
      if (g.path && g.walked < g.path.length) continue;
      this.drop(g);
      this.passing.splice(i, 1);
    }
  }
  private startOf(c: Customer): Flat {
    const seat = this.room.seat(c.tableId);
    if (c.stage === 'queueing') return slotPoint(c.slot ?? 0);
    return seat && c.stage !== 'arriving' ? [seat.x, seat.z] : [0, 1.4];
  }
  /** Guests due soon already walk along the pavement. */
  private approach(shift: GameState['shift'], live: Set<number>, gameDt: number): void {
    if (!shift || gameDt > 1) return;
    for (const a of shift.arrivals) {
      const wait = a.at - shift.time, { id, look } = a.customer;
      if (wait <= 0 || wait > 4.2 || live.has(id) || this.guests.has(id)) continue;
      this.passers.set(id, look);
      const side = id % 2 ? 1 : -1, key = -1000 - id;
      let g = this.passing.find((p) => p.id === key);
      if (!g) {
        g = this.spawn(key, look, [side * 27, WALK_Z]);
        g.side = side;
        this.walk(g, [[side * (4 + wait * 5.6), WALK_Z], [side * 4, WALK_Z]], 5.6);
        this.passing.push(g);
      }
    }
  }
  /** Picks a new route when the sim moves a customer to another stage, queue slot or seat. */
  private plan(g: Guest, c: Customer): void {
    const first = g.stage === '';
    g.stage = c.stage;
    if (c.tableId !== null) g.seat = c.tableId;
    const seat = this.room.seat(g.seat);
    if (c.stage === 'arriving' && seat) {
      if (g.goal !== `in:${g.seat}`) {
        g.goal = `in:${g.seat}`;
        const far = first || this.here(g)[1] > 3;
        this.walk(g, this.room.entry(far ? [g.side * 6, 5.6] : this.here(g), seat), 9);
      }
      g.speed = c.stageLength > 0 ? g.path!.length / c.stageLength : 9;
      g.walked = g.path!.length * (c.stageLength > 0 ? Math.min(1, c.stageTime / c.stageLength) : 1);
      return;
    }
    if (c.stage === LEAVING) {
      if (g.goal === LEAVING) return;
      g.goal = LEAVING;
      this.walk(g, this.room.exit(this.here(g), seat, g.side), g.mood === 'angry' || g.mood === 'impatient' ? 10 : 7.5);
      g.cup?.group.removeFromParent();
      g.cup = null;
      return;
    }
    if (c.stage === 'queueing' || !seat) {
      const goal = `slot:${c.slot ?? 0}`;
      if (g.goal === goal) return;
      g.goal = goal;
      if (first) g.path = null; else this.walk(g, [this.here(g), slotPoint(c.slot ?? 0)], 5);
      return;
    }
    const goal = `seat:${g.seat}`;
    if (g.goal === goal) return;
    const walked = g.goal === `in:${g.seat}`;
    g.goal = goal;
    // The chair wins over any walk that is still under way.
    if (walked || first) { g.path = null; g.fig.position.set(seat.x, 0, seat.z); if (first) g.fig.heading = seat.heading; } else this.walk(g, this.room.entry(this.here(g), seat), 9);
    if (first && c.stage === 'seated') {
      const cup = makeServed(c.order === 'usucha' ? 'bowl' : 'cup', c.order);
      this.root.add(cup);
      g.cup = { group: cup, from: cup.position.clone(), fly: 1 };
    }
  }
  private animate(g: Guest, view: WorldView, dt: number, gameDt: number): void {
    const { fig, c } = g, busy = g.joy > 0 || (g.upset > 0 && g.stage === LEAVING);
    g.joy = Math.max(0, g.joy - gameDt);
    g.upset = Math.max(0, g.upset - gameDt);
    if (g.path && !busy && g.stage !== 'arriving') g.walked = Math.min(g.path.length, g.walked + g.speed * gameDt);
    const moving = !!g.path && g.walked < g.path.length && !busy;
    if (g.path) {
      const heading = g.path.at(g.walked, fig.position);
      if (moving) fig.heading = turnTo(fig.heading, heading, damp(12, Math.max(dt, gameDt)));
    }
    fig.speed = Math.min(12, g.speed);
    fig.position.y = 0;
    fig.expression = c?.expression ?? (g.mood === 'angry' || g.mood === 'impatient' ? 'angry' : g.mood === 'happy' ? 'happy' : 'neutral');
    if (g.id < 0 && !c) fig.expression = 'neutral';
    const pickable = c && c.stage !== LEAVING;
    fig.pick = pickable ? (`customer:${c.id}` as PickId) : null;
    const face = (angle: number) => { if (!moving) fig.heading = turnTo(fig.heading, angle, damp(9, Math.max(dt, gameDt))); };

    let pose: FigurePose = moving ? 'walk' : 'idle';
    const seat = this.room.seat(g.seat), sitting = !!c && !!seat && !moving && c.stage !== 'arriving' && c.stage !== 'queueing' && c.stage !== LEAVING;
    if (!moving) face(sitting ? seat.heading : FACE_DOOR);
    if (g.joy > 0) {
      // Up from the chair with both feet, then back down.
      pose = 'wave';
      fig.expression = 'happy';
      fig.position.y = Math.abs(Math.sin(g.joy * 8.2)) * 0.62 + (sitting ? 0.9 : 0);
    } else if (g.upset > 0) {
      pose = 'angry';
      fig.expression = 'angry';
      if (sitting) fig.position.y = 0.9;
    } else if (c && !moving && c.stage !== 'arriving') pose = sitting ? this.seatedPose(g, c, view, seat, dt) : this.waitingPose(g, c, view, face);
    fig.pose = pose;
    const fuming = fig.expression === 'angry' && (g.stage === LEAVING || pose === 'angry');
    if (fuming) for (let i = g.puff.take(5, dt); i > 0; i--) this.puffs.emit(fig.position.x + (Math.random() - 0.5) * 0.8, 5.5, fig.position.z, 1.7, 0.6, 0.5, 0xd6452f, 0.9);
    this.carry(g, gameDt);
  }
  /** A guest who makes a scene stands up; everybody else stays in the chair and shows patience with small moves. */
  private seatedPose(g: Guest, c: Customer, view: WorldView, seat: { heading: number }, dt: number): FigurePose {
    const { fig } = g, t = view.time + g.phase, left = c.patienceMax > 0 ? c.patience / c.patienceMax : 1;
    if (c.stage === 'dialogue') {
      fig.position.y = 0.9;
      if (c.situation === 'on-phone') return 'phone';
      if (c.situation === 'free-drink' || c.situation === 'allergy' || c.situation === 'changes-order') return Math.sin(t * 1.6) > 0 ? 'wave' : 'idle';
      return Math.sin(t * 1.3) > -0.2 ? 'angry' : 'idle';
    }
    if (c.stage === 'seated') return 'sit';
    if (left < SHIFT.patienceLowAt) {
      fig.heading = seat.heading + Math.sin(t * 15) * 0.09;
      for (let i = g.puff.take(2.2, dt); i > 0; i--) this.puffs.emit(fig.position.x + (Math.random() - 0.5) * 0.8, 5, fig.position.z, 1.7, 1.1, 0.5, 0xd6452f, 0.9);
    } else if (left < 0.55) fig.heading = seat.heading + Math.sin(t * 1.1) * 0.35;
    return 'sit';
  }
  /** Patience in the queue: calm, then restless, then foot-stamping. */
  private waitingPose(g: Guest, c: Customer, view: WorldView, face: (a: number) => void): FigurePose {
    const left = c.patienceMax > 0 ? c.patience / c.patienceMax : 1, t = view.time + g.phase, fig = g.fig;
    if (left < SHIFT.patienceLowAt) {
      fig.position.x += Math.sin(t * 17) * 0.035;
      return Math.sin(t * 1.9) > -0.1 ? 'angry' : 'idle';
    }
    if (left < 0.55) {
      const look = Math.sin(t * 0.9);
      if (look > 0.55) face(FACE_DOOR + 0.9); else if (look < -0.6) face(FACE_DOOR - 0.9);
      fig.position.y = Math.max(0, Math.sin(t * 9)) * 0.07;
      return look > 0.2 ? 'work' : 'idle';
    }
    if (left < 0.8 && Math.sin(t * 0.45) > 0.45) return 'phone';
    return 'idle';
  }
  private carry(g: Guest, gameDt: number): void {
    const cup = g.cup;
    if (!cup) return;
    if (g.seat !== null) this.room.tableSpot(g.seat, SPOT); else SPOT.copy(g.fig.position).setY(3);
    cup.fly = Math.min(1, cup.fly + gameDt * 2.4);
    if (cup.fly < 1) {
      const k = cup.fly * cup.fly * (3 - 2 * cup.fly);
      cup.group.position.lerpVectors(cup.from, SPOT, k);
      cup.group.position.y += Math.sin(k * Math.PI) * 1.3;
      cup.group.rotation.y = k * Math.PI * 2;
      return;
    }
    cup.group.position.copy(SPOT);
    if (g.fig.pose === 'sit' && g.stage === 'seated' && Math.sin(g.fig.time * 0.7) > 0.84) handPoint(g.fig, cup.group.position);
  }
  headTop(id: number): THREE.Vector3 | null {
    const fig = this.figure(id);
    if (!fig) return null;
    const p = fig.headTop(new THREE.Vector3());
    return p.setY(p.y - fig.position.y);
  }
}
const grip = new THREE.Matrix4();
/** Cups stay upright, so only the place of the hand counts. */
function handPoint(fig: Minifig, out: THREE.Vector3): THREE.Vector3 {
  out.setFromMatrixPosition(fig.hand('R', grip));
  out.y -= 0.35;
  return out;
}
