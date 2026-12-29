/** Cars, black delivery vans, the milestone LRT, boats and people. More of them are black as the company grows. */
import * as THREE from 'three';
import { PALETTE } from '../../bricks';
import { makeRandom, pick } from '../../rng';
import { AVENUE, CANAL, districtCenter, LRT_TOP } from './layout';
import { boatModel, carModel, personRest, personTop, sailModel, trainModel, vanModel } from './models';
import { Stamp } from './stamp';

const LANE = 0.85;
/** Rounded rectangle driven on its inner lane. Loops share an avenue only in opposite lanes, so nothing ever crosses. */
class Loop {
  readonly length: number;
  private w: number; private d: number; private cx: number; private cz: number;
  constructor(x0: number, x1: number, z0: number, z1: number) {
    this.w = x1 - x0 - LANE * 2; this.d = z1 - z0 - LANE * 2; this.cx = (x0 + x1) / 2; this.cz = (z0 + z1) / 2;
    this.length = 2 * (this.w + this.d);
  }
  place(distance: number, out: THREE.Matrix4, y: number): THREE.Matrix4 {
    const { w, d } = this, turn = 1.6;
    let s = ((distance % this.length) + this.length) % this.length, side = 0;
    const sides = [w, d, w, d];
    while (s >= sides[side]) { s -= sides[side]; side = (side + 1) % 4; }
    const corner = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let x = corner[side][0] + step[side][0] * s, z = corner[side][1] + step[side][1] * s, dx = step[side][0], dz = step[side][1];
    const bend = (other: number, k: number) => {
      const c = 0.5 - k * 0.5;
      dx = dx * (1 - c) + step[other][0] * c; dz = dz * (1 - c) + step[other][1] * c;
      // Cuts the corner a little, like a real turn.
      x += (step[(side + 1) % 4][0]) * (other === (side + 1) % 4 ? c * c * turn * 0.8 : 0) - (other === (side + 3) % 4 ? step[(side + 3) % 4][0] * c * c * turn * 0.8 : 0);
      z += (step[(side + 1) % 4][1]) * (other === (side + 1) % 4 ? c * c * turn * 0.8 : 0) - (other === (side + 3) % 4 ? step[(side + 3) % 4][1] * c * c * turn * 0.8 : 0);
    };
    if (sides[side] - s < turn) bend((side + 1) % 4, (sides[side] - s) / turn);
    else if (s < turn) bend((side + 3) % 4, s / turn);
    return out.makeRotationY(Math.atan2(dx, dz)).setPosition(this.cx + x, y, this.cz + z);
  }
}
const [X0, X1, X2, X3] = AVENUE.x, [Z0, Z1, Z2, Z3] = AVENUE.z;
const LOOPS = [new Loop(X0, X3, Z0, Z1), new Loop(X0, X1, Z2, Z3), new Loop(X1, X2, Z2, Z3), new Loop(X2, X3, Z1, Z2)];
const LRT = new Loop(X1, X2, Z1, Z2);
const SHARE = [11, 10, 8, 6];
interface Car { loop: number; offset: number; speed: number }

export class Traffic {
  readonly group = new THREE.Group();
  private cars: Car[] = [];
  private people: { x: number; z: number; from: number; span: number; speed: number; phase: number }[] = [];
  private carStamp: Stamp; private vans: Stamp;
  private train = new Stamp(2, trainModel);
  private boats = new Stamp(3, boatModel);
  private sails = new Stamp(3, sailModel, { castShadow: false });
  private tops: Stamp; private rests: Stamp;

  constructor(lowDetail: boolean) {
    const rand = makeRandom(12);
    LOOPS.forEach((loop, k) => {
      const speed = 4.2 + k * 0.4;
      for (let i = 0; i < SHARE[k]; i++) this.cars.push({ loop: k, offset: ((i + rand() * 0.4) * loop.length) / SHARE[k], speed });
    });
    const none = { castShadow: false };
    this.carStamp = new Stamp(this.cars.length, carModel, { ...none, tinted: true });
    this.vans = new Stamp(this.cars.length, vanModel, none);
    this.cars.forEach((_, i) => this.carStamp.place(i, null, C.set(pick([0xd8432f, 0x3f88a5, 0xe0a030, 0xf3f1ea, 0x4b7f52, 0x8fa3b0, 0xb3365b], rand()))));
    for (let d = 1; d <= 10; d++) {
      const c = districtCenter(d);
      for (let i = 0; i < (lowDetail ? 4 : 11); i++) {
        const lane = i % 3 === 2 ? 6.95 : i % 2 ? 1.05 : -1.05;
        this.people.push({ x: c.x, z: c.z + lane + rand() * 0.25, from: -13, span: 26, speed: (0.5 + rand() * 0.5) * (rand() < 0.5 ? -1 : 1), phase: rand() * 26 });
      }
    }
    this.tops = new Stamp(this.people.length, personTop, { ...none, tinted: true });
    this.rests = new Stamp(this.people.length, personRest, none);
    this.people.forEach((_, i) => this.tops.place(i, null, C.set(pick([0xd8432f, 0x3f88a5, 0xe0a030, 0xf3f1ea, 0x4b7f52, 0xe58fa5, PALETTE.black], rand()))));
    for (const s of [this.carStamp, this.vans, this.train, this.boats, this.sails, this.tops, this.rests]) this.group.add(s.group);
  }
  update(time: number, branches: number, lrt: boolean): void {
    // One black van per four branches once the warehouse runs.
    const vans = branches >= 10 ? Math.min(this.cars.length, Math.round(branches / 4)) : 0;
    this.cars.forEach((car, i) => {
      const at = LOOPS[car.loop].place(car.offset + time * car.speed, M, 0.05), van = (i * 7) % this.cars.length < vans;
      this.carStamp.place(i, van ? null : at);
      this.vans.place(i, van ? at : null);
    });
    for (let i = 0; i < 2; i++) this.train.place(i, lrt ? LRT.place(time * 7 - i * 4.5, M, LRT_TOP) : null);
    for (let i = 0; i < 3; i++) {
      const span = 74, x = ((time * 1.3 + i * 26) % span) - 60;
      this.boats.place(i, M.makeRotationY(Math.PI / 2).setPosition(x, -1.5 + Math.sin(time * 1.2 + i) * 0.05, (CANAL.far + CANAL.near) / 2 + (i - 1) * 0.3));
    }
    [[44, 47, 0.6], [58, 20, -0.8], [62, -14, 2.4]].forEach(([x, z, turn], i) => {
      E.set(Math.sin(time * 0.9 + i) * 0.04, turn, Math.sin(time * 0.7 + i * 2) * 0.07);
      this.sails.place(i, M.makeRotationFromEuler(E).setPosition(x + Math.sin(time * 0.06 + i) * 4, -1.45, z + Math.cos(time * 0.05 + i) * 3));
    });
    this.people.forEach((p, i) => {
      const s = (((p.phase + time * p.speed) % p.span) + p.span) % p.span;
      M.makeRotationY(p.speed > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(p.x + p.from + s, 0.14 + Math.abs(Math.sin(time * 5 + i)) * 0.06, p.z);
      this.tops.place(i, M);
      this.rests.place(i, M);
    });
  }
  dispose(): void { for (const s of [this.carStamp, this.vans, this.train, this.boats, this.sails, this.tops, this.rests]) s.dispose(); }
}
const M = new THREE.Matrix4(), C = new THREE.Color(), E = new THREE.Euler();
