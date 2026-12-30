/** Ten neighbourhoods. Each owns the strip behind its lots (z -11.1 to -6.9) and its own lane; the lots themselves stay clear so that every site can be read and clicked. */
import { PALETTE, shade } from '../../bricks';
import { DISTRICTS } from '../../data';
import { makeRandom, pick } from '../../rng';
import { districtCenter, LOT } from './layout';
import type { MapBatch } from './mapBatch';
import { bicycleRack, house, type HouseOptions, lamp, nameBoard, pane, parasol, palmTree, stripes, tree } from './props';

const BACK = -9.1;
type Dress = (b: MapBatch, walls: number[], accent: number) => void;
const WHITE = PALETTE.white;

function row(b: MapBatch, from: number, to: number, seed: number, make: (i: number, rand: () => number) => Omit<HouseOptions, 'w' | 'd' | 'seed'> & { w: number }): void {
  const rand = makeRandom(seed);
  for (let x = from, i = 0; i < 20; i++) {
    const o = make(i, rand), w = Math.min(o.w, to - x);
    if (w < 1.8) return;
    house(b, x + w / 2, BACK + (rand() - 0.5) * 0.3, { ...o, w, d: 3.7, seed: seed * 31 + i });
    x += w + 0.06;
  }
}
const DRESS: Record<number, Dress> = {
  1(b, walls, accent) {
    row(b, -13.4, 6.2, 11, (i, r) => ({ w: 2.7 + (i % 3) * 0.4, storeys: 3 + (i % 2), color: walls[i % walls.length], roof: i % 3 === 1 ? 'mansard' : 'flat', awning: r() < 0.75 ? [pick([accent, PALETTE.darkGreen, 0x2b4a66], r()), WHITE] : null }));
    b.as('grass', () => { b.pattern('studs', 10, 0, BACK, 6.8, 0.32, 4, PALETTE.grass); });
    for (const [x, z, k] of [[7.6, -10, 1], [10, -10.4, 2], [12.6, -9.8, 3], [12.4, -7.8, 4]]) tree(b, x, z, k, { blossom: k % 2 === 0 });
    b.block(9.6, 0.32, -8.2, 1.8, 0.07, 1.3, { color: 0xd8432f });
    for (let i = 0; i < 3; i++) b.block(9.1 + i * 0.5, 0.39, -8.2, 0.2, 0.02, 1.3, { color: WHITE });
    parasol(b, 7.6, -7.8, [0xe0a030, WHITE]);
  },
  2(b, walls, accent) {
    row(b, -13.4, 13.4, 22, (i, r) => ({ w: 2.1 + (i % 3) * 0.15, storeys: 3 + ((i * 7) % 3 === 0 ? 1 : 0), color: walls[i % walls.length], roof: i % 2 ? 'gable' : 'flat', roofColor: 0x9a4a35, columns: 2, awning: r() < 0.5 ? [accent, WHITE] : null }));
  },
  3(b, walls, accent) {
    row(b, -13.4, 13.4, 33, (i) => ({ w: 3.6 + (i % 2) * 0.7, storeys: 2 + (i % 3 === 1 ? 1 : 0), color: walls[i % walls.length], roof: i % 3 === 2 ? 'gable' : 'pagoda', roofColor: i % 2 ? 0x33403f : 0x5a2b26, awning: i % 2 ? [accent, 0xf0d9a8] : null, frame: 0xd9b27a }));
    for (let i = 0; i < 15; i++) lantern(b, -12.6 + i * 1.8, 2.15 - Math.abs(((i % 5) - 2) * -0.12), 0, accent);
    for (const x of [-13.2, -4.4, 4.4, 13.2]) b.block(x, 0, 0, 0.14, 2.7, 0.14, { color: 0x5a2b26 });
    for (const x of [-8.8, 0, 8.8]) b.block(x, 2.6, 0, 8.8, 0.05, 0.05, { color: 0x2a2020 });
  },
  4(b, walls, accent) {
    // Library with a portico, then a clock tower.
    b.pattern('brick', -7.4, 0, BACK, 9.4, 3.2, 3.8, walls[0]);
    b.block(-7.4, 3.2, BACK, 9.8, 0.3, 4.2, { color: PALETTE.cream });
    for (const s of [0, 1]) b.block(-7.4, s * 0.3, BACK + 2.4 - s * 0.25, 5 - s * 0.4, 0.3, 1.2 - s * 0.4, { color: PALETTE.cream });
    for (let i = 0; i < 5; i++) b.round(-9.4 + i, 0.5, BACK + 2.2, 0.22, 2.5, { color: WHITE, segments: 16 });
    b.at(-7.4, 3.4, BACK + 1, -Math.PI / 2, () => { b.slope(0, 0, 1.2, 2.6, 1.1, 2.4, { color: PALETTE.cream }); });
    b.at(-7.4, 3.4, BACK + 1, Math.PI / 2, () => { b.slope(0, 0, 1.2, 2.6, 1.1, 2.4, { color: PALETTE.cream }); });
    b.round(-7.4, 3.5, BACK - 0.9, 1.3, 0.8, { color: PALETTE.cream });
    b.sphere(-7.4, 4.3, BACK - 0.9, 1.2, { color: accent });
    for (const x of [-11.2, -3.6]) for (const y of [0.6, 2]) pane(b, x, y, BACK + 1.9, 0.7, 0.9, WHITE, 0);
    b.pattern('brick', -0.6, 0, BACK, 2.2, 6.2, 2.2, walls[3]);
    b.block(-0.6, 6.2, BACK, 2.6, 0.25, 2.6, { color: PALETTE.cream });
    b.round(-0.6, 5.1, BACK + 1.02, 0.75, 0.2, { color: WHITE, rot: [Math.PI / 2, 0, 0] });
    b.block(-0.6, 5.1, BACK + 1.24, 0.08, 0.5, 0.06, { color: 0x202326 });
    b.block(-0.42, 5.06, BACK + 1.24, 0.4, 0.08, 0.06, { color: 0x202326 });
    b.round(-0.6, 6.45, BACK, 1.5, 2, { color: accent, rTop: 0.02, segments: 8, flat: true });
    row(b, 1.6, 8.6, 44, (i) => ({ w: 3.5, storeys: 2 + (i % 2), color: walls[2 + i], roof: 'mansard', roofColor: 0x50606a }));
    b.as('grass', () => { b.pattern('studs', 11.1, 0, BACK, 4.6, 0.3, 4, PALETTE.grass); });
    tree(b, 10, -10, 41); tree(b, 12.4, -9.4, 42); tree(b, 11, -7.8, 43);
    bicycleRack(b, 2.6, -6.9); bicycleRack(b, -3.4, -6.9);
  },
  5(b, walls, accent) {
    row(b, -13.4, -5.4, 55, (i) => ({ w: 4, storeys: 3 - (i % 2), color: walls[i], roof: 'flat', awning: [PALETTE.darkGreen, WHITE] }));
    // Glass-roofed market hall with stalls spilling out.
    b.pattern('brick', 0, 0, BACK - 0.5, 9.4, 2.4, 3, walls[3]);
    for (const s of [0, Math.PI]) b.at(0, 2.4, BACK - 0.5, s, () => { b.slope(0, 0, 0.8, 9.8, 1.5, 1.7, { color: 0x7fb7ac }); });
    for (let i = 0; i < 9; i++) b.block(-4.4 + i * 1.1, 2.4, BACK - 0.5, 0.1, 1.56, 1.6, { color: WHITE });
    for (let i = 0; i < 5; i++) pane(b, -3.6 + i * 1.8, 0.3, BACK + 1, 1.1, 1.5, WHITE, 0);
    row(b, 5.4, 13.4, 56, (i) => ({ w: 4, storeys: 2 + (i % 2), color: walls[(i + 2) % 5], roof: i ? 'flat' : 'gable', awning: [accent, WHITE] }));
    const goods = [0xd8432f, 0xe0a030, 0x5a9a3a, 0xe07b2c, 0x7a4a8a];
    for (let i = 0; i < 7; i++) stall(b, -4.6 + i * 1.55, -7.3, [pick([accent, 0xd8432f, 0x4b7f52, 0x3f88a5], i / 4 % 1), WHITE], goods, i);
  },
  6(b, walls, accent) {
    for (const [x, w, c] of [[-10.4, 6, 0], [-3.8, 6.4, 1], [3, 6, 4]] as const) {
      house(b, x, BACK, { w, d: 3.8, storeys: 2, color: walls[c], seed: 60 + c, roof: 'saw', roofColor: walls[2], columns: 3 });
    }
    const crate = [accent, 0xd8703a, 0x4b8f6a, 0xd9a93a, 0xa8442f];
    for (let i = 0; i < 9; i++) b.at(8.2 + (i % 3) * 2.1, Math.floor(i / 3) % 2 ? 0.96 : 0, BACK - 0.8 + (i > 5 ? 1.3 : 0), 0, () => {
      b.block(0, 0, 0, 2, 0.94, 1.05, { color: crate[(i * 2) % 5] });
      for (let k = 0; k < 6; k++) b.block(-0.8 + k * 0.32, 0.08, 0.5, 0.1, 0.78, 0.1, { color: shade(crate[(i * 2) % 5], -0.07) });
    });
    b.block(12.8, 0, BACK + 0.4, 0.5, 6.4, 0.5, { color: 0xe0a030 });
    b.block(10.8, 6.2, BACK + 0.4, 6, 0.4, 0.4, { color: 0xe0a030 });
    b.block(12.8, 6.6, BACK + 0.4, 0.3, 1.2, 0.3, { color: 0xe0a030 });
    b.block(13.6, 5.7, BACK + 0.4, 0.8, 0.6, 0.7, { color: 0x3a3d42 });
    b.block(8.6, 3.4, BACK + 0.4, 0.05, 2.9, 0.05, { color: 0x202326 });
  },
  7(b, walls, accent) {
    row(b, -13.4, -4.6, 77, (i) => ({ w: 2.9, storeys: 3 + (i % 2), color: walls[(i + 1) % 5], roof: 'mansard', roofColor: 0x3a3440, awning: [accent, 0xf0d9a8] }));
    b.pattern('brick', 0, 0, BACK - 0.2, 8.4, 4.8, 3.6, walls[0]);
    b.block(0, 4.8, BACK - 0.2, 8.8, 0.3, 4, { color: PALETTE.gold });
    b.block(0, 1.5, BACK + 2, 7, 0.95, 1.5, { color: 0x241a26 });
    for (let i = 0; i < 12; i++) b.block(-3.2 + i * 0.58, 1.4, BACK + 2.78, 0.2, 0.2, 0.1, { color: PALETTE.lampLight, finish: 'neon' });
    b.block(0, 1.72, BACK + 2.78, 5.6, 0.5, 0.06, { color: WHITE, finish: 'neon' });
    b.block(0, 2.6, BACK + 1.7, 1, 4.2, 0.4, { color: accent });
    for (let i = 0; i < 5; i++) b.block(0, 2.9 + i * 0.75, BACK + 1.94, 0.5, 0.45, 0.08, { color: i % 2 ? PALETTE.lampLight : 0xff7aa0, finish: 'neon' });
    for (const s of [-1, 1]) for (const y of [2.8]) pane(b, s * 2.6, y, BACK + 1.62, 1.3, 1.4, PALETTE.gold, 0);
    row(b, 4.6, 13.4, 78, (i) => ({ w: 2.9, storeys: 4 - (i % 2), color: walls[(i + 2) % 5], roof: i === 1 ? 'mansard' : 'flat', awning: [0x4a3f66, 0xf0d9a8] }));
  },
  8(b, walls, accent) {
    row(b, -13.4, 13.4, 88, (i) => ({ w: 3 + (i % 2) * 0.5, storeys: 2 + ((i + 1) % 2), color: walls[i % 5], roof: i % 2 ? 'gable' : 'mansard', roofColor: i % 2 ? 0xb8705c : 0x7f94a0, awning: i % 3 ? [accent, WHITE] : null, frame: WHITE }));
    const rand = makeRandom(8);
    for (let i = 0; i < 70; i++) {
      const x = -13.2 + rand() * 26.4;
      b.as('leaf', () => { b.leaf(x, 0.3 + rand() * 2.2, BACK + 2, 0.55, { color: 0, rot: [-0.9, rand() * 6.3, 0] }); });
      if (i % 2) b.block(x, 0.4 + rand() * 2.2, BACK + 2.1, 0.2, 0.2, 0.16, { color: pick([0xe58fa5, 0xf3f1ea, 0xd96ba0, 0xf2c230], rand()) });
    }
    for (let i = 0; i < 6; i++) tree(b, -11 + i * 4.4, -11.9, 80 + i, { blossom: true, h: 3 });
  },
  9(b, walls, accent) {
    // Arched station hall, platform and a train behind it.
    b.pattern('brick', 0, 0, BACK + 0.6, 14, 2.6, 2.6, walls[0]);
    b.round(0, 2.6, BACK + 1.9, 2.6, 2.6, { color: 0x9fc4c8, rot: [-Math.PI / 2, 0, 0] });
    b.round(0, 2.6, BACK + 2, 1.05, 0.06, { color: WHITE, rot: [Math.PI / 2, 0, 0] });
    b.block(0, 2.6, BACK + 2.08, 0.1, 0.8, 0.06, { color: 0x202326 });
    for (let i = 0; i < 7; i++) if (i !== 3) pane(b, -5.7 + i * 1.9, 0.3, BACK + 1.9, 1.15, 1.6, PALETTE.cream, 0);
    b.block(0, 0, BACK + 1.9, 2.2, 1.9, 0.2, { color: 0x2f3b42 });
    b.block(0, 2.6, BACK + 0.6, 14.4, 0.26, 3, { color: PALETTE.cream });
    row(b, -13.4, -7.3, 97, (i) => ({ w: 3, storeys: 4 - i, color: walls[(i + 1) % 5], roof: 'flat', awning: [accent, WHITE] }));
    row(b, 7.3, 13.4, 98, (i) => ({ w: 3, storeys: 3 + i, color: walls[(i + 3) % 5], roof: 'flat', awning: [0x3b5260, WHITE] }));
    for (const z of [-11.9, -12.5]) b.block(0, 0.05, z, 27.4, 0.1, 0.1, { color: PALETTE.steel, finish: 'metal' });
    for (let i = 0; i < 3; i++) b.at(-6 + i * 5.6, 0.2, -12.2, 0, () => {
      b.block(0, 0, 0, 5.3, 1.5, 1.2, { color: i === 0 ? accent : PALETTE.cream });
      b.block(0, 0.7, 0, 5.34, 0.46, 1.24, { color: PALETTE.warmLight, finish: 'window' });
      b.block(0, 1.5, 0, 5, 0.16, 1, { color: 0x4a5056 });
    });
  },
  10(b, walls, accent) {
    for (const [x, w, h, c] of [[-11.2, 3.8, 7.6, 0], [-6.8, 3.4, 9.6, 1], [11.2, 3.6, 7.6, 4]] as const) tower(b, x, w, h, walls[c], accent);
    for (const x of [-0.6, 4.6]) twin(b, x);
    b.block(2, 7.4, BACK, 3.6, 0.55, 1.1, { color: 0xc9d4da, finish: 'metal' });
    for (const s of [-1, 1]) b.block(2 + s * 0.75, 5.5, BACK, 0.18, 2.3, 0.18, { color: 0xc9d4da, finish: 'metal', rot: [0, 0, s * 0.62] });
  },
};
/** One of the two towers with the bridge between them: ribbed steel that steps in towards a needle. */
function twin(b: MapBatch, x: number): void {
  let y = 0;
  for (const [r, h] of [[1.75, 9], [1.45, 2.6], [1.15, 1.9], [0.8, 1.4], [0.45, 1.1]]) {
    b.round(x, y, BACK, r, h, { color: 0xb9c6ce, finish: 'metal', segments: 16, flat: true });
    for (let k = 0.45; k < h - 0.1; k += 0.62) b.round(x, y + k, BACK, r + 0.05, 0.24, { color: k % 1.24 < 0.62 ? 0xe9f3f7 : PALETTE.warmLight, finish: 'window', segments: 16, flat: true });
    b.round(x, y + h - 0.12, BACK, r + 0.12, 0.14, { color: 0xdfe8ec, segments: 16 });
    y += h;
  }
  b.round(x, y, BACK, 0.12, 2.6, { color: 0xdfe8ec, rTop: 0.03, finish: 'metal', segments: 8 });
}
export const BOWL_TOWER = { x: -6.8, y: 9.9, z: BACK } as const;
function tower(b: MapBatch, x: number, w: number, h: number, color: number, accent: number): void {
  b.block(x, 0, BACK, w, h, 3.6, { color });
  b.block(x, 0, BACK, w + 0.4, 1.3, 4, { color: shade(color, -0.08) });
  const floors = Math.floor((h - 1.6) / 0.95), n = Math.round(w / 0.85);
  for (let f = 0; f < floors; f++) {
    const y = 1.6 + f * 0.95;
    for (let i = 0; i < n; i++) b.block(x - w / 2 + ((i + 0.5) * w) / n, y, BACK + 1.8, (w / n) * 0.78, 0.68, 0.1, { color: f % 3 ? 0xbfe6ea : PALETTE.warmLight, finish: 'window' });
    for (let i = 0; i < 3; i++) b.block(x + w / 2, y, BACK - 1.1 + i * 1.1, 0.1, 0.68, 0.84, { color: 0xbfe6ea, finish: 'window' });
  }
  b.block(x, h, BACK, w + 0.2, 0.3, 3.8, { color: accent });
  b.studs(x, h + 0.3, BACK, Math.floor(w), 3, { color: accent });
}
function lantern(b: MapBatch, x: number, y: number, z: number, color: number): void {
  b.round(x, y, z, 0.24, 0.36, { color, finish: 'neon', segments: 8 });
  for (const dy of [-0.05, 0.36]) b.round(x, y + dy, z, 0.15, 0.06, { color: 0x2a2020, segments: 8 });
}
function stall(b: MapBatch, x: number, z: number, colors: [number, number], goods: number[], seed: number): void {
  b.at(x, 0, z, 0, () => {
    b.block(0, 0, 0, 1.25, 0.55, 0.7, { color: PALETTE.wood });
    for (let i = 0; i < 4; i++) b.block(-0.42 + i * 0.28, 0.55, 0.1, 0.22, 0.16, 0.42, { color: goods[(i + seed) % goods.length] });
    for (const s of [-0.58, 0.58]) b.block(s, 0, -0.25, 0.07, 1.4, 0.07, { color: PALETTE.cream });
    stripes(b, 0, 1.55, -0.45, 1.4, colors, 1);
  });
}

export function buildDistricts(b: MapBatch): void {
  for (const { id, name, walls, accent } of DISTRICTS) {
    const at = districtCenter(id);
    b.inDistrict(id, () => {
      b.at(at.x, 0, at.z, 0, () => {
        b.pattern('pavers', 0, 0, -0.9, 27.6, 0.1, 20.8, id === 10 ? 0xb9c0c4 : id === 8 ? 0xcfc6b8 : 0xa8a9aa);
        b.block(0, 0.1, 0, 27.6, 0.04, 2.3, { color: 0x4a4e54, finish: 'matte' });
        for (let i = 0; i < 9; i++) b.block(-12 + i * 3, 0.14, 0, 1.3, 0.03, 0.12, { color: WHITE, finish: 'matte' });
        DRESS[id](b, walls, accent);
        for (let i = 0; i < 4; i++) lamp(b, (i - 1.5) * LOT, i % 2 ? 1.2 : -1.2, i % 2 ? Math.PI : 0);
        if (id === 10) palmTree(b, 13.2, 7.4, 2.6);
        else tree(b, 13.1, 7.4, id * 10 + 1, { h: 2, r: 0.8, blossom: id === 8 || id === 1 });
        nameBoard(b, name, 1.2, 8, 1.75, PALETTE.cream, shade(accent, -0.24), 20);
      });
    });
  }
}
