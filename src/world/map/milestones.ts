/** What each milestone adds to the city. Everything here is black and matcha, so the city visibly becomes yours. */
import * as THREE from 'three';
import { type BrickBatch, brickSign, buildParts, disposeGroup, PALETTE, shade } from '../../bricks';
import { BOWL_TOWER } from './districts';
import { AVENUE, districtCenter, LRT_TOP, PARK } from './layout';
import type { Sparks } from './sparks';

const { black, blackSoft, blackEdge, matcha, matchaDeep, gold, cream, steel } = PALETTE;
interface Item { at: number; group: THREE.Group; rest: THREE.Vector3; age: number; idle?: (g: THREE.Group, time: number, rest: THREE.Vector3) => void }
const RISE = 1.1;

function bowl(b: BrickBatch, y: number, r: number, color: number): void {
  b.round(0, y, 0, r * 0.45, r * 0.18, { color: shade(color, 0.05), segments: 20 });
  b.round(0, y + r * 0.18, 0, r * 0.5, r * 0.5, { color, rTop: r * 0.92, segments: 20 });
  b.round(0, y + r * 0.68, 0, r * 0.92, r * 0.34, { color, rTop: r, segments: 20 });
  b.round(0, y + r * 1.02, 0, r * 0.88, 0.05, { color: matcha, finish: 'neon', segments: 20 });
}
const BUILD: Record<number, { position: THREE.Vector3; make: (b: BrickBatch) => void; idle?: Item['idle'] }> = {
  1: {
    position: PARK.clone().setY(0.36),
    make(b) {
      for (let i = 0; i < 3; i++) b.brick(0, i * 0.4, 0, 4 - i, 4 - i, { h: 0.4, color: i % 2 ? blackSoft : black, finish: 'matte' });
      b.block(0, 1.2, 0, 1.5, 0.9, 1.5, { color: black, finish: 'matte' });
      bowl(b, 2.1, 1.1, blackEdge);
    },
  },
  5: {
    position: PARK.clone().add(new THREE.Vector3(9.2, 3.4, 5)),
    make(b) {
      for (let i = 0; i < 12; i++) b.at(0, 0, 0, (i * Math.PI) / 6, () => {
        const color = i % 2 ? black : matcha;
        b.block(0, 4.1, 2.5, 1.42, 2.4, 0.5, { color, bevel: 0.12 });
        b.block(0, 2.3, 2, 1.2, 2.1, 0.5, { color, rot: [-0.45, 0, 0], bevel: 0.12 });
        b.block(0, 6.2, 2.2, 1.24, 1.9, 0.5, { color, rot: [0.62, 0, 0], bevel: 0.12 });
        b.block(0, 7.55, 0.9, 0.8, 0.4, 1.7, { color, rot: [0.18, 0, 0], bevel: 0.1 });
      });
      b.round(0, 7.8, 0, 0.6, 0.3, { color: matchaDeep });
      for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) b.block(x, 0.8, z, 0.06, 1.9, 0.06, { color: cream });
      b.block(0, 0, 0, 1.5, 0.9, 1.5, { color: 0x8a5a34 });
      b.block(0, 0.8, 0, 1.7, 0.2, 1.7, { color: 0xb9844f });
      b.round(0, 1.7, 0, 0.3, 0.5, { color: 0xffa640, finish: 'neon', rTop: 0.05 });
    },
    idle: (g, time, rest) => { g.position.set(rest.x + Math.sin(time * 0.17) * 0.8, rest.y + Math.sin(time * 0.6) * 0.5, rest.z + Math.cos(time * 0.13) * 0.5); g.rotation.y = time * 0.12; },
  },
  10: {
    position: new THREE.Vector3(-56.6, 0.06, -24),
    make(b) {
      b.block(0, 0, 0.6, 13, 0.06, 9, { color: PALETTE.asphalt, finish: 'matte' });
      for (let i = 0; i < 7; i++) b.block(0, 0.05 + i * 0.5, -0.8, 11 - (i % 2) * 0.06, 0.49, 5.4 - (i % 2) * 0.06, { color: i % 2 ? blackSoft : black, finish: 'matte' });
      for (let i = 0; i < 4; i++) b.at(-4.1 + i * 2.75, 3.55, -0.8, Math.PI / 2, () => { b.slope(0, 0, 0, 5.5, 1.3, 2.7, { color: matchaDeep }); });
      for (const x of [-3.4, -0.4, 2.6]) { b.block(x, 0.1, 1.95, 2.1, 2, 0.12, { color: matcha }); for (let i = 0; i < 4; i++) b.block(x, 0.35 + i * 0.45, 2.02, 1.9, 0.07, 0.05, { color: matchaDeep }); }
      brickSign(b, 'KURO', 0, 2.35, 1.95, { height: 0.95, color: matcha, finish: 'neon', depth: 0.12 });
      for (const [x, z, y] of [[-4.8, 3.4, 0], [-3.5, 3.4, 0], [-4.2, 3.4, 1], [4.4, 3.8, 0], [4.6, 2.6, 0]]) b.block(x, 0.05 + y, z, 1.15, 0.95, 1.15, { color: y ? matcha : 0xb98a56 });
    },
  },
  25: {
    position: new THREE.Vector3(32, 0, -64),
    make(b) {
      for (let i = 0; i < 6; i++) {
        const w = 40 - i * 4.4, z = 8 - i * 3.6, y = i * 1.35;
        b.block(i * 0.8, y, z - 4, w, 1.35, 12 - i, { color: shade(0x7a5b3c, i * 0.012), finish: 'matte' });
        for (let k = 0; k < Math.floor(w / 1.25); k++) b.sphere(i * 0.8 - w / 2 + 0.8 + k * 1.25, y + 1.5, z + 1.1, 0.72, { color: k % 3 ? matcha : shade(matcha, -0.05), faceted: true });
        for (let k = 0; k < Math.floor(w / 1.25); k++) b.sphere(i * 0.8 - w / 2 + 0.8 + k * 1.25, y + 1.5, z - 0.4, 0.72, { color: k % 4 ? shade(matcha, -0.03) : matcha, faceted: true });
      }
      b.at(6, 8.1, -15, 0, () => { b.block(0, 0, 0, 6, 2.4, 4, { color: black, finish: 'matte' }); b.block(0, 0.6, 2.02, 4.4, 1.1, 0.08, { color: 0xffc98a, finish: 'neon' }); for (const s of [0, Math.PI]) b.at(0, 2.4, 0, s, () => { b.slope(0, 0, 1.3, 7.4, 1.6, 2.7, { color: matchaDeep }); }); });
    },
  },
  50: {
    position: new THREE.Vector3((AVENUE.x[1] + AVENUE.x[2]) / 2, 0.06, (AVENUE.z[1] + AVENUE.z[2]) / 2),
    make(b) {
      const w = AVENUE.x[2] - AVENUE.x[1] - 1.7, d = AVENUE.z[2] - AVENUE.z[1] - 1.7, rail = LRT_TOP - 0.14, deck = rail - 0.3, concrete = 0xb9bcb8;
      const pillar = (x: number, z: number) => { b.block(x, 0, z, 0.5, deck - 0.3, 0.5, { color: concrete }); b.block(x, deck - 0.3, z, 1.3, 0.3, 1.3, { color: concrete }); };
      for (const s of [-1, 1]) {
        b.block(0, deck, (s * d) / 2, w + 1.7, 0.3, 1.7, { color: concrete });
        b.block((s * w) / 2, deck, 0, 1.7, 0.3, d - 1.7, { color: concrete });
        for (let i = 0; i <= 5; i++) pillar((i / 5 - 0.5) * w, (s * d) / 2);
        for (let i = 1; i < 4; i++) pillar((s * w) / 2, (i / 4 - 0.5) * d);
        for (const e of [-0.42, 0.42]) {
          b.block(0, rail, s * (d / 2 + e), w + e * 2, 0.05, 0.12, { color: steel, finish: 'metal', bevel: 0.001 });
          b.block(s * (w / 2 + e), rail, 0, 0.12, 0.05, d + e * 2, { color: steel, finish: 'metal', bevel: 0.001 });
        }
      }
      brickSign(b, 'LRT', 0, deck - 0.95, d / 2 + 0.95, { height: 0.9, color: matcha, finish: 'neon', depth: 0.12, board: { color: black, pad: 0.16, depth: 0.12 } });
    },
  },
  75: {
    position: districtCenter(10).add(new THREE.Vector3(BOWL_TOWER.x, BOWL_TOWER.y, BOWL_TOWER.z)),
    make(b) {
      b.round(0, 0, 0, 1.6, 0.4, { color: blackEdge });
      bowl(b, 0.4, 3.2, black);
      b.at(1.2, 3.4, 0, 0.4, () => {
        b.round(0, 2.6, 0, 0.42, 1.9, { color: 0xd9b777, rot: [0, 0, -0.3], segments: 10 });
        for (let i = 0; i < 12; i++) b.block(Math.cos(i * 0.524) * 0.45, 0, Math.sin(i * 0.524) * 0.45, 0.13, 2.7, 0.13, { color: 0xe6c98d, rot: [0, 0, -0.16] });
      });
    },
  },
  100: {
    position: PARK.clone().add(new THREE.Vector3(0, 0.36, -5.2)),
    make(b) {
      b.brick(0, 0, 0, 10, 2, { h: 0.6, color: black, finish: 'matte' });
      brickSign(b, '100', 0, 0.6, -0.4, { height: 6.5, color: gold, finish: 'neon', depth: 0.8 });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.round(s * 4.5, 0.6 + i * 0.7, 0, 0.36 - i * 0.05, 0.7, { color: i % 2 ? gold : matcha, segments: 8 });
    },
  },
};
export class Milestones {
  readonly group = new THREE.Group();
  private items: Item[] = [];
  private beams = new THREE.Group();
  private beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uNight: { value: 0 } },
    vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uNight; varying float vUp; void main() { gl_FragColor = vec4(vec3(0.75, 1.0, 0.5) * (1.0 - vUp) * (1.0 - vUp) * 0.22 * uNight, 1.0); }',
  });
  private cone = new THREE.CylinderGeometry(2.6, 0.25, 46, 16, 1, true).translate(0, 23, 0);

  constructor(private sparks: Sparks) {
    for (const [at, spec] of Object.entries(BUILD)) {
      const group = buildParts(spec.make, { mode: 'all' });
      group.position.copy(spec.position);
      group.visible = false;
      this.items.push({ at: Number(at), group, rest: spec.position, age: 99, idle: spec.idle });
      this.group.add(group);
    }
    for (const [x, z] of [[-4.5, -5], [4.5, -5]]) {
      const mesh = new THREE.Mesh(this.cone, this.beamMaterial);
      mesh.position.set(PARK.x + x, 1, PARK.z + z);
      mesh.renderOrder = 6;
      this.beams.add(mesh);
    }
    this.beams.visible = false;
    this.group.add(this.beams);
  }
  /** Returns true when something appeared or went. */
  sync(reached: readonly number[], animate: boolean): boolean {
    let changed = false;
    for (const item of this.items) {
      const on = reached.includes(item.at);
      if (on === item.group.visible) continue;
      item.group.visible = on;
      item.age = on && animate ? 0 : 99;
      changed = true;
    }
    return changed;
  }
  /** Returns true while the shadow map has to follow. */
  /** `party`: on the last flight nothing floats in front of the big 100. */
  update(night: number, time: number, dt: number, party = false): boolean {
    let moving = false;
    for (const item of this.items) {
      if (item.at === 5) item.group.position.y = party ? -80 : item.rest.y;
      if (!item.group.visible) continue;
      if (item.age < RISE) {
        const first = item.age === 0;
        item.age += dt;
        const t = Math.min(1, item.age / RISE), k = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
        item.group.scale.setScalar(Math.max(0.01, k));
        if (first) this.sparks.burst(item.rest.clone().setY(item.rest.y + 3), 70, [matcha, gold, cream, 0xe86a8a], 14, 1.6, true);
        moving = true;
      } else item.group.scale.setScalar(1);
      if (!(party && item.at === 5)) item.idle?.(item.group, time, item.rest);
    }
    this.beams.visible = night > 0.05 && this.items.some((i) => i.at === 100 && i.group.visible);
    this.beamMaterial.uniforms.uNight.value = night;
    this.beams.children.forEach((beam, i) => beam.rotation.set(0.22 * Math.sin(time * 0.35 + i * 2), 0, (i ? -1 : 1) * (0.28 + 0.2 * Math.sin(time * 0.5 + i))));
    return moving;
  }
  dispose(): void {
    for (const item of this.items) disposeGroup(item.group);
    this.cone.dispose();
    this.beamMaterial.dispose();
  }
}
