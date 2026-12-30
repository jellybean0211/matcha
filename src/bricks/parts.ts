/**
 * Building and street parts. Wall-mounted parts share the wall frame: x is centred on the wall, y is up from its base,
 * the wall's outer face is z = 0 and +z points at the street. Free-standing parts are centred on x/z with their base at y = 0.
 * Place any of them with `b.at(x, y, z, rotY, () => part(b, ...))`.
 */
import * as THREE from 'three';
import type { Season } from '../contract';
import { makeRandom, pick } from '../rng';
import type { BrickBatch } from './batch';
import { facingGeometry } from './geometry';
import { type Finish, PALETTE } from './materials';

export function shade(color: number, amount: number): number {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + amount, 0, 1)).getHex();
}

export interface Opening { /** Centre. */ x: number; /** Bottom. */ y: number; w: number; h: number }
export interface WallOptions {
  w: number; h: number; color: number;
  /** Extra brick colours mixed in at about 12%. */
  accents?: number[];
  depth?: number; course?: number; brickLength?: number; finish?: Finish; mortar?: number; openings?: Opening[]; seed?: number;
}
/** Running-bond wall with real holes. Openings snap to whole courses and half studs; the snapped list is returned, so place windows from it. */
export function brickWall(b: BrickBatch, o: WallOptions): Opening[] {
  const course = o.course ?? 0.8, length = o.brickLength ?? 2, depth = o.depth ?? 0.8;
  const rand = makeRandom(o.seed ?? Math.round(o.w * 131 + o.h * 17 + o.color));
  const rows = Math.round(o.h / course);
  const snapX = (v: number) => Math.round((v + o.w / 2) * 2) / 2 - o.w / 2;
  const openings = (o.openings ?? []).map((p) => {
    const left = snapX(p.x - p.w / 2), right = snapX(p.x + p.w / 2);
    const bottom = Math.round(p.y / course) * course, top = Math.min(rows * course, Math.round((p.y + p.h) / course) * course);
    return { x: (left + right) / 2, y: bottom, w: right - left, h: top - bottom };
  });
  const free = (y0: number, y1: number): [number, number][] => {
    let spans: [number, number][] = [[-o.w / 2, o.w / 2]];
    for (const p of openings) {
      if (p.y >= y1 - 0.01 || p.y + p.h <= y0 + 0.01) continue;
      const l = p.x - p.w / 2, r = p.x + p.w / 2;
      spans = spans.flatMap(([a, z]) => (r <= a || l >= z ? [[a, z]] : [[a, l], [r, z]]) as [number, number][]).filter(([a, z]) => z - a > 0.05);
    }
    return spans;
  };
  const edges = [...new Set([0, rows * course, ...openings.flatMap((p) => [p.y, p.y + p.h])])].sort((a, z) => a - z);
  const mortar = o.mortar ?? shade(o.color, -0.09);
  for (let i = 0; i < edges.length - 1; i++) {
    const [y0, y1] = [edges[i], edges[i + 1]];
    if (y1 - y0 < 0.01) continue;
    for (const [a, z] of free(y0, y1)) b.block((a + z) / 2, y0, -depth / 2 - 0.1, z - a, y1 - y0, depth - 0.2, { color: mortar, finish: 'matte', bevel: 0.001 });
  }
  const shades = [0, 0.02, -0.02, 0.035, -0.035].map((d) => shade(o.color, d));
  for (let row = 0; row < rows; row++) {
    const y = row * course;
    const offset = row % 2 ? length / 2 : 0;
    for (const [a, z] of free(y, y + course)) {
      let cursor = a;
      while (cursor < z - 0.01) {
        const grid = Math.floor((cursor + o.w / 2 + offset) / length + 0.001) + 1;
        const end = Math.min(z, grid * length - offset - o.w / 2);
        const color = o.accents?.length && rand() < 0.12 ? pick(o.accents, rand()) : pick(shades, rand());
        b.add(facingGeometry(end - cursor, course), (cursor + end) / 2, y + course / 2, -0.12, { color, finish: o.finish });
        cursor = end;
      }
    }
  }
  return openings;
}

export interface WindowOptions {
  x: number; y: number; w: number; h: number; frame: number;
  style?: 'sash' | 'grid' | 'shop' | 'tall';
  /** Light colour at night. */
  light?: number;
  sill?: number | null; lintel?: number | null; shutters?: number | null; curtains?: number | null; inset?: number;
}
/** Fits an opening of the same size. Glass sits `inset` behind the wall face. */
export function brickWindow(b: BrickBatch, o: WindowOptions): void {
  const { x, y, w, h, frame } = o;
  const z = -(o.inset ?? 0.5), bar = 0.2;
  const style = o.style ?? 'sash';
  b.block(x, y, z - 0.1, w, h, 0.08, { color: o.light ?? PALETTE.warmLight, finish: 'window', bevel: 0.001 });
  for (const s of [-1, 1]) b.block(x + s * (w / 2 - bar / 2), y, z, bar, h, 0.3, { color: frame });
  b.block(x, y, z, w, bar, 0.3, { color: frame });
  b.block(x, y + h - bar, z, w, bar, 0.3, { color: frame });
  const thin = 0.12;
  if (style === 'sash') b.block(x, y + h * 0.5, z + 0.04, w - bar, 0.18, 0.3, { color: frame });
  if (style === 'sash' || style === 'tall') b.block(x, y, z + 0.02, thin, h, 0.2, { color: frame });
  if (style === 'tall') b.block(x, y + h * 0.72, z + 0.02, w - bar, thin, 0.2, { color: frame });
  if (style === 'grid') {
    const cols = Math.max(2, Math.round(w / 1.1)), rows = Math.max(2, Math.round(h / 1.1));
    for (let i = 1; i < cols; i++) b.block(x - w / 2 + (i * w) / cols, y, z + 0.02, thin, h, 0.2, { color: frame });
    for (let i = 1; i < rows; i++) b.block(x, y + (i * h) / rows, z + 0.02, w - bar, thin, 0.2, { color: frame });
  }
  if (style === 'shop') {
    b.block(x, y + h * 0.78, z + 0.02, w - bar, thin, 0.2, { color: frame });
    const cols = Math.max(1, Math.round(w / 4));
    for (let i = 1; i < cols; i++) b.block(x - w / 2 + (i * w) / cols, y, z + 0.02, thin, h, 0.2, { color: frame });
  }
  if (o.curtains != null) for (const s of [-1, 1]) b.block(x + s * w * 0.36, y + bar, z - 0.02, w * 0.16, h - bar * 2, 0.08, { color: o.curtains, finish: 'matte' });
  if (o.sill !== null) b.block(x, y - 0.3, 0.15, w + 0.6, 0.3, 0.9, { color: o.sill ?? PALETTE.cream });
  if (o.lintel != null) {
    b.block(x, y + h, 0.08, w + 0.6, 0.5, 0.4, { color: o.lintel });
    b.block(x, y + h, 0.16, 0.5, 0.7, 0.5, { color: shade(o.lintel, 0.05) });
  }
  if (o.shutters != null) {
    for (const s of [-1, 1]) {
      const sx = x + s * (w / 2 + w * 0.26);
      b.block(sx, y, 0.14, w * 0.42, h, 0.2, { color: o.shutters });
      for (let i = 0; i < Math.floor(h / 0.5); i++) b.block(sx, y + 0.2 + i * 0.5, 0.26, w * 0.32, 0.2, 0.1, { color: shade(o.shutters, 0.04), rot: [-0.35, 0, 0] });
    }
  }
}
export interface DoorOptions { x: number; w: number; h: number; color: number; frame?: number; glazed?: boolean; transom?: boolean; knob?: number; light?: number }
/** Starts at y = 0. Leave a wall opening of w × h. */
export function brickDoor(b: BrickBatch, o: DoorOptions): void {
  const { x, w, h, color } = o;
  const frame = o.frame ?? PALETTE.cream;
  for (const s of [-1, 1]) b.block(x + s * (w / 2 - 0.12), 0, -0.3, 0.24, h, 0.5, { color: frame });
  b.block(x, h - 0.24, -0.3, w, 0.24, 0.5, { color: frame });
  const top = o.transom ? h * 0.8 : h - 0.24;
  if (o.transom) {
    b.block(x, top, -0.3, w, 0.2, 0.5, { color: frame });
    b.block(x, top + 0.2, -0.45, w - 0.4, h - top - 0.4, 0.08, { color: o.light ?? PALETTE.warmLight, finish: 'window', bevel: 0.001 });
  }
  b.block(x, 0, -0.5, w - 0.46, top, 0.24, { color });
  if (o.glazed) b.block(x, top * 0.32, -0.42, w - 1.1, top * 0.58, 0.14, { color: o.light ?? PALETTE.warmLight, finish: 'window', bevel: 0.02 });
  else for (const [py, ph] of [[0.08, 0.36], [0.52, 0.4]]) for (const s of [-1, 1]) b.block(x + s * (w - 0.46) * 0.24, top * py, -0.36, (w - 0.46) * 0.36, top * ph, 0.1, { color: shade(color, 0.03) });
  b.sphere(x + (w / 2 - 0.55), top * 0.46, -0.28, 0.12, { color: o.knob ?? PALETTE.gold, finish: 'metal' });
}
export interface AwningOptions { x: number; y: number; w: number; out?: number; drop?: number; colors: [number, number]; stripe?: number; finish?: Finish }
/** Striped fabric awning. y is the top edge on the wall. */
export function awning(b: BrickBatch, o: AwningOptions): void {
  const out = o.out ?? 2.6, drop = o.drop ?? 1.3;
  const count = Math.max(3, Math.round(o.w / (o.stripe ?? 0.9)));
  const sw = o.w / count;
  const len = Math.hypot(out, drop), tilt = Math.atan2(drop, out);
  for (let i = 0; i < count; i++) {
    const color = o.colors[i % 2], sx = o.x - o.w / 2 + (i + 0.5) * sw;
    b.block(sx, o.y - drop / 2, out / 2, sw, 0.14, len, { color, finish: o.finish, rot: [tilt, 0, 0], bevel: 0.03 });
    b.block(sx, o.y - drop - 0.5, out, sw, 0.5, 0.12, { color, finish: o.finish, bevel: 0.03 });
    b.round(sx, o.y - drop - 0.5, out + 0.06, sw / 2, 0.12, { color, finish: o.finish, rot: [-Math.PI / 2, 0, 0], segments: 12 });
  }
  for (const s of [-1, 1]) b.block(o.x + s * (o.w / 2 - 0.05), o.y - drop, out / 2, 0.1, 0.1, out, { color: PALETTE.blackEdge, finish: 'metal' });
}
/** Stepped roof edge with dentils and studs. y is its bottom. About 1.6 high. */
export function cornice(b: BrickBatch, o: { x?: number; y: number; w: number; color: number; finish?: Finish; studs?: boolean }): void {
  const x = o.x ?? 0;
  b.block(x, o.y, 0, o.w + 0.2, 0.4, 0.7, { color: o.color, finish: o.finish });
  const n = Math.floor(o.w / 1);
  for (let i = 0; i < n; i++) b.block(x - o.w / 2 + (i + 0.5) * (o.w / n), o.y + 0.4, 0.25, 0.45, 0.4, 0.7, { color: shade(o.color, -0.03), finish: o.finish });
  b.block(x, o.y + 0.8, 0.15, o.w + 0.5, 0.4, 1.3, { color: o.color, finish: o.finish });
  b.block(x, o.y + 1.2, 0.1, o.w + 0.8, 0.35, 1.7, { color: shade(o.color, 0.03), finish: o.finish });
  if (o.studs !== false) b.studs(x, o.y + 1.55, 0.2, Math.floor(o.w), 1, { color: shade(o.color, 0.03), finish: o.finish });
}
/** Wrought railing along x. */
export function railing(b: BrickBatch, o: { length: number; h?: number; color?: number }): void {
  const h = o.h ?? 1.6, color = o.color ?? PALETTE.black;
  for (const y of [0.15, h - 0.12]) b.block(0, y, 0, o.length, 0.12, 0.14, { color });
  const n = Math.max(2, Math.round(o.length / 0.5));
  for (let i = 0; i <= n; i++) {
    const x = -o.length / 2 + (i * o.length) / n, post = i % 4 === 0;
    b.block(x, 0, 0, post ? 0.18 : 0.09, post ? h + 0.15 : h - 0.1, post ? 0.18 : 0.09, { color });
    if (post) b.sphere(x, h + 0.25, 0, 0.14, { color });
  }
}
/** Steps going down towards +z from a landing against the wall. Total height = steps × 0.4. */
export function stoop(b: BrickBatch, o: { w: number; steps: number; color: number; rail?: number | null }): void {
  for (let i = 0; i < o.steps; i++) {
    const d = 1.4 + i * 0.8, y = (o.steps - 1 - i) * 0.4;
    b.block(0, y, d / 2, o.w, 0.4, d, { color: shade(o.color, i % 2 ? -0.02 : 0) });
  }
  b.studs(0, o.steps * 0.4, 0.7, Math.floor(o.w), 1, { color: o.color });
  if (o.rail !== null) for (const s of [-1, 1]) b.at(s * (o.w / 2 - 0.15), o.steps * 0.4, 0.7, Math.PI / 2, () => railing(b, { length: 1.4, h: 1.5, color: o.rail ?? PALETTE.black }));
}
export function flowerBox(b: BrickBatch, o: { x?: number; y?: number; z?: number; w: number; color?: number; flowers?: number[]; seed?: number }): void {
  const x = o.x ?? 0, y = o.y ?? 0, z = o.z ?? 0.5, rand = makeRandom(o.seed ?? Math.round(x * 7 + y * 13));
  const flowers = o.flowers ?? [0xe0483a, 0xf2c230, 0xf3f1ea, 0xd96ba0];
  b.block(x, y, z, o.w, 0.6, 0.8, { color: o.color ?? PALETTE.wood });
  const n = Math.round(o.w * 2.2);
  for (let i = 0; i < n; i++) {
    const fx = x - o.w / 2 + 0.2 + (i * (o.w - 0.4)) / Math.max(1, n - 1), fz = z + (rand() - 0.5) * 0.4;
    b.leaf(fx, y + 0.55, fz, 0.5 + rand() * 0.2, { color: pick(PALETTE.leafSpring, rand()), rot: [-0.7, rand() * 6.3, 0] });
    if (i % 2 === 0) b.round(fx, y + 0.8 + rand() * 0.2, fz, 0.17, 0.12, { color: pick(flowers, rand()), segments: 6, flat: true });
  }
}
/** Tall angular street lamp. The arm reaches +z. Lights with night. */
export function lampPost(b: BrickBatch, o: { h?: number; color?: number; arms?: 1 | 2 } = {}): void {
  const h = o.h ?? 13, color = o.color ?? 0x2a2e33;
  b.block(0, 0, 0, 1.1, 0.5, 1.1, { color });
  b.block(0, 0.5, 0, 0.7, 1.2, 0.7, { color });
  b.block(0, 1.7, 0, 0.36, h - 1.7, 0.36, { color });
  for (const s of o.arms === 2 ? [1, -1] : [1]) {
    b.block(0, h - 0.4, s * 0.9, 0.28, 0.28, 2.2, { color, rot: [-s * 0.35, 0, 0] });
    b.block(0, h + 0.15, s * 2.4, 0.9, 0.3, 2, { color });
    b.block(0, h - 0.02, s * 2.4, 0.66, 0.18, 1.6, { color: PALETTE.lampLight, finish: 'lamp' });
  }
}
export function leafColors(season: Season, blossom = false): readonly number[] {
  if (season === 'bloom') return blossom ? PALETTE.blossom : PALETTE.leafSpring;
  return season === 'dry' ? PALETTE.leafDry : PALETTE.leafRain;
}
/** Tree with a crown of faceted leaf plates. About 130 leaves at the default size. */
export function leafTree(b: BrickBatch, o: { h?: number; r?: number; season?: Season; blossom?: boolean; colors?: readonly number[]; seed?: number; density?: number } = {}): void {
  const h = o.h ?? 11, r = o.r ?? 3.4, rand = makeRandom(o.seed ?? 1);
  const season = o.season ?? 'bloom', colors = o.colors ?? leafColors(season, o.blossom);
  const bark = 0x5b4030, crown = h - r;
  for (let i = 0; i < 5; i++) b.round((rand() - 0.5) * 0.12, (i * crown) / 5, (rand() - 0.5) * 0.12, 0.5 - i * 0.05, crown / 5 + 0.02, { color: shade(bark, (i % 2) * 0.03), segments: 8, flat: true });
  for (let i = 0; i < 5; i++) b.block(0, crown - 1.4 + i * 0.3, 0, 0.24, r * 0.95, 0.24, { color: bark, rot: [0.8, (i * 6.28) / 5, 0] });
  const n = Math.round(130 * (r / 3.4) ** 2 * (o.density ?? 1));
  for (let i = 0; i < n; i++) {
    const v = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + rand() * 0.4, ring = Math.sqrt(1 - v * v), shell = r * (0.62 + rand() * 0.38);
    b.leaf(Math.cos(a) * ring * shell * 0.8, crown + r * 0.15 + v * shell * 0.75, Math.sin(a) * ring * shell * 0.8, 1.2 + rand() * 0.9, {
      color: pick(colors, rand()), rot: [0.5 - v * 0.9 + (rand() - 0.5) * 0.6, Math.PI / 2 - a, (rand() - 0.5) * 0.7],
    });
  }
}
/** Coconut palm: a ringed trunk with a slight lean and a crown of drooping fronds. */
export function palm(b: BrickBatch, o: { h?: number; r?: number; colors?: readonly number[]; seed?: number } = {}): void {
  const h = o.h ?? 13, r = o.r ?? 3.4, colors = o.colors ?? PALETTE.palm, rand = makeRandom(o.seed ?? Math.round(h * 7)), lean = h * 0.05, rings = Math.max(4, Math.round(h / 0.9)), thick = Math.min(0.42, h * 0.04 + 0.06);
  const bend = (t: number) => lean * t * t;
  for (let i = 0; i < rings; i++) b.round(bend(i / rings), (i * h) / rings, 0, thick * (1.15 - (i / rings) * 0.4), h / rings + 0.03, { color: shade(0x8f7350, (i % 2) * 0.05 - 0.02), rTop: thick * (1 - (i / rings) * 0.4), segments: 8, flat: true });
  const x0 = bend(1), fronds = r > 1.5 ? 10 : 8, steps = r > 1.5 ? 7 : 5;
  if (r > 1.5) for (let i = 0; i < 4; i++) b.sphere(x0 + Math.cos(i * 1.6) * 0.45, h - 0.4, Math.sin(i * 1.6) * 0.45, 0.3, { color: i % 2 ? 0x8fae3a : 0x6b8f2e });
  for (let f = 0; f < fronds; f++) {
    const a = (f * Math.PI * 2) / fronds + rand() * 0.25, up = f % 2 ? 0.55 : 0.2, color = pick(colors, rand());
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.6) / steps, out = r * t, y = h + out * up - (out * out) / (r * 0.95) * 0.62, tilt = Math.atan2(up - (2 * out) / (r * 0.95) * 0.62, 1), size = r * (0.62 - Math.abs(t - 0.4) * 0.45);
      for (const side of [-1, 1]) b.leaf(x0 + Math.cos(a) * out - Math.sin(a) * side * size * 0.2, y, Math.sin(a) * out + Math.cos(a) * side * size * 0.2, size, { color: shade(color, side * 0.02), rot: [-Math.PI / 2 * 0.25 - tilt * 0.8, Math.PI / 2 - a - side * 0.75, side * 0.3] });
    }
  }
}
/** Square paving with joints and a few studs. Top is y = 0. */
export function paving(b: BrickBatch, o: { w: number; d: number; tile?: number; colors?: readonly number[]; studs?: number; seed?: number }): void {
  const tile = o.tile ?? 2, colors = o.colors ?? [PALETTE.pavement, shade(PALETTE.pavement, 0.03), PALETTE.pavementDark], rand = makeRandom(o.seed ?? 3);
  const nx = Math.round(o.w / tile), nz = Math.round(o.d / tile), tw = o.w / nx, td = o.d / nz;
  b.block(0, -0.6, 0, o.w, 0.3, o.d, { color: shade(colors[0], -0.2), finish: 'matte' });
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      const x = -o.w / 2 + (i + 0.5) * tw, z = -o.d / 2 + (k + 0.5) * td, color = pick(colors, rand());
      b.block(x, -0.4, z, tw - 0.04, 0.4, td - 0.04, { color });
      if (rand() < (o.studs ?? 0.06)) b.studs(x, 0, z, tw, td, { color });
    }
  }
}
/** Fully studded plate, such as grass. Top is y = 0. */
export function studdedPlate(b: BrickBatch, o: { w: number; d: number; color: number; density?: number; seed?: number }): void {
  b.block(0, -0.4, 0, o.w, 0.4, o.d, { color: o.color });
  b.studs(0, 0, 0, o.w, o.d, { color: o.color, density: o.density ?? 1, rand: makeRandom(o.seed ?? 4) });
}
/** Round cafe table with an optional parasol. */
export function cafeTable(b: BrickBatch, o: { top?: number; leg?: number; parasol?: [number, number] | null; r?: number } = {}): void {
  const r = o.r ?? 1.5, leg = o.leg ?? 0x2a2e33;
  b.round(0, 0, 0, 0.75, 0.16, { color: leg });
  b.round(0, 0.16, 0, 0.16, 2, { color: leg, segments: 8 });
  b.round(0, 2.1, 0, r, 0.22, { color: o.top ?? PALETTE.cream, segments: 20 });
  if (!o.parasol) return;
  b.round(0, 2.3, 0, 0.1, 4.4, { color: PALETTE.cream, segments: 8 });
  const panels = 10, R = 3.1;
  for (let i = 0; i < panels; i++) b.add(parasolPanel(), 0, 5.6, 0, { color: o.parasol[i % 2], finish: 'leaf', rot: [0, (i * Math.PI * 2) / panels, 0] }, [R, 1.3, R]);
  b.sphere(0, 6.95, 0, 0.2, { color: o.parasol[0] });
}
let panel: THREE.BufferGeometry | null = null;
function parasolPanel(): THREE.BufferGeometry {
  if (panel) return panel;
  const a = Math.PI / 10, x = Math.sin(a), z = Math.cos(a);
  panel = new THREE.BufferGeometry();
  panel.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, -x, 0, z, x, 0, z, -x, 0, z, -x, -0.22, z, x, -0.22, z, -x, 0, z, x, -0.22, z, x, 0, z], 3));
  panel.computeVertexNormals();
  return panel;
}
/** Faces +z. Seat height 1.35, the height the 'sit' pose expects. */
export function chair(b: BrickBatch, o: { color?: number } = {}): void {
  const color = o.color ?? 0x2a2e33;
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) b.block(x, 0, z, 0.14, 1.2, 0.14, { color });
  b.block(0, 1.2, 0, 1.3, 0.15, 1.3, { color });
  for (const x of [-0.5, 0, 0.5]) b.block(x, 1.35, -0.55, 0.14, 1.3, 0.12, { color });
  b.block(0, 2.5, -0.55, 1.3, 0.3, 0.16, { color });
}
export function roofVent(b: BrickBatch, o: { color?: number } = {}): void {
  const color = o.color ?? PALETTE.steel;
  b.block(0, 0, 0, 2, 1.1, 1.6, { color });
  for (let i = 0; i < 4; i++) b.block(0, 0.2 + i * 0.2, 0.82, 1.6, 0.08, 0.1, { color: shade(color, -0.2) });
  b.round(0, 1.1, 0, 0.6, 0.2, { color: shade(color, -0.12) });
}
export function skylight(b: BrickBatch, o: { w?: number; d?: number; frame?: number } = {}): void {
  const w = o.w ?? 3, d = o.d ?? 2.2, frame = o.frame ?? PALETTE.white;
  b.block(0, 0, 0, w, 0.5, d, { color: frame });
  b.block(0, 0.5, 0, w - 0.3, 0.12, d - 0.3, { color: PALETTE.warmLight, finish: 'window' });
  b.block(0, 0.55, 0, 0.12, 0.14, d - 0.2, { color: frame });
}
