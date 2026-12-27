/**
 * One model per furniture kind. Origin is the middle of the footprint at rot 0, a cell is 2 studs, fronts face +z.
 * `extras` adds the moving parts and returns their animation.
 */
import * as THREE from 'three';
import type { FurnitureKind } from '../../contract';
import { type BrickBatch, buildParts, cached, normalize, PALETTE, shade } from '../../bricks';
import { makeRandom, pick } from '../../rng';

type Animate = (time: number, dt: number) => void;
export interface FurnitureModel {
  build(b: BrickBatch): void;
  extras?(root: THREE.Group, phase: number): Animate;
  /** Height of the click box. Seating is low so it never covers a guest. */
  height: number;
  /** Height and reach of the warm pool of light at night. */
  glow?: { y: number; r: number };
}
const BLACK = PALETTE.black, EDGE = PALETTE.blackEdge, VELVET = 0x3f7040;

/** Black frame, matcha cushion. Seat height 1.35 fits the sit pose. Faces +z. */
function stool(b: BrickBatch): void {
  for (const x of [-0.55, 0.55]) {
    b.block(x, 0, 0.5, 0.18, 1.12, 0.18, { color: BLACK });
    b.block(x, 0, -0.55, 0.18, 2.75, 0.18, { color: BLACK, rot: [-0.05, 0, 0] });
  }
  b.block(0, 1.05, 0, 1.4, 0.14, 1.3, { color: BLACK });
  b.block(0, 1.18, 0.03, 1.26, 0.18, 1.16, { color: PALETTE.matcha, finish: 'matte', bevel: 0.08 });
  b.block(0, 1.8, -0.62, 1.2, 0.24, 0.14, { color: BLACK });
  b.block(0, 2.3, -0.64, 1.36, 0.52, 0.18, { color: PALETTE.wood, bevel: 0.07 });
}
function vase(b: BrickBatch, x: number, y: number, z: number, seed = 1): void {
  b.round(x, y, z, 0.13, 0.26, { color: PALETTE.cream, rTop: 0.09, segments: 10 });
  for (let i = 0; i < 4; i++) b.leaf(x, y + 0.24, z, 0.34, { color: PALETTE.leafSpring[i % 3], rot: [-0.9, i * 1.6 + seed, 0] });
  b.round(x, y + 0.52, z, 0.1, 0.08, { color: [0xf3b6c8, 0xf2c230, 0xf3f1ea][seed % 3], segments: 6, flat: true });
}
const at = (b: BrickBatch, x: number, z: number, heading: number, fn: () => void) => b.at(x, 0, z, heading, fn);
const bend = (points: [number, number, number][], r: number, key: string) => cached(`bend:${key}`, () => normalize(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 14, r, 7)));

function koi(color: number, patch: number): THREE.Group {
  const g = buildParts((b) => {
    b.sphere(0, 0, 0, 0.2, { color });
    b.block(0, -0.14, -0.05, 0.24, 0.28, 0.56, { color, bevel: 0.1 });
    b.block(0, 0.05, 0.06, 0.2, 0.12, 0.2, { color: patch, bevel: 0.05 });
    b.block(0, 0.05, -0.22, 0.17, 0.1, 0.14, { color: patch, bevel: 0.04 });
    for (const s of [-1, 1]) b.leaf(s * 0.1, 0, 0.02, 0.26, { color, rot: [0, s * 1.9, 0] });
  }, { mode: 'all' });
  const tail = buildParts((b) => b.leaf(0, 0, 0, 0.38, { color: patch === color ? PALETTE.white : patch, rot: [0, Math.PI, Math.PI / 2] }), { mode: 'all' });
  tail.name = 'tail';
  tail.position.z = -0.3;
  g.add(tail);
  return g;
}

export const MODELS: Record<FurnitureKind, FurnitureModel> = {
  'table-one': {
    height: 2.4,
    build(b) {
      at(b, -1, 0, Math.PI / 2, () => stool(b));
      b.round(1, 0, 0, 0.62, 0.14, { color: BLACK, segments: 20 });
      b.round(1, 0.14, 0, 0.13, 2, { color: BLACK, segments: 10 });
      b.round(1, 2.1, 0, 0.96, 0.2, { color: PALETTE.woodDark, segments: 28 });
      b.round(1, 2.29, 0, 0.86, 0.02, { color: 0x7a5136, segments: 28 });
      vase(b, 1.42, 2.31, -0.32, 1);
    },
  },
  'table-two': {
    height: 2.4,
    build(b) {
      at(b, -2, 0, Math.PI / 2, () => stool(b));
      at(b, 2, 0, -Math.PI / 2, () => stool(b));
      for (const s of [-1, 1]) {
        b.block(0, 0, s * 0.5, 1.2, 0.14, 0.24, { color: BLACK });
        b.block(0, 0.1, s * 0.5, 0.2, 2.02, 0.2, { color: BLACK });
      }
      b.block(0, 2.08, 0, 2, 0.2, 1.8, { color: PALETTE.woodDark, bevel: 0.07 });
      for (let i = 0; i < 3; i++) b.block(0, 2.27, -0.56 + i * 0.56, 1.88, 0.04, 0.52, { color: shade(0x7a5136, (i % 2) * 0.02) });
      vase(b, 0, 2.31, -0.55, 0);
      b.round(0, 2.31, 0.5, 0.13, 0.16, { color: PALETTE.gold, finish: 'metal', segments: 12 });
      b.round(0, 2.47, 0.5, 0.05, 0.08, { color: PALETTE.lampLight, finish: 'lamp', segments: 8 });
    },
  },
  'booth-four': {
    height: 2.4,
    build(b) {
      for (const s of [-1, 1]) at(b, s * 2, 0, -s * Math.PI / 2, () => {
        b.block(0, 0, 0, 3.8, 0.45, 1.5, { color: BLACK, finish: 'matte' });
        b.block(0, 0.45, 0, 3.7, 0.56, 1.5, { color: shade(VELVET, -0.05), finish: 'matte' });
        for (const x of [-0.92, 0.92]) b.block(x, 0.98, 0.08, 1.8, 0.38, 1.55, { color: VELVET, finish: 'matte', bevel: 0.14 });
        b.block(0, 0.4, -0.78, 3.9, 2.5, 0.28, { color: BLACK, finish: 'matte' });
        for (let i = 0; i < 6; i++) b.block(-1.55 + i * 0.62, 1.36, -0.58, 0.58, 1.42, 0.28, { color: shade(VELVET, (i % 2) * 0.025), finish: 'matte', bevel: 0.12 });
        b.block(0, 2.88, -0.76, 3.96, 0.14, 0.38, { color: PALETTE.gold, finish: 'metal' });
      });
      b.block(0, 0, 0, 0.9, 0.14, 2.6, { color: BLACK });
      b.block(0, 0.14, 0, 0.3, 1.96, 1.6, { color: BLACK });
      b.block(0, 2.08, 0, 1.95, 0.2, 3.7, { color: PALETTE.woodDark, bevel: 0.07 });
      b.block(0, 2.27, 0, 1.75, 0.04, 3.5, { color: 0x7a5136 });
      vase(b, 0, 2.31, 0, 2);
      for (const z of [-0.45, 0.45]) b.round(0, 2.31, z, 0.12, 0.2, { color: z < 0 ? BLACK : PALETTE.cream, segments: 12 });
    },
  },
  'bamboo-pot': {
    height: 5,
    build(b) {
      b.block(0, 0, 0, 1.4, 1.1, 1.4, { color: EDGE });
      b.block(0, 0.9, 0, 1.54, 0.24, 1.54, { color: BLACK });
      b.block(0, 1.1, 0, 1.2, 0.08, 1.2, { color: 0x3a2a1e, finish: 'matte' });
      const rand = makeRandom(3), greens = [0x6fae3f, 0x86bd4c, 0x5a9434];
      for (let i = 0; i < 5; i++) {
        const x = Math.cos(i * 2.5) * 0.36, z = Math.sin(i * 2.5) * 0.36, n = 5 + (i % 3);
        for (let k = 0; k < n; k++) {
          b.round(x, 1.1 + k * 0.72, z, 0.11, 0.68, { color: greens[i % 3], segments: 8 });
          b.round(x, 1.76 + k * 0.72, z, 0.135, 0.06, { color: shade(greens[i % 3], 0.1), segments: 8 });
          if (k > 1) for (let l = 0; l < 3; l++) b.leaf(x, 1.7 + k * 0.72, z, 0.85 + rand() * 0.4, { color: pick([0x5c9e36, 0x7cba48, 0x4a852c], rand()), rot: [-0.25 + rand() * 0.6, rand() * 6.3, 0] });
        }
      }
    },
  },
  bonsai: {
    height: 4.6,
    build(b) {
      for (const x of [-0.6, 0.6]) for (const z of [-0.5, 0.5]) b.block(x, 0, z, 0.16, 1.7, 0.16, { color: BLACK });
      b.block(0, 0.6, 0, 1.3, 0.1, 1.1, { color: PALETTE.woodDark });
      b.block(0, 1.7, 0, 1.6, 0.18, 1.4, { color: PALETTE.woodDark });
      b.block(0, 1.88, 0, 1.2, 0.42, 0.9, { color: 0x3b5d78 });
      b.block(0, 2.24, 0, 1.32, 0.1, 1, { color: 0x4c7596 });
      b.block(0, 2.3, 0, 1.1, 0.08, 0.8, { color: 0x5b8a3a, finish: 'matte' });
      b.add(bend([[-0.25, 0, 0], [0.05, 0.35, 0.05], [-0.2, 0.75, 0], [0.2, 1.15, 0], [0.05, 1.5, 0]], 0.12, 'bonsai'), 0, 2.3, 0, { color: 0x6a4630 });
      b.add(bend([[-0.12, 0.65, 0], [-0.5, 0.85, 0.1], [-0.72, 0.95, 0.15]], 0.07, 'bonsai-l'), 0, 2.3, 0, { color: 0x6a4630 });
      b.add(bend([[0.15, 1.1, 0], [0.5, 1.2, -0.05], [0.75, 1.25, 0]], 0.06, 'bonsai-r'), 0, 2.3, 0, { color: 0x6a4630 });
      const pad = (x: number, y: number, z: number, r: number) => {
        for (let i = 0; i < 12; i++) b.leaf(x + Math.cos(i * 2.4) * r * 0.45, y + (i % 3) * 0.08, z + Math.sin(i * 2.4) * r * 0.45, r * 0.95, { color: PALETTE.cypress[i % 3], rot: [-0.12, i * 2.4, 0] });
        b.sphere(x, y, z, r * 0.55, { color: 0x3c7a44, faceted: true });
      };
      pad(-0.72, 3.3, 0.15, 0.5); pad(0.74, 3.6, 0, 0.46); pad(0.05, 3.95, 0, 0.66); pad(-0.1, 4.25, -0.1, 0.4);
    },
  },
  'stone-lantern': {
    height: 3.9, glow: { y: 2.4, r: 3 },
    build(b) {
      const stone = 0x8b8f8c, dark = 0x737875;
      b.round(0, 0, 0, 0.86, 0.3, { color: dark, segments: 6, flat: true });
      b.round(0, 0.3, 0, 0.6, 0.26, { color: stone, rTop: 0.42, segments: 6, flat: true });
      b.round(0, 0.56, 0, 0.32, 1.1, { color: stone, segments: 8, flat: true });
      b.round(0, 1.66, 0, 0.44, 0.24, { color: dark, rTop: 0.74, segments: 6, flat: true });
      b.block(0, 1.9, 0, 0.72, 0.74, 0.72, { color: PALETTE.lampLight, finish: 'lamp' });
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.block(x * 0.4, 1.9, z * 0.4, 0.2, 0.74, 0.2, { color: stone });
      b.round(0, 2.64, 0, 1.06, 0.2, { color: dark, segments: 6, flat: true });
      b.round(0, 2.84, 0, 0.98, 0.44, { color: stone, rTop: 0.24, segments: 6, flat: true });
      b.round(0, 3.28, 0, 0.18, 0.12, { color: dark });
      b.sphere(0, 3.52, 0, 0.2, { color: stone });
      for (let i = 0; i < 9; i++) b.sphere(Math.cos(i * 2.2) * 0.8, 0.02, Math.sin(i * 2.2) * 0.8, 0.16, { color: i % 2 ? 0x5b8a3a : 0x6d9a48, faceted: true });
      b.leaf(0.3, 2.95, 0.4, 0.4, { color: 0x6d9a48, rot: [0.5, 0.6, 0] });
    },
  },
  'paper-lamp': {
    height: 4.6, glow: { y: 3, r: 3.8 },
    build(b) {
      b.round(0, 0, 0, 0.6, 0.16, { color: BLACK, segments: 20 });
      b.round(0, 0.16, 0, 0.07, 1.4, { color: BLACK, segments: 8 });
      const rings = [0.42, 0.66, 0.8, 0.84, 0.76, 0.6, 0.4], paper = 0xf2dcae;
      for (let i = 0; i < rings.length - 1; i++) {
        b.round(0, 1.45 + i * 0.44, 0, rings[i], 0.42, { color: paper, rTop: rings[i + 1], segments: 18, finish: 'lamp' });
        b.round(0, 1.42 + i * 0.44, 0, rings[i] + 0.025, 0.05, { color: 0xb98d55, segments: 18 });
      }
      b.round(0, 4.08, 0, 0.42, 0.08, { color: BLACK, segments: 16 });
    },
  },
  'tea-shelf': {
    height: 5.4,
    build(b) {
      b.block(0, 0, -0.45, 3.7, 5.3, 0.14, { color: BLACK, finish: 'matte' });
      for (const x of [-1.8, 0, 1.8]) b.block(x, 0, 0, 0.18, 5.3, 1, { color: PALETTE.woodDark });
      for (let i = 0; i < 5; i++) b.block(0, 0.12 + i * 1.28, 0, 3.8, 0.16, 1.1, { color: PALETTE.wood });
      const tins = [PALETTE.matcha, PALETTE.matchaDeep, PALETTE.cream, 0x9a5c30, 0xb23a32, PALETTE.gold, 0x2f4d6b];
      for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
        const x = -1.5 + i * 0.52 + (i > 2 ? 0.42 : 0), y = 0.28 + row * 1.28, k = (row * 5 + i * 3) % 7;
        if ((row * 6 + i) % 7 === 5) { b.round(x, y, 0.1, 0.16, 0.3, { color: PALETTE.white, rTop: 0.22, segments: 12 }); continue; }
        const h = 0.62 + (k % 3) * 0.12;
        b.round(x, y, 0.1, 0.22, h, { color: tins[k], segments: 14 });
        b.round(x, y + h * 0.25, 0.1, 0.228, h * 0.4, { color: k === 2 ? PALETTE.black : PALETTE.cream, segments: 14, finish: 'matte' });
        b.round(x, y + h, 0.1, 0.235, 0.09, { color: PALETTE.gold, finish: 'metal', segments: 14 });
      }
      b.brick(0, 5.3, 0, 4, 1, { h: 0.2, color: BLACK });
    },
  },
  'zen-garden': {
    height: 1.4,
    build(b) {
      b.block(0, 0, 0, 3.8, 0.3, 3.8, { color: 0xe5dcc2, finish: 'matte' });
      for (const s of [-1, 1]) {
        b.block(s * 1.82, 0, 0, 0.26, 0.52, 3.9, { color: PALETTE.woodDark });
        b.block(0, 0, s * 1.82, 3.9, 0.52, 0.26, { color: PALETTE.woodDark });
      }
      const ring = (x: number, z: number, r: number) => b.add(cached(`rake:${r}`, () => normalize(new THREE.TorusGeometry(r, 0.045, 5, 32).rotateX(Math.PI / 2))), x, 0.3, z, { color: 0xc9bd9c, finish: 'matte' });
      for (const r of [0.75, 0.95, 1.15]) ring(-0.5, -0.4, r);
      for (const r of [0.5, 0.68]) ring(1, 0.95, r);
      for (let i = 0; i < 4; i++) b.block(-0.6, 0.29, 1 + i * 0.18, 1.8, 0.05, 0.06, { color: 0xc9bd9c, finish: 'matte' });
      b.add(cached('rock-a', () => normalize(new THREE.IcosahedronGeometry(0.52, 0).scale(1, 1.35, 0.85))), -0.6, 0.75, -0.5, { color: 0x6d7478, rot: [0.2, 0.5, 0.1] });
      b.add(cached('rock-b', () => normalize(new THREE.IcosahedronGeometry(0.34, 0).scale(1.2, 0.8, 1))), -0.05, 0.46, -0.1, { color: 0x858c8e, rot: [0, 1.1, 0.2] });
      b.add(cached('rock-b', () => normalize(new THREE.IcosahedronGeometry(0.34, 0))), 1, 0.48, 0.95, { color: 0x5f666a, rot: [0.3, 0, 0] });
      for (let i = 0; i < 8; i++) b.sphere(-0.6 + Math.cos(i * 0.8) * 0.58, 0.34, -0.5 + Math.sin(i * 0.8) * 0.5, 0.16, { color: i % 2 ? 0x5b8a3a : 0x74a64c, faceted: true });
      b.block(1.1, 0.42, -1, 0.1, 0.1, 1.5, { color: PALETTE.wood, rot: [0.12, 0.5, 0] });
      for (let i = 0; i < 5; i++) b.block(0.55 + i * 0.13, 0.3, -0.45 + i * 0.07, 0.05, 0.22, 0.05, { color: PALETTE.wood });
      for (let i = 0; i < 5; i++) b.leaf(1.25 - i * 0.2, 0.32, -0.2 + ((i * 7) % 5) * 0.2, 0.26, { color: 0xc4472a, rot: [0, i * 1.7, 0] });
    },
  },
  'koi-tank': {
    height: 3.8, glow: { y: 2.4, r: 3 },
    build(b) {
      b.block(0, 0, 0, 3.7, 1.35, 1.5, { color: BLACK, finish: 'matte' });
      for (const x of [-0.92, 0.92]) { b.block(x, 0.2, 0.76, 1.7, 0.96, 0.08, { color: EDGE }); b.block(x, 0.62, 0.84, 0.5, 0.08, 0.08, { color: PALETTE.gold, finish: 'metal' }); }
      b.block(0, 1.35, 0, 3.6, 0.2, 1.4, { color: 0xc9b98e });
      for (let i = 0; i < 12; i++) b.sphere(-1.6 + i * 0.29, 1.56, ((i * 5) % 7) * 0.15 - 0.45, 0.12, { color: [0x8d9698, 0xd9d2c0, 0x5d676c][i % 3] });
      for (let i = 0; i < 9; i++) b.leaf(-1.35 + (i % 3) * 0.12, 1.5 + i * 0.05, -0.35, 0.95, { color: 0x4f9a3e, rot: [-1.25 - (i % 3) * 0.1, i * 0.9, 0] });
      b.add(cached('rock-b', () => normalize(new THREE.IcosahedronGeometry(0.34, 0))), 1.2, 1.72, -0.25, { color: 0x5f666a });
      b.block(0, 1.55, 0, 3.5, 1.62, 1.3, { color: 0x7cc9dc, finish: 'glass' });
      for (const x of [-1.8, 1.8]) for (const z of [-0.68, 0.68]) b.block(x, 1.35, z, 0.12, 2.1, 0.12, { color: BLACK });
      b.block(0, 3.42, 0, 3.75, 0.24, 1.5, { color: BLACK });
      b.block(0, 3.34, 0, 3.2, 0.1, 0.5, { color: 0xc8f4ff, finish: 'neon' });
      b.block(0, 3.66, -0.5, 3.7, 0.08, 0.4, { color: PALETTE.matcha });
    },
    extras(root, phase) {
      const fish = [koi(0xf2f0e8, 0xe2582a), koi(0xe2682a, 0xf2f0e8), koi(0xf2c23a, 0xf2c23a)];
      root.add(...fish);
      return (time) => fish.forEach((f, i) => {
        const t = time * (0.55 + i * 0.13) + i * 2.1 + phase, wide = 1.15 - i * 0.12;
        f.position.set(Math.cos(t) * wide, 2.05 + i * 0.32 + Math.sin(t * 1.7) * 0.1, Math.sin(t) * 0.32);
        f.rotation.y = Math.atan2(-Math.sin(t) * wide, Math.cos(t) * 0.32) + Math.sin(time * 7 + i) * 0.12;
        f.getObjectByName('tail')!.rotation.y = Math.sin(time * 9 + i * 2) * 0.55;
      });
    },
  },
  'record-player': {
    height: 2.6,
    build(b) {
      for (const x of [-0.7, 0.7]) for (const z of [-0.6, 0.6]) b.block(x, 0, z, 0.14, 0.5, 0.14, { color: PALETTE.gold, finish: 'metal' });
      b.block(0, 0.5, 0, 1.76, 1.3, 1.6, { color: PALETTE.wood });
      b.block(0, 0.62, 0.72, 1.5, 1.06, 0.2, { color: 0x1a1412, finish: 'matte' });
      const covers = [0xb23a32, PALETTE.matcha, 0x2f4d6b, PALETTE.gold, PALETTE.cream, 0x7a4a9c, 0x3aa0a0, 0xd9713a];
      for (let i = 0; i < 8; i++) b.block(-0.63 + i * 0.18, 0.66, 0.74, 0.12, 0.9 - (i % 3) * 0.05, 0.24, { color: covers[i], rot: [0, 0, i === 7 ? 0.14 : 0] });
      b.block(0, 1.8, 0, 1.84, 0.24, 1.68, { color: BLACK });
      b.round(-0.14, 2.04, 0, 0.74, 0.05, { color: PALETTE.steel, finish: 'metal', segments: 28 });
      b.round(0.72, 2.04, -0.58, 0.12, 0.2, { color: PALETTE.gold, finish: 'metal', segments: 10 });
      b.block(0.5, 2.24, -0.2, 0.07, 0.07, 0.85, { color: PALETTE.steel, finish: 'metal', rot: [0, 0.55, 0] });
      b.round(0.7, 2.04, 0.6, 0.1, 0.08, { color: PALETTE.matcha, segments: 10 });
    },
    extras(root) {
      const disc = buildParts((b) => {
        b.round(0, 0, 0, 0.7, 0.05, { color: 0x111212, segments: 32 });
        b.round(0, 0.05, 0, 0.26, 0.015, { color: PALETTE.matcha, segments: 20 });
        b.block(0.12, 0.06, 0, 0.14, 0.012, 0.09, { color: PALETTE.cream });
        for (const a of [0.4, 3.5]) b.block(Math.cos(a) * 0.48, 0.047, Math.sin(a) * 0.48, 0.34, 0.01, 0.035, { color: 0x6f7678, rot: [0, -a, 0] });
      }, { mode: 'all' });
      disc.position.set(-0.14, 2.1, 0);
      const note = buildParts((b) => {
        b.sphere(0, 0, 0, 0.13, { color: PALETTE.matchaPale });
        b.block(0.11, 0, 0, 0.05, 0.5, 0.05, { color: PALETTE.matchaPale });
        b.block(0.21, 0.4, 0, 0.24, 0.1, 0.05, { color: PALETTE.matchaPale, rot: [0, 0, -0.4] });
      }, { mode: 'all' });
      root.add(disc, note);
      return (time) => {
        disc.rotation.y = -time * 3.4;
        const t = (time * 0.38) % 1;
        note.position.set(Math.sin(t * 9) * 0.35, 2.5 + t * 2.2, 0);
        note.scale.setScalar(Math.sin(t * Math.PI) * 1.2 + 0.001);
        note.rotation.set(0, Math.PI / 4, Math.sin(t * 12) * 0.3);
      };
    },
  },
  'cat-tree': {
    height: 5.2,
    build(b) {
      const plush = 0xcbb894, rope = 0xb98d55;
      b.block(0, 0, 0, 1.8, 0.3, 1.8, { color: plush, finish: 'matte', bevel: 0.1 });
      const post = (x: number, z: number, y: number, h: number) => { for (let i = 0; i < Math.round(h / 0.22); i++) b.round(x, y + i * 0.22, z, 0.2, 0.2, { color: shade(rope, (i % 2) * 0.04), segments: 10, finish: 'matte' }); };
      post(-0.5, -0.45, 0.3, 3.3); post(0.5, 0.4, 0.3, 1.76);
      b.block(0.42, 2.04, 0.3, 1.1, 0.24, 1.1, { color: plush, finish: 'matte', bevel: 0.1 });
      b.block(-0.35, 0.3, 0.45, 0.95, 1, 0.8, { color: EDGE, finish: 'matte' });
      b.round(-0.35, 0.82, 0.86, 0.3, 0.02, { color: 0x0c0d0d, rot: [Math.PI / 2, 0, 0], segments: 18 });
      b.round(-0.1, 3.6, -0.15, 0.84, 0.24, { color: plush, segments: 22, finish: 'matte' });
      b.add(cached('cat-bed', () => normalize(new THREE.TorusGeometry(0.72, 0.17, 8, 26).rotateX(Math.PI / 2))), -0.1, 3.88, -0.15, { color: PALETTE.matcha, finish: 'matte' });
      b.block(0.86, 1.5, 0.3, 0.03, 0.55, 0.03, { color: PALETTE.cream });
    },
    extras(root, phase) {
      const fur = 0x33302f, cat = new THREE.Group(), ball = buildParts((b) => b.sphere(0, -0.12, 0, 0.14, { color: 0xd8344a }), { mode: 'all' });
      const body = buildParts((b) => {
        b.add(cached('cat-loaf', () => normalize(new THREE.SphereGeometry(0.5, 14, 10).scale(1.15, 0.62, 0.85))), 0, 0.22, 0, { color: fur });
        b.add(cached('cat-chest', () => normalize(new THREE.SphereGeometry(0.2, 10, 8))), 0.4, 0.16, 0.22, { color: PALETTE.white });
      }, { mode: 'all' });
      const head = buildParts((b) => {
        b.sphere(0, 0, 0, 0.32, { color: fur });
        for (const s of [-1, 1]) {
          b.round(s * 0.19, 0.2, 0, 0.12, 0.22, { color: fur, rTop: 0, segments: 4, rot: [0, 0, -s * 0.25] });
          b.block(s * 0.13, 0.02, 0.3, 0.12, 0.025, 0.03, { color: PALETTE.matchaPale });
        }
        b.sphere(0, -0.09, 0.26, 0.11, { color: PALETTE.white });
        b.sphere(0, -0.04, 0.36, 0.035, { color: 0xe58fa5 });
      }, { mode: 'all' });
      const tail = buildParts((b) => b.add(bend([[0, 0, 0], [-0.3, 0, 0.12], [-0.45, 0.02, 0.45], [-0.2, 0.02, 0.7]], 0.09, 'cat-tail'), 0, 0, 0, { color: fur }), { mode: 'all' });
      head.position.set(0.46, 0.4, 0.26);
      head.rotation.set(0.25, 0.7, 0.2);
      tail.position.set(-0.45, 0.12, 0.1);
      cat.add(body, head, tail);
      cat.position.set(-0.1, 3.86, -0.15);
      cat.rotation.y = 0.2;
      ball.position.set(0.86, 1.5, 0.3);
      root.add(cat, ball);
      return (time) => {
        const breath = Math.sin(time * 1.5 + phase), wake = Math.max(0, Math.sin(time * 0.21 + phase) - 0.86) * 7;
        body.scale.set(1, 1 + breath * 0.05, 1);
        head.position.y = 0.4 + breath * 0.015 + wake * 0.2;
        head.rotation.z = 0.2 - wake * 0.2;
        tail.rotation.y = Math.max(0, Math.sin(time * 0.9 + phase)) * 0.35;
        ball.rotation.z = Math.sin(time * 1.1) * 0.1;
      };
    },
  },
};
