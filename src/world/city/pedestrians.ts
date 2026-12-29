import * as THREE from 'three';
import { disposeGroup, type Minifig, MinifigCrowd } from '../../bricks';
import type { Season, WeatherKind } from '../../contract';
import { randomLook } from '../../looks';
import { makeRandom, pick } from '../../rng';
import { CityBatch, fxMaterial, PAINT, toColor } from './cityBatch';
import { FEATURE } from './features';
import { CROSSING_X } from './street';
import type { Traffic } from './traffic';

const END = 78;
interface Walker { fig: Minifig; dir: 1 | -1; lane: number; far: boolean; speed: number; mode: 'walk' | 'wait' | 'cross' | 'look'; lookAt: number | null; mayCross: boolean; pause: number; umbrella: number }

/** People who pass by. They leave the terrace strip in front of the cafe to its guests. */
export class Pedestrians {
  readonly crowd: MinifigCrowd;
  readonly group = new THREE.Group();
  /** Live positions of everybody who walks. */
  readonly positions: THREE.Vector3[] = [];
  private walkers: Walker[] = [];
  private sitters: Minifig[] = [];
  private rand = makeRandom(808);
  private fx = fxMaterial(0.4);
  private umbrellas: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private top = new THREE.Vector3();
  private season: Season = 'bloom';

  constructor(lowDetail: boolean) {
    const count = lowDetail ? 8 : 20;
    this.crowd = new MinifigCrowd(count + 6);
    for (let i = 0; i < count; i++) {
      const fig = this.crowd.add(randomLook(this.rand, 'bloom')), dir = i % 2 ? 1 : -1;
      const w: Walker = { fig, dir, lane: this.rand(), far: i % 3 === 0, speed: 3.6 + this.rand() * 2.2, mode: 'walk', lookAt: null, mayCross: false, pause: 0, umbrella: pick([0xc8322b, 0x24282a, 0x2b62a8, 0xe0a030, 0x7fb04f], this.rand()) };
      fig.position.set(-END + (i / count) * END * 2, 0, this.laneZ(w, 40));
      fig.pose = 'walk';
      fig.expression = this.rand() < 0.5 ? 'happy' : 'neutral';
      this.walkers.push(w);
      this.positions.push(fig.position);
    }
    const b = new CityBatch();
    b.round(0, 0, 0, 1.75, 0.75, { color: PAINT, rTop: 0.12, segments: 8, flat: true });
    b.round(0, -2.4, 0, 0.06, 3.2, { color: 0x2a2e33, segments: 6 });
    this.umbrellas = new THREE.InstancedMesh(b.bake(), this.fx.material, count);
    this.umbrellas.setColorAt(0, toColor(0xffffff));
    this.umbrellas.castShadow = true;
    this.umbrellas.frustumCulled = false;
    this.fx.material.side = THREE.DoubleSide;
    this.group.add(this.crowd.group, this.umbrellas);
  }
  setScene(district: number, season: Season): void {
    this.season = season;
    for (const { fig } of this.walkers) fig.look = randomLook(this.rand, season);
    for (const fig of this.sitters) this.crowd.remove(fig);
    this.sitters = [];
    // TTDI has picnickers on the blanket in the park.
    if (district === 1 && season !== 'monsoon' && season !== 'rainy') for (const [x, z, heading] of [[-16.6, -5.4, 1.2], [-13.8, -3.6, -2.2], [-13.4, -7, -0.9]]) {
      const fig = this.crowd.add(randomLook(this.rand, season));
      fig.position.set(FEATURE.x + x, -0.95, FEATURE.z + z);
      fig.heading = heading;
      fig.pose = 'sit';
      fig.expression = 'happy';
      this.sitters.push(fig);
    }
  }
  private laneZ(w: Walker, x: number): number {
    if (w.far) return 27.8 + w.lane * 1.6;
    return Math.abs(x) < 19 ? 6.9 : 2.6 + w.lane * 1.7;
  }
  update(dt: number, weather: WeatherKind, night: number, traffic: Traffic): void {
    let busy = false;
    const hurry = weather === 'rain' || weather === 'storm' ? 1.35 : 1;
    for (const w of this.walkers) {
      const { fig } = w, p = fig.position;
      if (w.mode === 'walk') {
        const before = p.x;
        p.x += w.dir * w.speed * hurry * dt;
        const want = this.laneZ(w, p.x + w.dir * 8), step = 2.4 * dt;
        const dz = THREE.MathUtils.clamp(want - p.z, -step, step);
        p.z += dz;
        this.turn(fig, Math.atan2(w.dir * w.speed * dt, dz), dt);
        fig.pose = 'walk';
        fig.speed = w.speed * hurry;
        if (w.mayCross && (before - CROSSING_X) * (p.x - CROSSING_X) <= 0) { w.mode = 'wait'; w.pause = 0; p.x = CROSSING_X + (w.lane - 0.5) * 2; }
        if (w.lookAt !== null && !w.far && (before - w.lookAt) * (p.x - w.lookAt) <= 0) { w.mode = 'look'; w.lookAt = null; w.pause = 0; }
        if (p.x * w.dir > END) {
          p.x = -END * w.dir;
          w.far = this.rand() < 0.4;
          w.mayCross = this.rand() < 0.5;
          w.lookAt = this.rand() < 0.4 ? (this.rand() - 0.5) * 20 : null;
          p.z = this.laneZ(w, p.x);
          fig.look = randomLook(this.rand, this.season);
        }
      } else if (w.mode === 'look') {
        // Curious passers-by stop at the kerb and look into the cafe.
        w.pause += dt;
        this.turn(fig, Math.PI, dt);
        fig.pose = w.lane > 0.6 && w.pause > 1 && w.pause < 2.6 ? 'wave' : 'idle';
        if (w.pause > 3 + w.lane * 2) w.mode = 'walk';
      } else if (w.mode === 'wait') {
        const edge = w.far ? 24.8 : 7.2, dz = edge - p.z;
        w.pause += dt;
        this.turn(fig, w.far ? Math.PI : 0, dt);
        if (Math.abs(dz) > 0.1) { p.z += Math.sign(dz) * Math.min(Math.abs(dz), w.speed * dt); fig.pose = 'walk'; continue; }
        fig.pose = 'idle';
        busy = true;
        if (w.pause > 1 && traffic.clearToCross()) w.mode = 'cross';
      } else {
        const dir = w.far ? -1 : 1;
        busy = true;
        fig.pose = 'walk';
        p.z += dir * w.speed * 1.15 * dt;
        p.y = p.z > 8 && p.z < 24 ? -0.38 : 0;
        if ((w.far && p.z < 6.5) || (!w.far && p.z > 25.5)) { w.far = !w.far; w.mode = 'walk'; w.mayCross = false; p.y = 0; }
      }
    }
    traffic.crossingBusy = busy;
    this.crowd.update(dt);
    const wet = weather === 'rain' || weather === 'storm';
    this.umbrellas.visible = wet;
    this.fx.uniforms.uNight.value = night;
    if (!wet) return;
    let n = 0;
    for (const w of this.walkers) {
      if (w.lane < 0.2) continue;
      w.fig.headTop(this.top);
      this.umbrellas.setMatrixAt(n, this.m.makeRotationY(w.lane * 6).setPosition(this.top.x + 0.3, this.top.y + 0.35, this.top.z));
      this.umbrellas.setColorAt(n++, toColor(w.umbrella));
    }
    this.umbrellas.count = n;
    this.umbrellas.instanceMatrix.needsUpdate = true;
    this.umbrellas.instanceColor!.needsUpdate = true;
  }
  private turn(fig: Minifig, to: number, dt: number): void {
    const diff = Math.atan2(Math.sin(to - fig.heading), Math.cos(to - fig.heading));
    fig.heading += diff * Math.min(1, dt * 9);
  }
  dispose(): void {
    this.crowd.dispose();
    this.umbrellas.geometry.dispose();
    this.fx.material.dispose();
    disposeGroup(this.group);
  }
}
