import { brickSign, cafeTable, chair, PALETTE, shade } from '../../bricks';
import { pick } from '../../rng';
import type { CityBatch } from './cityBatch';
import type { FurnitureKind, SpanKind, Theme } from './themes';

type Rand = () => number;
const IRON = 0x2a2e33;
const FLOWERS = [0xe0483a, 0xf2c230, 0xf3f1ea, 0xd96ba0, 0x8f6bc0];
const PRODUCE = [0xe0483a, 0xf2a130, 0x6cb04a, 0xf2d230, 0x7a3a6c, 0xd9713a];

export function bench(b: CityBatch): void {
  for (const x of [-1.5, 1.5]) { b.block(x, 0, 0, 0.3, 1.2, 1.2, { color: IRON }); b.block(x, 1.2, -0.55, 0.3, 1.4, 0.2, { color: IRON }); }
  for (const z of [-0.4, 0, 0.4]) b.block(0, 1.2, z, 3.8, 0.15, 0.34, { color: PALETTE.wood });
  for (const y of [1.7, 2.2]) b.block(0, y, -0.45, 3.8, 0.34, 0.14, { color: PALETTE.wood });
}
export function planter(b: CityBatch, rand: Rand, color = 0x5a3a24): void {
  b.block(0, 0, 0, 3, 1.1, 1.6, { color });
  b.block(0, 1.1, 0, 3.2, 0.2, 1.8, { color: shade(color, 0.06) });
  for (let i = 0; i < 9; i++) b.leaf(-1.2 + i * 0.3, 1.2, (rand() - 0.5) * 0.8, 1.1, { color: pick(PALETTE.leafSpring, rand()), rot: [-0.9, rand() * 6.3, 0] });
  for (let i = 0; i < 6; i++) b.round(-1.2 + i * 0.48, 1.8 + rand() * 0.4, (rand() - 0.5) * 0.8, 0.24, 0.14, { color: pick(FLOWERS, rand()), segments: 6, flat: true });
}
export function bicycle(b: CityBatch, color: number): void {
  for (const x of [-1.1, 1.1]) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.block(x + Math.cos(a) * 0.75, 0.8 + Math.sin(a) * 0.75 - 0.07, 0, 0.5, 0.14, 0.14, { color: IRON, rot: [0, 0, a + Math.PI / 2] });
  }
  b.block(-0.5, 0.8, 0, 1.4, 0.16, 0.16, { color, rot: [0, 0, 0.1] });
  b.block(0.45, 1.1, 0, 1.7, 0.16, 0.16, { color, rot: [0, 0, 0.75] });
  b.block(0, 1.75, 0, 1.6, 0.16, 0.16, { color });
  b.block(1, 1, 0, 0.16, 1.5, 0.16, { color, rot: [0, 0, 0.18] });
  b.block(0.85, 2.4, 0, 0.14, 0.14, 1.1, { color: IRON });
  b.block(-0.7, 1.95, 0, 0.7, 0.16, 0.34, { color: IRON });
}
function crate(b: CityBatch, x: number, y: number, z: number, rand: Rand): void {
  b.block(x, y, z, 1.6, 0.8, 1.2, { color: 0xb58a52 });
  b.block(x, y + 0.3, z + 0.6, 1.5, 0.16, 0.06, { color: 0x8a6438 });
  const color = pick(PRODUCE, rand());
  for (let i = 0; i < 6; i++) b.sphere(x - 0.5 + (i % 3) * 0.5, y + 0.86, z - 0.25 + Math.floor(i / 3) * 0.5, 0.26, { color, faceted: true });
}
export function stall(b: CityBatch, rand: Rand, colors: [number, number]): void {
  b.block(0, 0, 0, 6, 2, 2.4, { color: PALETTE.wood });
  b.block(0, 2, 0, 6.4, 0.25, 2.8, { color: 0xb58a52 });
  for (let i = 0; i < 6; i++) crate(b, -2 + (i % 3) * 2, 2.25, -0.62 + Math.floor(i / 3) * 1.24, rand);
  for (const x of [-3, 3]) for (const z of [-1.6, 1.8]) b.block(x, 0, z, 0.25, z < 0 ? 6.6 : 5.8, 0.25, { color: PALETTE.cream });
  for (let i = 0; i < 8; i++) {
    const x = -3.15 + i * 0.9;
    b.block(x, 6, 0.1, 0.9, 0.16, 4.6, { color: colors[i % 2], rot: [0.2, 0, 0] });
    b.block(x, 5.05, 2.36, 0.9, 0.6, 0.12, { color: colors[i % 2] });
  }
  b.mark('snow', 0, 6.62, -0.6, 6.6, 1.6);
}
function kiosk(b: CityBatch, color: number, sign: string): void {
  b.block(0, 0, 0, 4.4, 2.2, 3, { color });
  b.block(0, 2.2, -0.4, 4.2, 2.8, 2.2, { color: 0x2a2320 });
  for (const x of [-2, 2]) b.block(x, 2.2, 1.2, 0.3, 2.8, 0.3, { color: PALETTE.cream });
  for (let i = 0; i < 4; i++) b.block(-1.5 + i, 2.25, 1.1, 0.8, 0.9, 0.16, { color: [0xe0483a, 0xf3f1ea, 0x3f88a5, 0xf2c230][i], rot: [-0.3, 0, 0] });
  b.block(0, 5, 0, 5, 0.5, 3.8, { color: shade(color, -0.05) });
  b.block(0, 5.5, 0, 4, 0.5, 2.8, { color });
  b.block(0, 4.9, 0.6, 3.8, 0.12, 1.4, { color: PALETTE.lampLight, finish: 'lamp' });
  brickSign(b, sign, 0, 5.6, 1.5, { height: 0.9, color: PALETTE.cream });
  b.mark('snow', 0, 6.02, 0, 3.8, 2.6);
}
export function stoneLantern(b: CityBatch): void {
  const c = 0x9a968c;
  b.block(0, 0, 0, 1.7, 0.4, 1.7, { color: c });
  b.round(0, 0.4, 0, 0.42, 1.8, { color: c, segments: 8, flat: true });
  b.block(0, 2.2, 0, 1.5, 0.3, 1.5, { color: c });
  b.block(0, 2.5, 0, 0.9, 0.9, 0.9, { color: 0xffc06a, finish: 'lamp' });
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) b.block(x, 2.5, z, 0.2, 0.9, 0.2, { color: c });
  b.round(0, 3.4, 0, 1.4, 0.8, { color: shade(c, -0.05), rTop: 0.3, segments: 4, flat: true, rot: [0, Math.PI / 4, 0] });
  b.sphere(0, 4.35, 0, 0.26, { color: c });
}
export function furniture(b: CityBatch, kind: FurnitureKind, t: Theme, rand: Rand): void {
  switch (kind) {
    case 'bench': return bench(b);
    case 'planter': return planter(b, rand, pick([0x5a3a24, 0x34393b, t.accent], rand()));
    case 'bike-rack':
      for (const x of [-1.6, 0, 1.6]) b.at(x, 0, 0, Math.PI / 2 - 0.25, () => bicycle(b, pick([0xc8322b, 0x3f88a5, 0x4b7f52, 0xe0a030, 0xf3f1ea], rand())));
      b.block(0, 0, -0.9, 5, 0.9, 0.16, { color: PALETTE.steel, finish: 'metal' });
      return;
    case 'crates': crate(b, -0.9, 0, 0, rand); crate(b, 0.9, 0, 0.1, rand); crate(b, 0, 0.82, -0.1, rand); return;
    case 'barrel':
      for (const [x, z] of [[-0.9, 0], [0.9, 0.2]]) {
        b.round(x, 0, z, 0.75, 0.95, { color: 0x8a5a3c, rTop: 0.9, segments: 12, flat: true });
        b.round(x, 0.95, z, 0.9, 0.95, { color: 0x8a5a3c, rTop: 0.75, segments: 12, flat: true });
        for (const y of [0.35, 1.4]) b.round(x, y, z, 0.88, 0.16, { color: IRON, segments: 12 });
      }
      return;
    case 'post-box':
      b.round(0, 0, 0, 0.8, 0.4, { color: IRON }); b.round(0, 0.4, 0, 0.7, 3.2, { color: 0xc8322b }); b.round(0, 3.6, 0, 0.85, 0.3, { color: 0xb02a24 }); b.round(0, 3.9, 0, 0.7, 0.3, { color: 0xc8322b, rTop: 0.3 });
      b.block(0, 2.9, 0.66, 0.8, 0.16, 0.12, { color: 0x1a1512 }); b.block(0, 1.9, 0.66, 0.6, 0.7, 0.1, { color: PALETTE.cream });
      return;
    case 'bin': b.round(0, 0, 0, 0.65, 1.9, { color: 0x2f5a41, rTop: 0.75, segments: 10, flat: true }); b.round(0, 1.9, 0, 0.85, 0.2, { color: IRON }); return;
    case 'stone-lantern': return stoneLantern(b);
    case 'advert':
      b.round(0, 0, 0, 1.2, 0.5, { color: IRON, segments: 16 }); b.round(0, 0.5, 0, 1, 5, { color: PALETTE.cream, segments: 16 });
      for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * 1.57 + 0.6, () => { b.block(0, 1.4, 1, 1.3, 2.8, 0.12, { color: [t.accent, 0xe0a030, 0x3f88a5, 0x4a3f66][i] }); b.block(0, 2.8, 1.07, 0.8, 0.8, 0.06, { color: PALETTE.white }); });
      b.round(0, 5.5, 0, 1.3, 0.3, { color: IRON, segments: 16 }); b.round(0, 5.8, 0, 1.1, 1, { color: IRON, rTop: 0.1, segments: 16 });
      return;
    case 'bollard': for (const x of [-2, 0, 2]) { b.round(x, 0, 0, 0.34, 1.4, { color: IRON, segments: 8 }); b.round(x, 1.4, 0, 0.45, 0.35, { color: t.accent, rTop: 0.2, segments: 8 }); } return;
    case 'cafe-set':
      b.at(0, 0, 0, 0, () => cafeTable(b, { parasol: pick(t.awnings, rand()) }));
      b.at(-2.2, 0, 0, Math.PI / 2, () => chair(b)); b.at(2.2, 0, 0, -Math.PI / 2, () => chair(b));
      return;
    case 'news-stand': return kiosk(b, t.accent, 'NEWS');
    case 'tram-stop':
      for (const x of [-3, 3]) b.block(x, 0, -0.8, 0.3, 6, 0.3, { color: IRON });
      b.block(0, 1, -0.8, 5.8, 4, 0.1, { color: 0xbfe0e8, finish: 'glass' }); b.block(0, 6, 0, 7, 0.35, 3, { color: t.accent }); b.block(0, 5.9, 0.2, 5, 0.12, 0.6, { color: PALETTE.lampLight, finish: 'lamp' });
      b.block(0, 1.2, -0.2, 5, 0.2, 1, { color: PALETTE.wood }); b.block(3.6, 0, 1, 0.2, 7.4, 0.2, { color: IRON }); b.block(3.6, 6.4, 1, 1.4, 1.4, 0.2, { color: t.accent }); brickSign(b, 'T', 3.6, 6.6, 1.1, { height: 0.9, color: PALETTE.white });
      b.mark('snow', 0, 6.37, 0, 6.8, 2.8);
      return;
    case 'flower-cart':
      b.block(0, 1.1, 0, 4, 0.5, 2, { color: 0x3f7a74 });
      for (const x of [-1.4, 1.4]) b.round(x, 0.75, 1.05, 0.75, 0.16, { color: PALETTE.wood, rot: [Math.PI / 2, 0, 0], segments: 14 });
      for (let i = 0; i < 12; i++) {
        const x = -1.7 + (i % 6) * 0.68, z = i < 6 ? -0.45 : 0.45;
        b.round(x, 1.6, z, 0.3, 0.5, { color: PALETTE.steel, rTop: 0.38, segments: 8 }); b.leaf(x, 2, z, 0.8, { color: 0x4f9a3e, rot: [-1, i * 1.3, 0] }); b.round(x, 2.5, z, 0.36, 0.3, { color: pick(FLOWERS, rand()), rTop: 0.2, segments: 6, flat: true });
      }
      return;
    case 'sculpture':
      b.block(0, 0, 0, 2.6, 0.8, 2.6, { color: 0xd5d9db });
      for (let i = 0; i < 7; i++) b.block(0, 0.8 + i * 0.8, 0, 1.9 - i * 0.12, 0.8, 0.7, { color: i % 2 ? t.accent : PALETTE.steel, finish: i % 2 ? 'gloss' : 'metal', rot: [0, i * 0.35, 0] });
      return;
    case 'phone-box':
      b.block(0, 0, 0, 2, 0.4, 2, { color: IRON });
      for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.85]) b.block(x, 0.4, z, 0.3, 5.2, 0.3, { color: t.accent });
      b.block(0, 0.4, 0, 1.5, 5, 1.5, { color: 0xffe0b0, finish: 'window' }); b.block(0, 5.4, 0, 2.1, 0.7, 2.1, { color: t.accent }); b.block(0, 6.1, 0, 1.6, 0.3, 1.6, { color: t.accent });
      for (const y of [1.6, 2.9, 4.2]) b.block(0, y, 0, 1.75, 0.12, 1.75, { color: t.accent });
  }
}

/** Decorations hung across the road. `x` is the street position, from `z0` to `z1`. */
export function span(b: CityBatch, kind: SpanKind, x: number, z0: number, z1: number, y: number, accent: number): void {
  if (kind === 'none') return;
  const count = kind === 'lanterns' ? 9 : 17, length = z1 - z0;
  const height = (t: number) => y - Math.sin(t * Math.PI) * 2.6;
  for (let i = 0; i < 18; i++) {
    const t0 = i / 18, t1 = (i + 1) / 18, dy = height(t1) - height(t0), dz = length / 18;
    b.flat(x, (height(t0) + height(t1)) / 2, z0 + (t0 + t1) * 0.5 * length, 0.07, 0.07, 1.6, { color: IRON, rot: [-Math.atan2(dy, dz), 0, 0] });
  }
  for (let i = 1; i < count; i++) {
    const t = i / count, z = z0 + t * length, h = height(t);
    if (kind === 'lanterns') {
      const color = i % 3 === 1 ? 0xffd08a : 0xff5a3a;
      b.round(x, h - 1.9, z, 0.45, 0.6, { color, rTop: 0.8, segments: 10, finish: 'lamp' });
      b.round(x, h - 1.3, z, 0.8, 0.6, { color, rTop: 0.45, segments: 10, finish: 'lamp' });
      for (const dy of [-2.05, -0.72]) b.round(x, h + dy, z, 0.48, 0.18, { color: IRON, segments: 10 });
      b.mark('pool', x, 0.06, z, 7, 7);
    } else if (kind === 'bulbs') b.sphere(x, h - 0.35, z, 0.3, { color: 0xffd27a, finish: 'neon' });
    else b.block(x, h - 0.5, z, 0.08, 0.95, 0.95, { color: [accent, PALETTE.white, 0xe0a030, 0x3f7a74][i % 4], rot: [0.785, 0, 0] });
  }
}
