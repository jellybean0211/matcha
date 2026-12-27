import { brickSign, brickWall, PALETTE, shade, studdedPlate } from '../../bricks';
import { pick } from '../../rng';
import type { CityBatch } from './cityBatch';
import { bench, planter, stall, stoneLantern } from './props';
import type { Theme } from './themes';

type Rand = () => number;
/** The low open space across the road. x runs -32..32 and z -11..11 around its centre; it stays below the sightline to the cafe. */
export const FEATURE = { x: 8, z: 43, w: 64, d: 22 } as const;
const GRASS = PALETTE.grass;

function lawn(b: CityBatch, x: number, z: number, w: number, d: number, color: number = GRASS): void {
  b.at(x, 0, z, 0, () => studdedPlate(b, { w, d, color, density: 0.92 }));
  b.mark('litter', x, 0.05, z, w, d);
  b.mark('snow', x, 0.03, z, w - 1, d - 1);
}
function plaza(b: CityBatch, x: number, z: number, w: number, d: number, colors: number[], rand: Rand, tile = 4): void {
  for (let i = 0; i < w / tile; i++) for (let k = 0; k < d / tile; k++) b.block(x - w / 2 + (i + 0.5) * tile, -0.4, z - d / 2 + (k + 0.5) * tile, tile - 0.05, 0.4, tile - 0.05, { color: pick(colors, rand()) });
}
/** Glossy plates at different heights, so sun and lamps glint like ripples. */
function water(b: CityBatch, x: number, z: number, w: number, d: number, color: number, rand: Rand, y = -1.1): void {
  b.block(x, y - 0.4, z, w, 0.4, d, { color: shade(color, -0.08) });
  for (let i = 0; i < w / 4; i++) for (let k = 0; k < d / 2; k++) b.block(x - w / 2 + 2 + i * 4, y + rand() * 0.08, z - d / 2 + 1 + k * 2, 3.96, 0.12, 1.96, { color: shade(color, (rand() - 0.5) * 0.08), rot: [(rand() - 0.5) * 0.03, 0, (rand() - 0.5) * 0.02] });
}
function bush(b: CityBatch, x: number, z: number, r: number, colors: readonly number[], rand: Rand): void {
  for (let i = 0; i < 34; i++) {
    const v = 1 - i / 34, a = i * 2.4, ring = Math.sqrt(1 - v * v * 0.9);
    b.leaf(x + Math.cos(a) * ring * r * 0.7, v * r * 1.1 + 0.1, z + Math.sin(a) * ring * r * 0.7, 1.1, { color: pick(colors, rand()), rot: [-v * 1.2 + 0.1, Math.PI / 2 - a, 0] });
  }
}
function flowerBed(b: CityBatch, x: number, z: number, w: number, d: number, colors: number[], rand: Rand): void {
  b.block(x, 0, z, w, 0.4, d, { color: 0x5b4030 });
  for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) {
    const fx = x - w / 2 + 0.5 + i, fz = z - d / 2 + 0.5 + k;
    b.leaf(fx, 0.4, fz, 0.8, { color: pick(PALETTE.leafSpring, rand()), rot: [-0.8, rand() * 6, 0] });
    b.round(fx, 0.8 + rand() * 0.3, fz, 0.32, 0.22, { color: colors[(i + k) % colors.length], rTop: 0.18, segments: 6, flat: true });
  }
}
function boat(b: CityBatch, color: number, cabin: number, length = 14): void {
  for (let i = 0; i < 3; i++) b.block(0, i * 0.5, 0, length - (2 - i) * 1.2, 0.5, 3.6 - (2 - i) * 0.4, { color: i === 1 ? shade(color, 0.05) : color });
  b.block(-0.8, 1.5, 0, length * 0.55, 1.7, 2.6, { color: cabin });
  b.block(-0.8, 3.2, 0, length * 0.58, 0.25, 3, { color: shade(cabin, -0.1) });
  for (let i = 0; i < 4; i++) for (const z of [-1.32, 1.32]) b.block(-3.4 + i * 1.8, 1.9, z, 1, 0.9, 0.1, { color: PALETTE.warmLight, finish: 'window', bevel: 0.001 });
  b.round(-length * 0.22, 3.4, 0, 0.25, 1, { color: 0x2a2e33, segments: 8 });
  for (let i = 0; i < 3; i++) b.round(length * 0.26 + i * 0.9, 1.5, (i % 2) - 0.5, 0.35, 0.7, { color: [0xe0483a, 0xf2c230, 0x4f9a3e][i], segments: 8 });
  b.mark('snow', -0.8, 3.47, 0, length * 0.56, 2.8);
}
function fountain(b: CityBatch, x: number, z: number, stone: number): void {
  b.round(x, 0, z, 4.4, 1, { color: stone, segments: 24 });
  b.round(x, 1, z, 3.9, 0.06, { color: 0x4fa3c4, segments: 24 });
  b.round(x, 1, z, 0.7, 2, { color: stone, segments: 12 });
  b.round(x, 3, z, 0.9, 0.5, { color: stone, rTop: 2.2, segments: 16 });
  b.round(x, 3.5, z, 2, 0.06, { color: 0x4fa3c4, segments: 16 });
  b.round(x, 3.5, z, 0.3, 1.3, { color: stone, segments: 8 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let k = 0; k < 4; k++) b.sphere(x + Math.cos(a) * (0.6 + k * 0.55), 4.9 - k * k * 0.28, z + Math.sin(a) * (0.6 + k * 0.55), 0.14, { color: 0xcfeefa });
  }
}
function lowWall(b: CityBatch, x: number, z: number, w: number, color: number): void {
  b.at(x, -1.2, z, 0, () => { brickWall(b, { w, h: 2.4, color }); b.block(0, 2.4, -0.4, w + 0.4, 0.35, 1.3, { color: shade(color, 0.12) }); });
}

const BUILDERS: ((b: CityBatch, t: Theme, rand: Rand) => void)[] = [
  function park(b, _t, rand) {
    lawn(b, 0, 0, 64, 22);
    for (let i = 0; i < 20; i++) b.block(-28 + i * 2.1, 0.02, Math.sin(i * 0.45) * 4 - 1, 2.3, 0.22, 2.6, { color: pick([0xc9b48a, 0xbfa97e, 0xd2bf98], rand()), rot: [0, Math.cos(i * 0.45) * -0.6, 0] });
    b.at(-15, 0.2, -5.2, 0.35, () => {
      for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) b.block(-2.5 + i, 0, -2 + k, 1, 0.12, 1, { color: (i + k) % 2 ? 0xc8322b : 0xf3f1ea });
      b.block(1.4, 0.12, -1, 1.6, 0.9, 1.1, { color: 0xb58a52 }); b.block(1.4, 1.02, -1, 1.7, 0.16, 1.2, { color: 0x8a6438 });
      b.round(-0.6, 0.12, 0.5, 0.55, 0.12, { color: PALETTE.white }); b.sphere(-0.6, 0.44, 0.5, 0.26, { color: 0xe0483a }); b.round(0.4, 0.12, 1, 0.22, 0.9, { color: 0x2f5a41, segments: 8 });
    });
    for (const [x, z, r] of [[-26, 7, 0], [-6, 7, 0], [12, -7, Math.PI]] as const) b.at(x, 0, z, r + Math.PI, () => bench(b));
    b.at(18, 0, 3, 0, () => {
      b.block(0, -0.02, 0, 16, 0.16, 11, { color: 0xd9c48a });
      for (const x of [-6, 0]) { b.block(x, 0, 0, 0.35, 6, 0.35, { color: 0xc8322b, rot: [0.25, 0, 0] }); b.block(x, 0, 0, 0.35, 6, 0.35, { color: 0xc8322b, rot: [-0.25, 0, 0] }); }
      b.block(-3, 5.6, 0, 6.4, 0.35, 0.35, { color: 0xe0a030 });
      for (const x of [-4.4, -1.6]) { for (const s of [-0.5, 0.5]) b.flat(x + s, 1.7, 0, 0.08, 4, 0.08, { color: 0x2a2e33 }); b.block(x, 1.5, 0, 1.3, 0.2, 0.8, { color: 0x3f88a5 }); }
      b.block(4.6, 0, -2.6, 2, 4, 2, { color: 0xe0a030 }); b.block(4.6, 4, -2.6, 2.4, 0.4, 2.4, { color: 0xc8322b }); b.block(4.6, 0.3, 1, 1.6, 0.2, 6, { color: 0x3f88a5, rot: [0.68, 0, 0] });
    });
    for (const [x, z, r] of [[-30, -8, 1.8], [-20, 8.5, 1.5], [3, -8.5, 1.9], [29, -8, 2], [28, 8.5, 1.6]]) bush(b, x, z, r, PALETTE.leafSpring, rand);
    flowerBed(b, -7, -8, 6, 3, [0xe0483a, 0xf2c230, 0xf3f1ea], rand);
    for (const [x, z] of [[-29, 2], [-21, 1.5], [-3, 3], [5, 6.5], [30, 0], [8, -3]]) b.mark('tree', x, 0, z, 11, 3.4);
    for (const x of [-11, 9.5, 31]) b.mark('cypress', x, 0, 9, 13, 1.6);
  },
  function canal(b, t, rand) {
    water(b, 0, 0, 64, 14, 0x2f6f86, rand);
    for (const z of [-9, 9]) plaza(b, 0, z, 64, 4, t.pavement, rand, 2);
    lowWall(b, 0, 7.3, 64, 0x8f3b32); b.at(0, 0, 0, Math.PI, () => lowWall(b, 0, 7.3, 64, 0x8f3b32));
    b.at(-14, -0.9, -2.6, 0.03, () => boat(b, 0x24382f, 0xc8322b)); b.at(8, -0.9, 3, -0.03, () => boat(b, 0x27324a, 0xe0a030)); b.at(26, -0.9, -3, 0, () => boat(b, 0x7c3b2c, 0x3f7a74, 11));
    b.at(-26, 0, 0, 0, () => {
      for (let i = 0; i < 16; i++) { const z = -8 + (i + 0.5), y = Math.cos((z / 8) * 1.35) * 3.4 - 0.7; b.block(0, y, z, 5, 0.6, 1.05, { color: shade(0x9b8674, i % 2 ? 0.02 : -0.02) }); for (const s of [-2.4, 2.4]) { b.block(s, y + 0.6, z, 0.4, 1.6, 0.25, { color: PALETTE.white }); b.block(s, y + 2.1, z, 0.5, 0.25, 1.1, { color: PALETTE.white }); } }
    });
    for (const x of [-18, -4, 10, 24]) { b.mark('tree', x, 0, 9.4, 11, 3); b.at(x + 5, 0, -9.4, Math.PI, () => bench(b)); }
    for (const x of [-9, 3, 17]) b.at(x, 0, -9.6, 0, () => planter(b, rand, 0x24382f));
  },
  function teaGarden(b, _t, rand) {
    b.block(0, -0.4, 0, 64, 0.4, 22, { color: 0xb9b2a2, finish: 'matte' });
    for (let i = 0; i < 9; i++) b.block(-20, 0, -8.5 + i * 2, 20, 0.14, 0.7, { color: 0xcac3b3 });
    lawn(b, 20, 0, 24, 22, 0x5a8f45);
    water(b, 2, 0, 16, 12, 0x2a6f72, rand, -0.35);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; b.sphere(2 + Math.cos(a) * 9, 0.1, Math.sin(a) * 6.8, 0.8 + rand() * 0.4, { color: pick([0x7d7a74, 0x8a867e, 0x6a6862], rand()), faceted: true }); }
    b.at(2, 0, 0, Math.PI / 2, () => { for (let i = 0; i < 14; i++) { const z = -7.6 + i * 1.17, y = Math.cos((z / 8) * 1.4) * 2.4; b.block(0, y, z, 3.2, 0.35, 1.2, { color: 0xc8322b }); for (const s of [-1.5, 1.5]) { b.block(s, y + 0.3, z, 0.25, 1.4, 0.25, { color: 0xc8322b }); b.block(s, y + 1.6, z, 0.35, 0.25, 1.25, { color: 0x2a2320 }); } } });
    b.at(-28, 0, -7, 0, () => { for (const x of [-3, 3]) { b.round(x, 0, 0, 0.6, 9, { color: 0xd8432f, segments: 12 }); b.round(x, 0, 0, 0.75, 0.9, { color: 0x2a2320 }); } b.block(0, 6.8, 0, 8, 0.6, 0.6, { color: 0xd8432f }); b.block(0, 8.6, 0, 10, 0.8, 1, { color: 0xd8432f }); b.block(0, 9.4, 0, 11, 0.5, 1.4, { color: 0x2a2320 }); b.mark('snow', 0, 9.92, 0, 10.8, 1.3); });
    for (const [x, z] of [[-22, -8.5], [-12, 8], [12, -8.5], [13, 8.5], [29, -8]]) b.at(x, 0, z, 0, () => stoneLantern(b));
    for (const [x, z] of [[-20, 1.6], [-16, -3], [-24, 5]]) b.sphere(x, 0.5, z, 1.5, { color: 0x6a6862, faceted: true });
    for (const [x, z] of [[-29, 7], [18, 5], [26, 6], [22, -6], [30, -1]]) b.mark('tree', x, 0, z, 9.5, 3);
    for (const [x, z] of [[15, -4], [28, 2]]) bush(b, x, z, 1.7, PALETTE.cypress, rand);
  },
  function campus(b, _t, rand) {
    lawn(b, 0, 0, 64, 22);
    for (const [x, z, w, d] of [[0, 0, 64, 3], [-12, 0, 3, 22], [14, 0, 3, 22]]) b.block(x, 0, z, w, 0.2, d, { color: 0xc4b898 });
    b.at(1, 0, 0, 0, () => { b.round(0, 0, 0, 3.6, 0.5, { color: 0xb3a88f, segments: 20 }); b.block(0, 0.5, 0, 2.4, 2.6, 2.4, { color: 0xcabfa8 }); b.block(0, 3.1, 0, 2.8, 0.4, 2.8, { color: 0xb8ad96 }); b.block(0, 3.5, 0, 1.1, 1.8, 0.8, { color: 0x4f7a68 }); b.round(0, 5.3, 0, 0.55, 1, { color: 0x4f7a68 }); b.block(0.8, 4.2, 0.4, 0.8, 0.9, 0.2, { color: 0x4f7a68 }); });
    b.at(26, 0, 5, 0, () => {
      brickWall(b, { w: 5, h: 15.2, color: 0x8b4a38 }); for (const [x, r] of [[2.5, Math.PI / 2], [-2.5, -Math.PI / 2]]) b.at(x, 0, -2.5, r, () => brickWall(b, { w: 5, h: 15.2, color: 0x8b4a38 })); b.at(0, 0, -5, Math.PI, () => brickWall(b, { w: 5, h: 15.2, color: 0x8b4a38 }));
      b.block(0, 15.2, -2.5, 6, 0.6, 6, { color: 0xcabfa8 }); b.block(0, 15.8, -2.5, 4.6, 4, 4.6, { color: 0xcabfa8 });
      for (let i = 0; i < 4; i++) b.at(0, 0, -2.5, (i * Math.PI) / 2, () => { b.round(0, 17.8, 2.3, 1.5, 0.2, { color: 0xfff4da, finish: 'lamp', rot: [Math.PI / 2, 0, 0], segments: 20 }); b.block(0, 17.8, 2.54, 0.16, 1.1, 0.06, { color: 0x1a1512 }); b.block(0.3, 17.72, 2.54, 0.7, 0.16, 0.06, { color: 0x1a1512 }); });
      b.round(0, 19.8, -2.5, 3.6, 4.4, { color: 0x4f6a5c, rTop: 0.1, segments: 4, flat: true, rot: [0, Math.PI / 4, 0] }); b.sphere(0, 24.3, -2.5, 0.4, { color: PALETTE.gold, finish: 'metal' });
    });
    for (const [x, z, r] of [[-6, 2.8, Math.PI], [8, 2.8, Math.PI], [-20, -2.8, 0], [20, -2.8, 0]] as const) b.at(x, 0, z, r, () => bench(b));
    for (const [x, z] of [[-28, 6], [-20, 7], [-27, -7], [-6, -7], [8, 8], [20, -7], [-4, 8]]) b.mark('tree', x, 0, z, 12, 3.6);
    b.at(-19, 0, -7, 0.3, () => { b.block(0, 0.02, 0, 5, 0.1, 4, { color: 0x3f6f8c }); for (let i = 0; i < 4; i++) b.block(-1 + i * 0.1, 0.12 + i * 0.3, 0.4, 1.2, 0.3, 0.9, { color: [0xc8322b, 0xe0a030, 0x4b7f52, 0xf3f1ea][i], rot: [0, i * 0.3, 0] }); });
  },
  function market(b, t, rand) {
    plaza(b, 0, 0, 64, 22, t.pavement, rand, 2);
    for (let i = 0; i < 10; i++) b.at(-26 + (i % 5) * 9.5, 0, i < 5 ? -5.5 : 5.5, i < 5 ? 0 : Math.PI, () => stall(b, rand, t.awnings[i % t.awnings.length]));
    fountain(b, 25.5, 0, 0xc9bda4);
    for (const x of [-31, 20]) b.mark('tree', x, 0, 0, 11, 3.2);
    for (let i = 0; i < 8; i++) { const x = -28 + i * 6; b.round(x, 0, (rand() - 0.5) * 3, 0.7, 0.9, { color: 0xb58a52, rTop: 0.85, segments: 8, flat: true }); }
  },
  function quay(b, t, rand) {
    water(b, 0, 2.5, 64, 17, 0x285f7c, rand);
    plaza(b, 0, -9, 64, 4, t.pavement, rand, 2);
    lowWall(b, 0, -6.4, 64, 0x7a7f84);
    for (let i = 0; i < 9; i++) { b.block(12, 0, -5.5 + i * 1.7, 4, 0.3, 1.5, { color: shade(PALETTE.wood, (i % 3) * 0.03) }); if (i % 3 === 0) for (const x of [10, 14]) b.round(x, -1.4, -5.5 + i * 1.7, 0.35, 2.8, { color: 0x4a3020, segments: 8 }); }
    b.at(-8, -0.9, 3, 0.05, () => { boat(b, 0xa8442f, PALETTE.white, 18); b.block(1, 3.4, 0, 0.35, 7, 0.35, { color: PALETTE.white }); b.block(3.4, 5.4, 0, 5, 0.25, 0.25, { color: PALETTE.white, rot: [0, 0, 0.4] }); });
    b.at(21, -0.9, 0.5, 0, () => boat(b, 0x2f6f9f, PALETTE.cream, 11));
    b.at(27, 0, -8, 0, () => { const c = 0xe0a030; for (const x of [-2, 2]) for (const z of [-1.6, 1.6]) b.block(x, 0, z, 0.6, 9, 0.6, { color: c }); b.block(0, 9, 0, 5.4, 0.8, 4.2, { color: c }); b.block(0, 9.8, -0.4, 2.8, 2.6, 2.6, { color: c }); b.block(0, 10.4, 0.94, 2, 1.4, 0.1, { color: PALETTE.warmLight, finish: 'window' }); for (let i = 0; i < 9; i++) b.block(0, 12 + i * 0.5, 1 + i * 1.6, 0.9, 0.5, 1.7, { color: i % 2 ? c : shade(c, -0.06), rot: [-0.3, 0, 0] }); b.flat(0, 8, 14.4, 0.1, 8.2, 0.1, { color: 0x2a2e33 }); b.block(0, 5.8, 14.4, 3.6, 2.2, 2, { color: 0x3f7a74 }); });
    for (const [x, y, c] of [[-28, 0, 0xc8322b], [-21, 0, 0x2f6f9f], [-24.5, 2.8, 0xe0a030]]) { b.block(x, y, -9, 6.4, 2.8, 3, { color: c }); for (let i = 0; i < 7; i++) b.block(x - 2.7 + i * 0.9, y + 0.2, -7.46, 0.4, 2.4, 0.12, { color: shade(c, -0.05) }); b.mark('snow', x, y + 2.82, -9, 6.2, 2.8); }
  },
  function theatrePlaza(b, t, rand) {
    plaza(b, 0, 0, 64, 22, t.pavement, rand);
    b.at(-14, 0, 2, 0, () => {
      b.block(0, 0, 0, 18, 1.6, 10, { color: 0x2a2320 }); b.block(0, 1.6, 0, 18.4, 0.25, 10.4, { color: PALETTE.wood });
      for (const x of [-8.6, 8.6]) b.block(x, 1.8, 3.8, 0.9, 8, 0.9, { color: PALETTE.gold }); b.block(0, 9.8, 3.8, 18.6, 1.2, 1.4, { color: PALETTE.gold }); brickSign(b, 'ENCORE', 0, 10.9, 3.6, { height: 2.2, color: 0xffd27a, finish: 'neon' });
      for (let i = 0; i < 14; i++) if (i < 4 || i > 9) b.round(-7.8 + i * 1.2, 1.8, 3.6, 0.62, 8, { color: i % 2 ? t.accent : shade(t.accent, -0.06), segments: 8 });
      b.at(0, 0, 0, Math.PI, () => { for (let i = 0; i < 9; i++) b.sphere(-8 + i * 2, 1.7, 5.3, 0.3, { color: 0xffd27a, finish: 'lamp' }); });
    });
    fountain(b, 12, 0, 0x8a8496);
    for (const x of [21, 26, 31]) b.at(x, 0, -4, 0, () => { b.block(0, 0, 0, 1.6, 0.6, 1.6, { color: 0x1f1b26 }); b.round(0, 0.8, 0, 0.7, 1.6, { color: 0x1f1b26, rTop: 0.9, rot: [0.4, 0, 0] }); b.round(0, 2.3, 0.6, 0.8, 0.1, { color: 0xfff2d6, finish: 'lamp', rot: [0.4, 0, 0] }); });
    for (const x of [-30, 2, 21, 31]) b.mark('cypress', x, 0, 8, 13, 1.7);
    for (const x of [3, 21]) b.at(x, 0, -7, 0, () => bench(b));
  },
  function gardens(b, _t, rand) {
    lawn(b, 0, 0, 64, 22, 0x6aa84f);
    for (const [x, z, w, d] of [[0, 0, 64, 2.6], [-8, 0, 2.6, 22], [14, 0, 2.6, 22]]) b.block(x, 0, z, w, 0.18, d, { color: 0xe0d2b8 });
    fountain(b, 3, 0, 0xe6dcc8);
    for (const [x, z] of [[-26, -6], [-17, -6], [-26, 6], [-17, 6], [8.5, -7.5], [-2.5, -7.5]]) flowerBed(b, x, z, 7, 4, pick([[0xe58fa5, 0xf3f1ea], [0xd96ba0, 0xf2c230], [0x8f6bc0, 0xf3b6c8]], rand()), rand);
    b.at(24, 0, 3, 0, () => {
      b.block(0, 0, 0, 14, 1.2, 11, { color: 0xe6dcc8 });
      for (let i = 0; i <= 7; i++) for (const z of [-5.4, 5.4]) b.block(-7 + i * 2, 1.2, z, 0.25, 4.4, 0.25, { color: PALETTE.white });
      for (const z of [-5.4, 5.4]) b.block(0, 1.2, z, 13.8, 4.2, 0.08, { color: 0xcfeefa, finish: 'glass' });
      for (const s of [1, -1]) { b.block(0, 6.7, s * 2.7, 14, 0.1, 6.1, { color: 0xcfeefa, finish: 'glass', rot: [s * 0.45, 0, 0] }); for (let i = 0; i <= 7; i++) b.block(-7 + i * 2, 6.7, s * 2.75, 0.2, 0.2, 6.2, { color: PALETTE.white, rot: [s * 0.45, 0, 0] }); }
      b.block(0, 8, 0, 14.4, 0.4, 0.5, { color: PALETTE.white });
      for (let i = 0; i < 5; i++) bush(b, -5 + i * 2.5, i % 2 ? 2 : -2, 1.6, PALETTE.leafSpring, rand);
    });
    for (const z of [-9, -4.5, 4.5, 9]) b.at(-8, 0, z, 0, () => { for (const x of [-1.8, 1.8]) b.block(x, 0, 0, 0.3, 5.4, 0.3, { color: PALETTE.white }); for (let i = 0; i < 13; i++) { const a = (i / 12) * Math.PI; b.leaf(Math.cos(a) * 1.8, 5.2 + Math.sin(a) * 1.4, 0, 1.3, { color: i % 3 ? 0x6cb04a : 0xe58fa5, rot: [-0.6, i, 0] }); } });
    for (const [x, z] of [[-30, 0], [10, 8], [-3, 8.5], [31, -8]]) b.mark('tree', x, 0, z, 9.5, 3.2);
  },
  function station(b, t, rand) {
    plaza(b, 0, -5, 64, 12, t.pavement, rand);
    b.block(0, -0.4, 6, 64, 0.4, 10, { color: 0x6a6459, finish: 'matte' });
    for (const x of [-20, 0, 20]) b.at(x, 0, 3, Math.PI, () => { b.block(0, 0, 0, 14, 0.9, 4, { color: 0x92908a }); for (const s of [-5, 5]) b.block(s, 0.9, 0, 0.5, 6, 0.5, { color: 0x3b5260 }); b.block(0, 6.9, 0, 15, 0.4, 5, { color: 0xe07b2c }); b.block(0, 6.78, 0.6, 12, 0.12, 0.6, { color: PALETTE.lampLight, finish: 'lamp' }); b.at(0, 0.9, -0.6, 0, () => bench(b)); b.mark('snow', 0, 7.32, 0, 14.6, 4.8); b.mark('pool', 0, 0.06, 4, 14, 8); });
    b.at(29, 0, -6, 0, () => { b.round(0, 0, 0, 0.9, 0.6, { color: 0x2a2e33 }); b.round(0, 0.6, 0, 0.3, 8, { color: 0x2a2e33 }); for (const r of [0, Math.PI]) b.at(0, 0, 0, r, () => { b.round(0, 9.8, 0.35, 1.5, 0.3, { color: 0x2a2e33, rot: [Math.PI / 2, 0, 0], segments: 20 }); b.round(0, 9.8, 0.6, 1.25, 0.12, { color: 0xfff4da, finish: 'lamp', rot: [Math.PI / 2, 0, 0], segments: 20 }); b.block(0, 9.8, 0.76, 0.14, 0.9, 0.05, { color: 0x1a1512 }); }); });
    for (const x of [-30, -10, 10]) b.mark('tree', x, 0, -6, 10, 3);
    for (const x of [-16, 4, 20]) b.at(x, 0, -7, 0, () => planter(b, rand, 0x3b5260));
  },
  function skylinePlaza(b, t, rand) {
    plaza(b, 0, 0, 64, 22, t.pavement, rand);
    b.block(-14, 0, 0, 26, 0.7, 9, { color: 0xd5d9db }); water(b, -14, 0, 24, 8, 0x4fa3b4, rand, 0.55);
    for (let i = 0; i < 6; i++) b.block(-24 + i * 4, 0.6, 0, 2.4, 0.3, 2.4, { color: 0x3d4c5c });
    b.at(12, 0, 0, 0, () => { b.round(0, 0, 0, 4.6, 0.8, { color: 0x3d4c5c, segments: 24 }); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; b.block(Math.cos(a) * 2.6, 4 + Math.sin(a) * 2.6, 0, 1.4, 1.3, 1.6, { color: i % 2 ? t.accent : PALETTE.steel, finish: i % 2 ? 'gloss' : 'metal', rot: [0, i * 0.22, a + Math.PI / 2] }); } });
    for (const x of [21, 28]) for (const z of [-7, 0, 7]) { b.block(x, 0, z, 4, 1.2, 4, { color: PALETTE.white }); bush(b, x, z, 1.9, PALETTE.cypress, rand); b.block(x, 0.05, z + 2.06, 3.6, 0.16, 0.1, { color: t.accent, finish: 'lamp' }); }
    for (const x of [-30, -21, -12, -3, 5]) b.mark('cypress', x, 0, 8, 12, 1.5);
    for (const x of [-20, -8]) b.at(x, 0, -7, 0, () => bench(b));
  },
];
export function feature(b: CityBatch, t: Theme, rand: Rand): void {
  b.at(FEATURE.x, 0, FEATURE.z, 0, () => BUILDERS[t.id - 1](b, t, rand));
}
/** Raised railway behind the plaza of Station Quarter. Rail top is y = VIADUCT.y. */
export const VIADUCT = { z: 57, y: 13 } as const;
export function viaduct(b: CityBatch): void {
  const color = 0x7d3b2f;
  b.at(0, 0, VIADUCT.z - 2.6, Math.PI, () => {
    for (let i = -5; i <= 5; i++) {
      const x = i * 12;
      b.at(x + 6, 0, 0, 0, () => { brickWall(b, { w: 3, h: 11.2, color, depth: 1 }); b.block(0, 0, -3, 3, 11.2, 5, { color: shade(color, -0.06) }); b.block(0, 7, 0.1, 3.4, 0.5, 0.7, { color: 0xcabfa8 }); });
      for (let k = 0; k < 9; k++) { const a = ((k + 0.5) / 9) * Math.PI; b.block(x + Math.cos(a) * 4.7, 6.6 + Math.sin(a) * 4, -2.6, 1.7, 0.9, 5.4, { color: shade(color, k % 2 ? 0.05 : 0), rot: [0, 0, a + Math.PI / 2] }); }
      for (const s of [-1, 1]) b.block(x + s * 3.8, 9.8, -2.6, 2.4, 1.4, 5, { color: shade(color, -0.03) });
    }
    b.block(0, 11.2, -2.6, 132, 1.2, 6.4, { color: 0x8a857a });
    for (const z of [0.4, -5.6]) b.at(0, 12.4, z, 0, () => { b.block(0, 0, 0, 132, 0.9, 0.4, { color: shade(color, 0.03) }); b.block(0, 0.9, 0, 132, 0.25, 0.7, { color: 0xcabfa8 }); });
    for (let i = -32; i <= 32; i++) b.block(i * 2, 12.4, -2.6, 0.7, 0.2, 3.4, { color: 0x4a3020 });
    for (const z of [-3.6, -1.6]) b.block(0, 12.6, z, 132, 0.25, 0.25, { color: PALETTE.steel, finish: 'metal' });
  });
}
