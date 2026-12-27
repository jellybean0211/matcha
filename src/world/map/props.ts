/** Small parts shared by the city model. All sit with their base at y = 0 and face +z. */
import { brickSign, PALETTE, shade, signWidth } from '../../bricks';
import { makeRandom, pick } from '../../rng';
import * as THREE from 'three';
import type { MapBatch } from './mapBatch';

export const STOREY = 1.45;
const CREAM = PALETTE.cream;
export interface HouseOptions {
  w: number; d: number; storeys: number; color: number; seed: number;
  roof?: 'flat' | 'gable' | 'mansard' | 'pagoda' | 'saw'; roofColor?: number;
  /** Stripe colours of the shop awning. null leaves a plain door. */
  awning?: [number, number] | null;
  frame?: number; columns?: number;
}
/** Townhouse with a shop, window rows, ledges, cornice and roof clutter. */
export function house(b: MapBatch, x: number, z: number, o: HouseOptions): number {
  const { w, d, storeys, color } = o, rand = makeRandom(o.seed), h = storeys * STOREY + 0.3, frame = o.frame ?? CREAM;
  const columns = o.columns ?? Math.max(2, Math.round(w / 1.05)), trim = shade(color, 0.12);
  b.at(x, 0, z, 0, () => {
    b.pattern('brick', 0, 0, 0, w, h, d, color);
    b.block(0, 0, 0, w + 0.14, 0.26, d + 0.14, { color: shade(color, -0.12) });
    for (let s = 0; s < storeys; s++) {
      const y = 0.32 + s * STOREY;
      if (s > 0) {
        b.block(0, y - 0.2, 0, w + 0.12, 0.12, d + 0.12, { color: trim });
        for (let i = 0; i < columns; i++) pane(b, -w / 2 + ((i + 0.5) * w) / columns, y + 0.16, d / 2, Math.min(0.62, (w / columns) * 0.6), 0.86, frame, 0);
      }
      for (const side of [-0.28, 0.28]) pane(b, w / 2, y + 0.16, side * d, 0.56, 0.86, frame, Math.PI / 2);
    }
    const door = rand() < 0.5 ? -1 : 1;
    b.block(door * w * 0.32, 0.05, d / 2, 0.62, 1.1, 0.14, { color: shade(pick([0x2f5a41, 0x7a2f2a, 0x2b4a66, 0x3a2a20], rand()), 0) });
    pane(b, -door * w * 0.14, 0.3, d / 2, w * 0.5, 0.74, frame, 0);
    if (o.awning) stripes(b, -door * w * 0.1, 1.34, d / 2, w * 0.66, o.awning);
    roof(b, h, o, rand, trim);
  });
  return h;
}
function roof(b: MapBatch, h: number, o: HouseOptions, rand: () => number, trim: number): void {
  const { w, d } = o, color = o.roofColor ?? 0x4a4f55;
  switch (o.roof ?? 'flat') {
    case 'flat':
      b.block(0, h, 0, w + 0.32, 0.2, d + 0.32, { color: trim });
      b.block(0, h + 0.2, 0, w + 0.12, 0.16, d + 0.12, { color: shade(o.color, -0.06) });
      b.studs(0, h + 0.36, 0, Math.floor(w), Math.floor(d), { color: shade(o.color, -0.06), density: 0.62, rand });
      if (rand() < 0.6) b.block(-w * 0.22, h + 0.36, -d * 0.2, 0.9, 0.7, 0.8, { color: PALETTE.steel });
      if (rand() < 0.5) { b.block(w * 0.2, h + 0.36, d * 0.08, 1.1, 0.22, 0.9, { color: PALETTE.white }); b.block(w * 0.2, h + 0.56, d * 0.08, 0.9, 0.08, 0.7, { color: PALETTE.warmLight, finish: 'window' }); }
      if (rand() < 0.45) b.block(w * 0.34, h + 0.3, -d * 0.36, 0.5, 1.2, 0.5, { color: 0x8a4a38 });
      b.snow(0, h + 0.38, 0, w - 0.2, d - 0.2);
      break;
    case 'gable':
      for (const s of [0, Math.PI]) b.at(0, h, 0, s, () => { b.slope(0, 0, d / 4 + 0.05, w + 0.3, d * 0.42, d / 2 + 0.2, { color }); });
      b.block(0, h + d * 0.38, 0, w + 0.34, 0.2, 0.34, { color: shade(color, 0.07) });
      b.block(w * 0.3, h + 0.5, -d * 0.2, 0.46, d * 0.42 + 0.2, 0.46, { color: 0x8a4a38 });
      b.transform(new THREE.Matrix4().makeRotationX(0.7).setPosition(0, h + d * 0.21, d * 0.24), () => { b.snow(0, 0, 0, w + 0.2, d * 0.5); });
      break;
    case 'mansard':
      b.block(0, h, 0, w + 0.24, 0.16, d + 0.24, { color: trim });
      b.slope(0, h + 0.16, d * 0.3, w, 1.1, d * 0.4, { color });
      b.block(0, h + 0.16, -d * 0.2, w, 1.1, d * 0.6, { color });
      for (const s of [-0.25, 0.25]) { b.block(s * w, h + 0.3, d * 0.33, 0.62, 0.72, 0.5, { color: CREAM }); b.block(s * w, h + 0.42, d * 0.33 + 0.26, 0.4, 0.46, 0.06, { color: PALETTE.warmLight, finish: 'window' }); }
      b.studs(0, h + 1.26, -d * 0.2, Math.floor(w), Math.floor(d * 0.6), { color });
      b.snow(0, h + 1.28, -d * 0.2, w - 0.1, d * 0.58);
      break;
    case 'pagoda':
      for (const [y, grow] of [[h, 0.9], [h + 0.95, 0.15]] as const) {
        b.block(0, y, 0, w + grow, 0.18, d + grow, { color });
        for (const s of [0, Math.PI]) b.at(0, y + 0.18, 0, s, () => { b.slope(0, 0, (d + grow) / 4, w + grow * 0.7, 0.5, (d + grow) / 2, { color: shade(color, 0.03) }); });
        for (const s of [-1, 1]) b.block(s * (w + grow) * 0.5, y + 0.1, (d + grow) * 0.5, 0.26, 0.32, 0.26, { color: PALETTE.gold });
      }
      b.block(0, h + 0.5, 0, w * 0.7, 0.5, d * 0.7, { color: shade(o.color, 0.05) });
      b.snow(0, h + 1.5, 0, w * 0.8, d * 0.5);
      break;
    case 'saw': {
      const n = Math.max(2, Math.round(w / 1.9));
      for (let i = 0; i < n; i++) b.at(-w / 2 + ((i + 0.5) * w) / n, h, 0, Math.PI / 2, () => {
        b.slope(0, 0, 0, d, 0.95, w / n, { color });
        b.block(0, 0.2, -w / n / 2 - 0.02, d * 0.8, 0.5, 0.06, { color: 0xbfe0e6, finish: 'window' });
      });
    }
  }
}
export function pane(b: MapBatch, x: number, y: number, z: number, w: number, h: number, frame: number, turn: number): void {
  b.at(x, y, z, turn, () => {
    b.block(0, -0.06, 0, w + 0.16, h + 0.14, 0.1, { color: frame });
    b.block(0, 0, 0.03, w, h, 0.08, { color: PALETTE.warmLight, finish: 'window' });
    b.block(0, 0, 0.07, 0.05, h, 0.05, { color: frame });
    b.block(0, -0.12, 0.08, w + 0.24, 0.08, 0.2, { color: frame });
  });
}
export function stripes(b: MapBatch, x: number, y: number, z: number, w: number, colors: readonly [number, number], out = 0.85): void {
  const n = Math.max(4, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) {
    b.block(x - w / 2 + ((i + 0.5) * w) / n, y - 0.22, z + out / 2, w / n, 0.07, out + 0.1, { color: colors[i % 2], rot: [0.4, 0, 0] });
    b.block(x - w / 2 + ((i + 0.5) * w) / n, y - 0.52, z + out, w / n, 0.18, 0.06, { color: colors[i % 2] });
  }
}
/** Crown of overlapping leaf plates. */
export function tree(b: MapBatch, x: number, z: number, seed: number, o: { h?: number; r?: number; blossom?: boolean; y?: number } = {}): void {
  const rand = makeRandom(seed * 97 + 13), h = (o.h ?? 2.6) * (0.85 + rand() * 0.3), r = o.r ?? 1.15, n = Math.round(17 * r);
  b.at(x, o.y ?? 0, z, rand() * 6.3, () => {
    b.round(0, 0, 0, 0.2, h - r * 0.5, { color: 0x5b4030, segments: 8 });
    b.as(o.blossom ? 'blossom' : 'leaf', () => {
      for (let i = 0; i < n; i++) {
        const v = 1 - (2 * (i + 0.5)) / n, a = i * 2.4, ring = Math.sqrt(1 - v * v);
        b.leaf(Math.cos(a) * ring * r * 0.45, h - r * 0.35 + v * r * 0.75, Math.sin(a) * ring * r * 0.45, 0.95 + rand() * 0.5, { color: 0x4f9a3e, rot: [0.35 - v * 0.9 + (rand() - 0.5) * 0.4, Math.PI / 2 - a, (rand() - 0.5) * 0.6] });
      }
    });
  });
}
export function spire(b: MapBatch, x: number, z: number, h = 4.4, y = 0): void {
  b.at(x, y, z, x * 3 + z, () => {
    b.round(0, 0, 0, 0.16, 0.5, { color: 0x5b4030, segments: 8 });
    b.as('evergreen', () => {
      for (let i = 0; i < 5; i++) {
        const r = [0.62, 0.72, 0.62, 0.46, 0.28][i];
        b.round(0, 0.35 + (i * (h - 0.4)) / 5, 0, r, (h - 0.4) / 5 + 0.05, { color: PALETTE.cypress[i % 3], rTop: r * 0.75, segments: 8, flat: true, rot: [0, i * 0.4, 0] });
      }
    });
  });
}
export function lamp(b: MapBatch, x: number, z: number, turn = 0, h = 2.7): void {
  b.at(x, 0, z, turn, () => {
    b.block(0, 0, 0, 0.3, 0.2, 0.3, { color: 0x2a2e33 });
    b.block(0, 0.2, 0, 0.11, h - 0.2, 0.11, { color: 0x2a2e33 });
    b.block(0, h, 0.32, 0.22, 0.1, 0.8, { color: 0x2a2e33 });
    b.block(0, h - 0.09, 0.42, 0.18, 0.09, 0.5, { color: PALETTE.lampLight, finish: 'lamp' });
  });
}
export function parasol(b: MapBatch, x: number, z: number, colors: readonly [number, number]): void {
  b.at(x, 0, z, 0, () => {
    b.round(0, 0, 0, 0.42, 0.5, { color: CREAM, segments: 16 });
    b.round(0, 0.5, 0, 0.04, 1.3, { color: CREAM, segments: 8 });
    b.round(0, 1.55, 0, 0.95, 0.42, { color: colors[0], rTop: 0.02, segments: 8, flat: true });
    b.round(0, 1.5, 0, 0.98, 0.1, { color: colors[1], segments: 8, flat: true });
    for (const s of [-0.8, 0.8]) b.block(s, 0, 0, 0.34, 0.34, 0.34, { color: colors[0] });
  });
}
/** Raised letters on a board that leans back to face the map camera. */
export function nameBoard(b: MapBatch, text: string, x: number, z: number, height: number, letters: number, board: number, maxWidth = 99): void {
  const size = Math.min(height, (height * maxWidth) / (signWidth(text, height) + 1));
  b.transform(new THREE.Matrix4().makeRotationX(-0.72).setPosition(x, 0.12, z), () => {
    brickSign(b, text, 0, 0, 0.12, { height: size, color: letters, depth: 0.26, board: { color: board, pad: 0.34, depth: 0.24, finish: 'matte' } });
  });
}
export function bicycleRack(b: MapBatch, x: number, z: number): void {
  for (let i = 0; i < 4; i++) for (const s of [-0.22, 0.22]) b.round(x + i * 0.45, 0.24, z + s, 0.2, 0.06, { color: 0x22262a, rot: [0, 0, Math.PI / 2], segments: 8 });
  for (let i = 0; i < 4; i++) b.block(x + i * 0.45, 0.3, z, 0.07, 0.3, 0.5, { color: [0xd8432f, 0x3f88a5, 0xe0a030, 0x4b7f52][i] });
}
