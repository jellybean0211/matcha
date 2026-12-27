import * as THREE from 'three';
import { PALETTE, roundGeometry, shade } from '../../bricks';
import { CityBatch, PAINT } from './cityBatch';

export type VehicleKind = 'hatch' | 'taxi' | 'pickup' | 'camper' | 'van' | 'bus' | 'train';
export interface VehicleModel { length: number; width: number; wheels: [number, number][]; wheelRadius: number; paints: number[]; build(b: CityBatch): void }

const DARK = 0x23272b, GLASS = 0x26343e, CREAM = PALETTE.cream;
const HEAD = 0xfff0c8, TAIL = 0xff3020;
const lamps = (b: CityBatch, front: number, y: number, z: number): void => {
  for (const s of [-1, 1]) {
    b.block(front, y, s * z, 0.16, 0.42, 0.55, { color: HEAD, finish: 'lamp' });
    b.block(-front, y, s * z, 0.16, 0.42, 0.5, { color: TAIL, finish: 'lamp' });
  }
};
const bumpers = (b: CityBatch, front: number, w: number): void => {
  for (const s of [-1, 1]) { b.block(s * front, 0.5, 0, 0.5, 0.45, w, { color: DARK }); b.block(s * (front + 0.2), 0.62, 0, 0.1, 0.34, 1, { color: PALETTE.white }); }
};
const arches = (b: CityBatch, xs: number[], z: number, r: number): void => {
  for (const x of xs) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = (i / 4) * Math.PI; b.block(x + Math.cos(a) * (r + 0.18), 0.72 + Math.sin(a) * (r + 0.18) - 0.12, s * z, 0.6, 0.24, 0.2, { color: DARK, rot: [0, 0, a + Math.PI / 2] }); }
};
const mirrors = (b: CityBatch, x: number, y: number, z: number): void => { for (const s of [-1, 1]) b.block(x, y, s * z, 0.24, 0.4, 0.4, { color: DARK }); };

/** Models face +x with the road at y = 0. `PAINT` parts take the colour of each car. */
export const VEHICLES: Record<VehicleKind, VehicleModel> = {
  hatch: {
    length: 7.4, width: 3.3, wheels: [[2.2, 1.4], [-2.2, 1.4]], wheelRadius: 0.72, paints: [0xc8322b, 0x2b62a8, 0xe8a628, 0xf2efe6, 0x2f7d4a, 0x3aa0a0],
    build(b) {
      b.block(0, 0.6, 0, 7, 1.15, 3.2, { color: PAINT, bevel: 0.16 }); b.slope(2.6, 1.75, 0, 3, 0.4, 1.7, { color: PAINT, rot: [0, Math.PI / 2, 0] });
      b.block(-0.7, 1.75, 0, 4, 1.05, 2.9, { color: GLASS, bevel: 0.1 }); b.block(-0.9, 2.8, 0, 3.5, 0.3, 2.9, { color: PAINT, bevel: 0.1 }); b.studs(-0.9, 3.1, 0, 3, 2, { color: PAINT });
      for (const x of [1.1, -0.6, -2.6]) for (const s of [-1, 1]) b.block(x, 1.75, s * 1.42, 0.22, 1.1, 0.14, { color: PAINT });
      b.block(3.52, 0.9, 0, 0.1, 0.4, 1.3, { color: DARK }); lamps(b, 3.5, 1.1, 1.15); bumpers(b, 3.55, 3.2); arches(b, [2.2, -2.2], 1.6, 0.72); mirrors(b, 1.2, 1.9, 1.7);
      for (const s of [-1, 1]) b.block(-0.2, 1.35, s * 1.62, 0.5, 0.1, 0.06, { color: DARK });
    },
  },
  taxi: {
    length: 8.4, width: 3.3, wheels: [[2.6, 1.4], [-2.6, 1.4]], wheelRadius: 0.74, paints: [0xf2b824, 0x1f2a3c, 0xf2efe6],
    build(b) {
      b.block(0, 0.6, 0, 8, 1.1, 3.2, { color: PAINT, bevel: 0.16 }); b.block(2.8, 1.7, 0, 2.2, 0.2, 2.9, { color: PAINT }); b.block(-3.1, 1.7, 0, 1.6, 0.2, 2.9, { color: PAINT }); b.studs(2.9, 1.9, 0, 1, 2, { color: PAINT });
      b.block(-0.3, 1.7, 0, 3.9, 1.1, 2.85, { color: GLASS, bevel: 0.12 }); b.block(-0.3, 2.8, 0, 3.3, 0.28, 2.85, { color: PAINT, bevel: 0.1 });
      for (const x of [1.5, -0.3, -2.1]) for (const s of [-1, 1]) b.block(x, 1.7, s * 1.4, 0.2, 1.15, 0.14, { color: PAINT });
      b.block(-0.2, 3.08, 0, 0.8, 0.55, 1.6, { color: 0xffe9b0, finish: 'lamp' });
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) b.block(-3.2 + i * 0.8, 1.2, s * 1.61, 0.4, 0.22, 0.05, { color: i % 2 ? DARK : CREAM });
      lamps(b, 4, 1.05, 1.15); bumpers(b, 4.05, 3.2); arches(b, [2.6, -2.6], 1.6, 0.74); mirrors(b, 1.7, 1.85, 1.68);
    },
  },
  pickup: {
    length: 8.8, width: 3.4, wheels: [[2.8, 1.45], [-2.7, 1.45]], wheelRadius: 0.82, paints: [0x3f7a74, 0xb5523a, 0x4d6a85],
    build(b) {
      b.block(0, 0.75, 0, 8.4, 0.9, 3.2, { color: PAINT, bevel: 0.12 }); b.block(2.9, 1.65, 0, 2.5, 0.55, 3, { color: PAINT, bevel: 0.14 }); b.block(0.5, 1.65, 0, 2.5, 1.5, 2.9, { color: GLASS, bevel: 0.12 }); b.block(0.4, 3.1, 0, 2.4, 0.3, 3, { color: PAINT, bevel: 0.1 }); b.studs(0.4, 3.4, 0, 2, 2, { color: PAINT });
      b.block(-0.7, 1.65, 0, 0.25, 1.5, 3, { color: PAINT });
      for (const s of [-1, 1]) { b.block(-2.5, 1.65, s * 1.5, 3.4, 0.8, 0.22, { color: PAINT }); b.block(1.75, 1.65, s * 1.42, 0.2, 1.5, 0.14, { color: PAINT }); } b.block(-4.1, 1.65, 0, 0.22, 0.8, 3.1, { color: PAINT });
      for (const [x, z, c] of [[-1.8, -0.6, 0x4f9a3e], [-2.9, 0.4, 0xb58a52], [-3.2, -0.8, 0xc78a2c]]) b.block(x, 1.65, z, 1.1, 1.1, 1, { color: c }); b.sphere(-1.8, 3, -0.6, 0.7, { color: 0x4f9a3e, faceted: true });
      b.block(4.22, 1.05, 0, 0.1, 0.6, 1.5, { color: PALETTE.steel }); lamps(b, 4.2, 1.35, 1.2); bumpers(b, 4.25, 3.3); arches(b, [2.8, -2.7], 1.62, 0.82); mirrors(b, 1.9, 2.1, 1.75);
    },
  },
  camper: {
    length: 9, width: 3.5, wheels: [[2.8, 1.5], [-2.7, 1.5]], wheelRadius: 0.76, paints: [0x6fae9f, 0xe07b4a, 0x7fb04f],
    build(b) {
      b.block(0, 0.6, 0, 8.6, 1.5, 3.4, { color: PAINT, bevel: 0.2 }); b.block(0, 2.1, 0, 8.5, 0.24, 3.46, { color: CREAM }); b.block(-0.1, 2.34, 0, 8.1, 1.2, 3.2, { color: GLASS, bevel: 0.14 });
      for (const x of [3.7, 1.7, -0.2, -2.1, -4]) for (const s of [-1, 1]) b.block(x, 2.34, s * 1.56, 0.3, 1.25, 0.16, { color: CREAM }); b.block(-0.1, 3.5, 0, 8.3, 0.5, 3.3, { color: CREAM, bevel: 0.18 }); b.block(-0.6, 4, 0, 4.6, 0.35, 2.3, { color: PAINT });
      b.block(1.4, 4, -0.2, 5, 0.22, 1, { color: 0xf2c230, bevel: 0.1 }); b.block(1.4, 4.22, -0.2, 4.6, 0.05, 0.2, { color: 0xc8322b }); b.studs(-2.4, 4.35, 0, 1, 2, { color: PAINT });
      for (const s of [-1, 1]) b.block(-1.2, 3.1, s * 1.62, 1.4, 0.5, 0.06, { color: [0xd8432f, 0xf2c230][s > 0 ? 1 : 0] });
      b.round(4.3, 1.35, 0, 0.5, 0.1, { color: CREAM, rot: [0, 0, -Math.PI / 2], segments: 14 }); lamps(b, 4.3, 1.05, 1.2); bumpers(b, 4.35, 3.4); arches(b, [2.8, -2.7], 1.7, 0.76); mirrors(b, 3.6, 2.5, 1.85);
    },
  },
  van: {
    length: 9.4, width: 3.5, wheels: [[3, 1.5], [-2.9, 1.5]], wheelRadius: 0.8, paints: [0xf2efe6, 0x34566f, 0xd9a93a],
    build(b) {
      b.block(0.2, 0.65, 0, 8.8, 1.2, 3.4, { color: PAINT, bevel: 0.14 }); b.block(-1.3, 1.85, 0, 5.9, 3.1, 3.4, { color: PAINT, bevel: 0.14 }); b.block(2.5, 1.85, 0, 1.9, 1.6, 3.1, { color: GLASS, bevel: 0.12 }); b.block(2.3, 3.4, 0, 1.7, 0.3, 3.2, { color: PAINT }); b.slope(3.8, 1.85, 0, 3.2, 0.5, 1.4, { color: PAINT, rot: [0, Math.PI / 2, 0] });
      for (const s of [-1, 1]) { b.block(-1.3, 2.6, s * 1.72, 4.6, 1.3, 0.06, { color: 0x4d7a35 }); b.round(-1.3, 3.25, s * 1.74, 0.45, 0.07, { color: CREAM, rot: [s * Math.PI / 2, 0, 0], segments: 12 }); }
      b.block(-4.28, 1.2, 0, 0.08, 3.4, 0.12, { color: DARK }); b.studs(-1.3, 4.95, 0, 5, 3, { color: PAINT }); lamps(b, 4.55, 1.2, 1.25); bumpers(b, 4.55, 3.4); arches(b, [3, -2.9], 1.7, 0.8); mirrors(b, 3.1, 2.3, 1.85);
    },
  },
  bus: {
    length: 18, width: 3.7, wheels: [[5.8, 1.6], [-5.2, 1.6]], wheelRadius: 0.95, paints: [0xb8312a, 0x2f6f5a],
    build(b) {
      b.block(0, 0.7, 0, 17.6, 2.1, 3.6, { color: PAINT, bevel: 0.16 }); b.block(0, 2.8, 0, 17.2, 1.7, 3.4, { color: GLASS, bevel: 0.1 }); b.block(0, 4.5, 0, 17.6, 0.7, 3.6, { color: PAINT, bevel: 0.14 }); b.block(0, 5.2, 0, 16.4, 0.3, 3, { color: CREAM }); b.studs(0, 5.5, 0, 16, 2, { color: CREAM, density: 0.6, rand: () => 0.4 });
      b.block(0, 2.55, 0, 17.66, 0.25, 3.66, { color: CREAM });
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { b.block(-8 + i * 2, 2.8, s * 1.68, 0.3, 1.75, 0.14, { color: PAINT }); if (i < 8) b.block(-7 + i * 2, 3, s * 1.71, 1.5, 1.3, 0.04, { color: 0xffe2b0, finish: 'window' }); }
      b.block(8.68, 4.55, 0, 0.14, 0.55, 2.4, { color: 0xffc040, finish: 'lamp' }); for (const x of [6.9, 0.8]) b.block(x, 0.9, 1.83, 1.6, 3.4, 0.06, { color: 0x3b4852 }); b.block(-3, 1.1, -1.83, 7, 1.1, 0.06, { color: 0xe0a030 });
      lamps(b, 8.8, 1.2, 1.35); bumpers(b, 8.85, 3.6); arches(b, [5.8, -5.2], 1.8, 0.95); mirrors(b, 8.4, 3.6, 2.05);
    },
  },
  train: {
    length: 54, width: 3.8, wheels: [], wheelRadius: 0.5, paints: [0xe07b2c],
    build(b) {
      for (let c = -1; c <= 1; c++) b.at(c * 18, 0, 0, 0, () => {
        b.block(0, 0.5, 0, 17, 0.5, 3, { color: DARK }); b.block(0, 1, 0, 17.4, 1.7, 3.7, { color: PAINT, bevel: 0.14 }); b.block(0, 2.7, 0, 17.4, 1.8, 3.6, { color: CREAM, bevel: 0.1 }); b.block(0, 4.5, 0, 17.2, 0.6, 3.4, { color: 0x4a4f57, bevel: 0.2 });
        for (let i = 0; i < 7; i++) for (const s of [-1, 1]) b.block(-6.9 + i * 2.3, 2.95, s * 1.82, 1.7, 1.2, 0.05, { color: 0xffe2b0, finish: 'window' });
        for (const x of [-6, -4.4, 4.4, 6]) for (const s of [-1, 1]) b.round(x, 0.5, s * 1.35, 0.5, 0.2, { color: shade(DARK, 0.05), rot: [Math.PI / 2, 0, 0] });
        b.block(8.9, 1, 0, 0.6, 2.6, 2, { color: DARK });
      });
      lamps(b, 26.8, 1.6, 1.2);
    },
  },
};
/** One geometry for every wheel in the city. Its axis is z; scale it by the wheel radius. */
export function wheelGeometry(): THREE.BufferGeometry {
  const b = new CityBatch(), tyre = roundGeometry(1, 1, 0.75, 16);
  b.add(tyre, 0, 0, -0.37, { color: 0x1b1d1f, rot: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    b.add(tyre, 0, 0, s * 0.36, { color: 0x1b1d1f, rot: [(s * Math.PI) / 2, 0, 0] }, [1, 0.02, 1]);
    b.add(roundGeometry(0.56, 0.56, 0.06, 12), 0, 0, s * 0.38, { color: 0xc3c8cb, rot: [(s * Math.PI) / 2, 0, 0] });
    for (const a of [0, Math.PI / 2]) b.block(0, 0, s * 0.45, 0.9, 0.12, 0.05, { color: 0x6b7278, rot: [0, 0, a] });
  }
  return b.bake();
}
