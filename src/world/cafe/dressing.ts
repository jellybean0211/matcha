/** Things that come and go: upgrades, milestones, seasons and opening day. Each is built the first time it is needed. */
import * as THREE from 'three';
import { EMPIRE } from '../../data';
import type { GameState, Season, UpgradeId, WorldView } from '../../contract';
import { BrickBatch, brickSign, cafeTable, chair, cypress, disposeGroup, leafTree, PALETTE, railing } from '../../bricks';
import { buildNeon, buildWindowBoxes, ROOF_HIGH, ROOF_LOW, TOWER } from './exterior';
import { COUNTER, FLOOR_H } from './layout';

const COUNTER_TOP = COUNTER.top;

/** front stays in both views. lid belongs to the shell that the room view lifts off. */
type Place = 'front' | 'lid';
interface Facts { upgrades: readonly UpgradeId[]; branches: number; season: Season; snow: boolean; opening: boolean }
interface Item { place: Place; when(f: Facts): boolean; build(b: BrickBatch): void }
export const TERRACE_SEATS = [{ x: -8.3, z: 3.5, heading: Math.PI / 2 }, { x: -9.8, z: 3.5, heading: -Math.PI / 2 }] as const;

const terraceTable = (b: BrickBatch, x: number, parasol: [number, number] | null) => b.at(x, 0, 3.5, 0, () => cafeTable(b, { top: PALETTE.cream, r: 1.2, leg: PALETTE.black, parasol }));
const terrace = (b: BrickBatch) => {
  terraceTable(b, -6.4, [PALETTE.matcha, PALETTE.black]);
  terraceTable(b, -11.7, [PALETTE.black, PALETTE.cream]);
  terraceTable(b, 8.7, null);
  terraceTable(b, 12, null);
  for (const [x, heading] of [[-8.3, Math.PI / 2], [-9.8, -Math.PI / 2], [10.4, -Math.PI / 2]]) b.at(x, 0, 3.5, heading, () => chair(b, { color: PALETTE.black }));
  for (const [x, length] of [[-9, 9], [10.2, 7]]) b.at(x, 0, 5.8, 0, () => {
    railing(b, { length, h: 1.5, color: PALETTE.black });
    for (const px of [-length / 2, 0, length / 2]) {
      b.block(px, 0, 0, 1, 1, 0.8, { color: PALETTE.blackEdge });
      for (let i = 0; i < 9; i++) b.leaf(px + ((i % 3) - 1) * 0.22, 0.95, 0, 0.75, { color: PALETTE.leafSpring[i % 3], rot: [-0.6 - (i % 2) * 0.4, i * 0.7, 0] });
    }
  });
};
/** These two parasols would hide the door queue from the room view. */
const terraceParasols = (b: BrickBatch) => {
  terraceTable(b, 8.7, [PALETTE.matcha, PALETTE.black]);
  terraceTable(b, 12, [PALETTE.black, PALETTE.cream]);
};
const bulbs = (b: BrickBatch) => {
  const n = 25, colors = [PALETTE.lampLight, PALETTE.matchaPale, 0xffb3a0];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = -13.4 + t * 26.8, sag = Math.abs(Math.sin(t * Math.PI * 3)) * 0.5;
    b.block(x, 9.35 - sag, 1.5, 0.08, 0.28, 0.08, { color: PALETTE.black });
    b.sphere(x, 9.2 - sag, 1.5, 0.2, { color: colors[i % 3], finish: 'neon' });
    if (i < n - 1) {
      const next = Math.abs(Math.sin(((i + 1) / (n - 1)) * Math.PI * 3)) * 0.5, dx = 26.8 / (n - 1), dy = sag - next;
      b.block(x + dx / 2, 9.6 - (sag + next) / 2, 1.5, Math.hypot(dx, dy) + 0.05, 0.06, 0.06, { color: PALETTE.black, rot: [0, 0, Math.atan2(dy, dx)] });
    }
  }
};
/** Lucky cat next to the till. */
const luckyCat = (b: BrickBatch) => b.at(10.4, COUNTER_TOP, -20.4, 0.5, () => {
  const gold = { color: PALETTE.gold, finish: 'metal' as const };
  b.block(0, 0, 0, 0.9, 0.12, 0.7, { color: 0xa82a22 });
  b.round(0, 0.12, 0, 0.36, 0.6, { ...gold, rTop: 0.28, segments: 16 });
  b.sphere(0, 0.92, 0, 0.34, gold);
  for (const s of [-1, 1]) {
    b.round(s * 0.2, 1.15, 0, 0.12, 0.2, { ...gold, rTop: 0, segments: 4 });
    b.sphere(s * 0.12, 0.98, 0.31, 0.045, { color: 0x15110e });
  }
  b.round(0, 0.66, 0, 0.3, 0.08, { color: 0xa82a22, segments: 14 });
  b.round(0.36, 0.7, 0.08, 0.1, 0.55, { ...gold, segments: 10 });
  b.round(0, 0.34, 0.3, 0.16, 0.06, { color: PALETTE.cream, rot: [Math.PI / 2, 0, 0], segments: 14 });
});
const roofGarden = (b: BrickBatch) => {
  const y = ROOF_LOW + 0.6;
  for (const [x, z] of [[12.4, -2.8], [12.4, -13]]) b.at(x, y, z, 0, () => { b.block(0, 0, 0, 1.6, 1, 1.6, { color: PALETTE.blackEdge }); b.at(0, 0.9, 0, 0, () => cypress(b, { h: 6, r: 0.8 })); });
  b.at(9, y, -11, 0, () => { b.block(0, 0, 0, 2.6, 1.1, 2.6, { color: PALETTE.blackEdge }); b.at(0, 0.9, 0, 0, () => leafTree(b, { h: 5.6, r: 2.1, colors: PALETTE.blossom, seed: 4 })); });
  b.at(9.4, y, -5.8, 0.3, () => cafeTable(b, { top: PALETTE.cream, r: 1.2, leg: PALETTE.black, parasol: [PALETTE.matcha, PALETTE.cream] }));
};
const giantBowl = (b: BrickBatch) => b.at(9.4, ROOF_LOW + 0.6, -8.4, 0, () => {
  for (const s of [-1, 1]) for (const k of [-1, 1]) b.block(s * 1.6, 0, k * 1.6, 0.3, 7.4, 0.3, { color: PALETTE.steel, finish: 'metal' });
  b.round(0, 7.2, 0, 1.5, 0.5, { color: PALETTE.black, segments: 24 });
  b.round(0, 7.7, 0, 1.7, 1.2, { color: 0x2c3230, rTop: 2.9, segments: 28 });
  b.round(0, 8.9, 0, 2.9, 1, { color: 0x2c3230, rTop: 3.2, segments: 28 });
  b.round(0, 9.86, 0, 3.26, 0.12, { color: PALETTE.gold, finish: 'metal', segments: 28 });
  b.round(0, 9.95, 0, 2.95, 0.1, { color: PALETTE.matcha, segments: 28 });
  for (let i = 0; i < 22; i++) b.sphere(Math.cos(i * 2.4) * (0.4 + (i / 22) * 2.2), 10.03, Math.sin(i * 2.4) * (0.4 + (i / 22) * 2.2), 0.24, { color: PALETTE.matchaPale });
});
const hundred = (b: BrickBatch) => {
  brickSign(b, '100', TOWER.x + 4.6, ROOF_HIGH + 1.6, -0.6, { height: 2.4, color: 0xffc94a, finish: 'neon', depth: 0.5, legs: { height: 0.4, color: PALETTE.gold } });
  b.block(0, FLOOR_H + 0.32, 0.4, 28.2, 0.16, 1, { color: PALETTE.gold, finish: 'metal' });
  b.block(TOWER.x, ROOF_HIGH + 1.55, 0.4, TOWER.w + 0.8, 0.2, 1.8, { color: PALETTE.gold, finish: 'metal' });
};
const openingDay = (b: BrickBatch) => {
  const colors = [PALETTE.matcha, PALETTE.cream, 0xe86a8a, PALETTE.gold];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = i ? 0.75 : 0, x = s * 4 + Math.cos(a) * r, y = 7.8 + (i % 3) * 0.6, z = 3.4 + Math.sin(a) * r;
    b.sphere(x, y, z, 0.62, { color: colors[i % 4] });
    b.block((x + s * 4) / 2, 1.2, (z + 3.4) / 2, 0.04, y - 1.2, 0.04, { color: PALETTE.cream });
  }
  for (let i = 0; i < 26; i++) b.round(-13 + i * 1.04, 8.9 - Math.abs(Math.sin(i * 0.48)) * 0.5, 2.9, 0.42, 0.06, { color: colors[i % 4], rot: [Math.PI / 2, 0, 0], segments: 3 });
};
const COUNTER_X = -5.6, COUNTER_Z = -20.3;
/** Flags along the two walls that the room view keeps. */
const bunting = (b: BrickBatch) => {
  const colors = [PALETTE.matcha, PALETTE.cream, 0xe86a8a, PALETTE.gold], flags = (n: number, w: number) => {
    for (let i = 0; i < n; i++) b.round(-w / 2 + (i + 0.5) * (w / n), 7.7 - Math.abs(Math.sin((i / n) * Math.PI * 4)) * 0.6, 0.35, 0.5, 0.06, { color: colors[i % 4], rot: [Math.PI / 2, 0, 0], segments: 3 });
  };
  b.at(0, 0, -21, 0, () => flags(26, 26));
  b.at(-13, 0, -11, Math.PI / 2, () => flags(20, 20));
};
const wallNeon = (b: BrickBatch) => b.at(-13, 0, -5.2, Math.PI / 2, () => brickSign(b, 'KURO', 0, 5.9, 0.12, { height: 1.7, color: 0x7ed030, finish: 'neon', depth: 0.2 }));
/** One brick trophy on the wall shelf for every milestone. */
const trophy = (b: BrickBatch, i: number, n: number) => b.at(-12.6, 4.02, -16.6 + i * 0.86, Math.PI / 2, () => {
  const metal = { color: n >= 50 ? PALETTE.gold : n >= 10 ? PALETTE.steel : 0xb87842, finish: 'metal' as const }, h = 0.5 + i * 0.05;
  b.block(0, 0, 0, 0.5, 0.2, 0.5, { color: PALETTE.black });
  b.round(0, 0.2, 0, 0.08, h * 0.5, { ...metal, segments: 8 });
  b.round(0, 0.2 + h * 0.5, 0, 0.14, h * 0.7, { ...metal, rTop: 0.28, segments: 14 });
  b.round(0, 0.2 + h * 1.2, 0, 0.24, 0.02, { color: PALETTE.matcha, segments: 14 });
});
const seasonal: Record<Season, (b: BrickBatch) => void> = {
  spring: (b) => {
    b.round(COUNTER_X, COUNTER_TOP, COUNTER_Z, 0.3, 0.6, { color: PALETTE.blackEdge, rTop: 0.2, segments: 14 });
    for (let i = 0; i < 3; i++) b.block(COUNTER_X + (i - 1) * 0.14, COUNTER_TOP + 0.5, COUNTER_Z, 0.06, 1.1, 0.06, { color: 0x5b4030, rot: [0.1 * i, 0, (1 - i) * 0.35] });
    for (let i = 0; i < 20; i++) b.leaf(COUNTER_X + Math.sin(i * 2.1) * 0.45, COUNTER_TOP + 0.85 + (i % 7) * 0.12, COUNTER_Z + Math.cos(i * 1.7) * 0.22, 0.24, { color: PALETTE.blossom[i % 3], rot: [i, i * 2, 0] });
    for (let i = 0; i < 30; i++) b.leaf(-12 + ((i * 37) % 24), 0.03, 0.6 + ((i * 13) % 6), 0.28, { color: PALETTE.blossom[i % 3], rot: [0, i, 0] });
  },
  summer: (b) => {
    for (const x of [-4.2, 10.6]) b.at(x, 0, 1.2, 0, () => {
      b.round(0, 0, 0, 0.6, 0.9, { color: PALETTE.blackEdge, rTop: 0.7 });
      for (let i = 0; i < 3; i++) {
        const h = 2.4 + i * 0.5, x = (i - 1) * 0.42;
        b.block(x, 0.8, 0, 0.1, h - 0.8, 0.1, { color: 0x4f8a36 });
        b.round(x, h, 0.05, 0.42, 0.1, { color: 0xf2c230, rot: [1.2, 0, 0], segments: 10 });
        b.round(x, h + 0.02, 0.1, 0.2, 0.12, { color: 0x4a2f1c, rot: [1.2, 0, 0], segments: 10 });
        b.leaf(x, h * 0.6, 0, 0.7, { color: 0x4f9a3e, rot: [-0.4, i * 2, 0] });
      }
    });
    b.round(COUNTER_X, COUNTER_TOP, COUNTER_Z, 0.3, 0.9, { color: 0xbfe3ea, finish: 'glass', segments: 16 });
    for (let i = 0; i < 3; i++) b.sphere(COUNTER_X + (i - 1) * 0.12, COUNTER_TOP + 0.2 + i * 0.22, COUNTER_Z, 0.15, { color: i === 1 ? 0xf2d23c : PALETTE.matcha });
  },
  autumn: (b) => {
    const pumpkin = (x: number, y: number, z: number, r: number, color: number) => {
      for (let i = 0; i < 6; i++) b.sphere(x + Math.cos(i * 1.047) * r * 0.4, y + r * 0.62, z + Math.sin(i * 1.047) * r * 0.4, r * 0.66, { color });
      b.block(x, y + r * 1.15, z, r * 0.2, r * 0.4, r * 0.2, { color: 0x4d6a2c });
    };
    pumpkin(9.8, 0, 1.2, 0.8, 0xd9782b); pumpkin(11.1, 0, 1, 0.5, 0xe0a936); pumpkin(-4.1, 0, 1.4, 0.7, 0xc4472a); pumpkin(COUNTER_X, COUNTER_TOP, COUNTER_Z, 0.32, 0xd9782b);
    for (let i = 0; i < 44; i++) b.leaf(-13 + ((i * 29) % 26), 0.03, 0.4 + ((i * 17) % 7), 0.4, { color: PALETTE.leafAutumn[i % 3], rot: [0, i, 0] });
  },
  winter: (b) => {
    for (const x of [-4.2, 10.6]) b.at(x, 0, 1.2, 0, () => { b.block(0, 0, 0, 1.3, 0.9, 1.3, { color: PALETTE.blackEdge }); cypress(b, { h: 4.6, r: 0.9, snow: true }); for (let i = 0; i < 8; i++) b.sphere(Math.cos(i * 2.4) * 0.7, 1.3 + i * 0.36, Math.sin(i * 2.4) * 0.7, 0.1, { color: PALETTE.lampLight, finish: 'neon' }); });
    b.round(COUNTER_X, COUNTER_TOP, COUNTER_Z, 0.24, 0.7, { color: PALETTE.cream, segments: 14 });
    b.round(COUNTER_X, COUNTER_TOP + 0.7, COUNTER_Z, 0.08, 0.2, { color: 0xffb347, rTop: 0, finish: 'neon', segments: 8 });
  },
};
const SNOW = 0xf0f4f7;
const snowFront = (b: BrickBatch) => {
  const n = 18;
  for (let i = 0; i < n; i++) b.block(-13.5 + (i + 0.5) * 1.5, 8.3, 0.72, 1.46, 0.2 + (i % 3) * 0.06, 1.1 + (i % 4) * 0.22, { color: SNOW, rot: [0.45, 0, 0], bevel: 0.1 });
  };
const snowPavement = (b: BrickBatch) => {
  for (const s of [-1, 1]) b.block(s * 13, 2.7, 1.3, 1, 0.2, 1, { color: SNOW, bevel: 0.09 });
};
const snowLid = (b: BrickBatch) => {
  for (let i = 0; i < 14; i++) b.leaf(Math.cos(i * 0.45) * 0.62, 10.8 + Math.sin(i * 0.45) * 0.62, 0.72, 0.5, { color: PALETTE.cypress[i % 3], rot: [-1.2, i, 0] });
  b.block(9.5, ROOF_LOW + 1.5, 0.15, 9, 0.28, 1.7, { color: SNOW, bevel: 0.12 });
  b.block(TOWER.x, ROOF_HIGH + 1.7, 0.15, TOWER.w + 0.6, 0.3, 1.7, { color: SNOW, bevel: 0.12 });
  b.block(TOWER.x, ROOF_HIGH + 0.4, -8, TOWER.w - 1, 0.32, 14, { color: SNOW, bevel: 0.14 });
  b.block(9.4, ROOF_LOW + 0.6, -11.5, 7, 0.22, 7, { color: SNOW, bevel: 0.1 });
  for (const x of [-11, -5.5, 0, 5.5, 11]) b.block(x, FLOOR_H + 3.2, 0.25, 3.5, 0.16, 0.8, { color: SNOW, bevel: 0.07 });
};
const milestone = (n: number) => (f: Facts) => f.branches >= n;
const has = (u: UpgradeId) => (f: Facts) => f.upgrades.includes(u);
const ITEMS: Item[] = [
  { place: 'front', when: has('terrace'), build: terrace },
  { place: 'lid', when: has('terrace'), build: terraceParasols },
  { place: 'lid', when: has('neon'), build: buildNeon },
  { place: 'lid', when: milestone(5), build: buildWindowBoxes },
  { place: 'lid', when: milestone(10), build: bulbs },
  { place: 'front', when: milestone(25), build: luckyCat },
  { place: 'lid', when: milestone(50), build: roofGarden },
  { place: 'lid', when: milestone(75), build: giantBowl },
  { place: 'lid', when: milestone(100), build: hundred },
  { place: 'lid', when: (f) => f.opening, build: openingDay },
  { place: 'front', when: (f) => f.opening, build: bunting },
  { place: 'front', when: has('neon'), build: wallNeon },
  ...EMPIRE.milestones.map((n, i): Item => ({ place: 'front', when: milestone(n), build: (b) => trophy(b, i, n) })),
  ...(['spring', 'summer', 'autumn', 'winter'] as const).map((s): Item => ({ place: 'front', when: (f) => f.season === s, build: seasonal[s] })),
  { place: 'lid', when: (f) => f.snow, build: snowFront },
  { place: 'front', when: (f) => f.snow, build: snowPavement },
  { place: 'lid', when: (f) => f.snow, build: snowLid },
];

export class Dressing {
  private readonly built = new Map<Item, THREE.Group>();
  private key = '';
  constructor(private readonly places: Record<Place, THREE.Group>) {}
  update(state: Readonly<GameState>, view: WorldView): void {
    const f: Facts = {
      upgrades: state.shift?.setup.upgrades ?? state.business.upgrades, branches: Math.max(1, state.business.branches.length, ...state.business.milestones),
      season: view.season, snow: view.weather === 'snow' || view.season === 'winter', opening: state.shift?.setup.grandOpening ?? false,
    };
    const key = [f.upgrades.join(), f.branches, f.season, f.snow, f.opening].join('|');
    if (key === this.key) return;
    this.key = key;
    for (const item of ITEMS) {
      const on = item.when(f);
      let group = this.built.get(item);
      if (on && !group) {
        const b = new BrickBatch();
        item.build(b);
        this.built.set(item, (group = b.build()));
        this.places[item.place].add(group);
      }
      if (group) group.visible = on;
    }
  }
  dispose(): void { for (const g of this.built.values()) disposeGroup(g); }
}
