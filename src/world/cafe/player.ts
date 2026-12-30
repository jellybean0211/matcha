/** The player's own figure. The sim moves it; this file walks, works, carries and marks it. */
import * as THREE from 'three';
import type { GameState, WorldView } from '../../contract';
import { type Minifig, type MinifigCrowd } from '../../bricks';
import { stationCell, WALK_SPEED } from '../../floor';
import { staffLook } from '../../looks';
import { makeRandom } from '../../rng';
import { damp, flat, turnTo } from './layout';

const FALLBACK = staffLook(makeRandom(7));
export class PlayerView {
  readonly group = new THREE.Group();
  readonly hands = { position: new THREE.Vector3(), heading: 0 };
  /** null while no figure stands in the room. */
  position: THREE.Vector3 | null = null;
  private fig: Minifig | null = null;
  private readonly material = new THREE.MeshBasicMaterial({ color: 0xb7f06a, transparent: true, opacity: 0.9, depthWrite: false });
  private readonly behind = new THREE.MeshBasicMaterial({ color: 0xb7f06a, transparent: true, opacity: 0.35, depthTest: false, depthWrite: false });
  constructor(private readonly crowd: MinifigCrowd) {
  }
  private joy = 0;
  cheer(): void { this.joy = 1.8; }
  reset(): void {
    if (this.fig) this.crowd.remove(this.fig);
    this.fig = null;
  }
  update(state: Readonly<GameState>, view: WorldView, dt: number, gameDt: number): void {
    const { shift } = state, look = shift?.setup.avatar ?? state.business.avatar ?? FALLBACK;
    const fresh = !this.fig;
    const fig = (this.fig ??= this.crowd.add(look)), player = shift?.player ?? null, k = Math.max(dt, gameDt);
    fig.look = look;
    fig.pick = 'player';
    fig.position.y = 0;
    this.position = fig.position;
    if (player) {
      const walking = player.path.length > 0, carrying = player.carrying !== null;
      fig.position.x = player.x;
      fig.position.z = player.z;
      fig.heading = fresh ? player.heading : turnTo(fig.heading, player.heading, damp(16, k));
      fig.speed = WALK_SPEED;
      const drink = shift!.trays[shift!.activeTray]?.drink, busy = !!drink && drink.stepIndex < drink.steps.length && player.station !== null;
      const chore = shift!.chores.some((c) => c.active);
      fig.pose = walking && carrying ? 'hold' : walking ? 'walk' : busy || chore ? 'work' : carrying ? 'hold' : 'idle';
      const patience = shift!.customers.some((c) => c.stage === 'waiting' && c.patience < c.patienceMax * 0.25);
      fig.expression = patience ? 'worried' : 'happy';
      if (walking && carrying) stride(fig, dt);
    } else {
      const [x, z] = flat(stationCell('whisk'));
      fig.position.set(x, 0, z);
      fig.heading = turnTo(fig.heading, 0.5, damp(6, k));
      fig.pose = 'idle';
      fig.expression = 'happy';
    }
    if (state.view.portrait) { fig.heading = turnTo(fig.heading, Math.PI / 4, damp(10, k)); fig.pose = 'idle'; fig.expression = 'happy'; }
    if (this.joy > 0) {
      this.joy = Math.max(0, this.joy - dt);
      fig.pose = 'wave';
      fig.heading = turnTo(fig.heading, Math.PI / 4, damp(14, dt));
      fig.position.y = Math.abs(Math.sin(this.joy * 7)) * 1.1;
    }
    this.hands.heading = fig.heading;
    this.hands.position.set(fig.position.x + Math.sin(fig.heading) * 1.4, 1.95, fig.position.z + Math.cos(fig.heading) * 1.4);
  }
  dispose(): void {
    this.reset();
    this.material.dispose();
    this.behind.dispose();
  }
}
/** The kit has no pose for walking with full hands, so the legs are driven under the `hold` pose, against its blend. */
function stride(fig: Minifig, dt: number): void {
  const blend = Math.min(1, dt * 12);
  if (blend > 0.9) return;
  const s = Math.sin(fig.stride), keep = 1 - blend;
  fig.joints.legL = (s * 0.75) / keep;
  fig.joints.legR = (-s * 0.75) / keep;
  fig.joints.lift = (Math.abs(Math.cos(fig.stride)) * 0.1) / keep;
}
