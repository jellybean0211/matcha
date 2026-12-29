/** Every floor and wall finish. Each is built the first time somebody chooses it. */
import * as THREE from 'three';
import type { CafeLayout, FloorId, WallId } from '../../contract';
import { BrickBatch, brickWall, disposeGroup, PALETTE, shade } from '../../bricks';
import { makeRandom, pick } from '../../rng';
import { FLOOR_H } from './layout';

const W = 26, D = 20, CX = 0, CZ = -11;
const tiles = (color: number) => (b: BrickBatch): void => {
  const rand = makeRandom(6);
  for (let c = 0; c < 13; c++) for (let r = 0; r < 10; r++) b.block(-12 + c * 2, -0.2, -20 + r * 2, 1.95, 0.2, 1.95, { color: shade(color, (rand() - 0.5) * 0.045) });
};
const bricks = (color: number, dark: number, edge: number) => (b: BrickBatch, w: number): void => { brickWall(b, { w, h: FLOOR_H, color, accents: [edge, dark], finish: 'matte', seed: 11 + w }); };
const FLOOR: Record<FloorId, (b: BrickBatch) => void> = {
  charcoal: tiles(0x474d50), sage: tiles(0x66755f), sand: tiles(0x9a8568),
  'dark-oak'(b) {
    const rand = makeRandom(9);
    for (let row = 0; row < 20; row++) for (let i = -1; i < 7; i++) {
      const left = Math.max(-13, -13 + i * 4 + (row % 3) * 1.35), right = Math.min(13, -13 + (i + 1) * 4 + (row % 3) * 1.35);
      if (right - left > 0.1) b.block((left + right) / 2, -0.2, -20.5 + row, right - left - 0.05, 0.2, 0.95, { color: shade(0x6b452c, (rand() - 0.5) * 0.08) });
    }
  },
  checker(b) {
    for (let c = 0; c < 13; c++) for (let r = 0; r < 10; r++) b.block(-12 + c * 2, -0.2, -20 + r * 2, 1.97, 0.2, 1.97, { color: (c + r) % 2 ? 0xe4dac2 : 0x26292b });
  },
  tatami(b) {
    const mat = (x: number, z: number, w: number, d: number, i: number) => {
      const long = w > d;
      b.block(x, -0.2, z, w - 0.06, 0.2, d - 0.06, { color: shade(0xb3ad6c, (i % 3) * 0.02 - 0.02), finish: 'matte' });
      for (let k = 0; k < 5; k++) b.block(x + (long ? 0 : (k - 2) * 0.32), -0.005, z + (long ? (k - 2) * 0.32 : 0), long ? w - 0.2 : 0.05, 0.015, long ? 0.05 : d - 0.2, { color: 0x9a955a, finish: 'matte' });
      for (const s of [-1, 1]) b.block(x + (long ? 0 : s * (w / 2 - 0.12)), -0.19, z + (long ? s * (d / 2 - 0.12) : 0), long ? w - 0.05 : 0.18, 0.205, long ? 0.18 : d - 0.05, { color: 0x24332a, finish: 'matte' });
    };
    let i = 0;
    for (let r = 0; r < 5; r++) {
      const z = -19 + r * 4;
      for (let c = 0; c < 4; c++) {
        const x = -13 + c * 6;
        if ((c + r) % 2) { mat(x + 1, z, 2, 4, i++); mat(x + 4, z - 1, 4, 2, i++); mat(x + 4, z + 1, 4, 2, i++); }
        else { mat(x + 2, z - 1, 4, 2, i++); mat(x + 2, z + 1, 4, 2, i++); mat(x + 5, z, 2, 4, i++); }
      }
      mat(12, z, 2, 4, i++);
    }
  },
};
/** Each wall is drawn in its own frame: x along it, y up, +z into the room. */
const WALL: Record<WallId, (b: BrickBatch, w: number) => void> = {
  'black-brick': bricks(0x2a2e30, 0x1c1f20, PALETTE.blackEdge), 'navy-brick': bricks(0x2b4262, 0x22354f, 0x36527a), 'plum-brick': bricks(0x5a3048, 0x472538, 0x6d3d59), 'forest-brick': bricks(0x2c4a38, 0x223a2c, 0x385c47),
  'slat-wood'(b, w) {
    b.block(0, 0, -0.2, w, FLOOR_H, 0.2, { color: 0x15110e, finish: 'matte' });
    const n = w * 2;
    for (let i = 0; i < n; i++) b.block(-w / 2 + (i + 0.5) / 2, 0, 0, 0.3, FLOOR_H, 0.2, { color: shade(0x8a5c38, ((i * 7) % 5) * 0.014 - 0.03) });
    for (const y of [0, 4.4, FLOOR_H - 0.3]) b.block(0, y, 0.03, w, 0.3, 0.28, { color: PALETTE.woodDark });
  },
  'matcha-tile'(b, w) {
    b.block(0, 0, -0.2, w, FLOOR_H, 0.24, { color: 0xd9d6c4, finish: 'matte' });
    const rand = makeRandom(4), size = 1, rows = 8;
    for (let r = 0; r < rows; r++) for (let i = 0; i < w; i++) {
      const color = r === 5 ? (i % 2 ? PALETTE.cream : PALETTE.black) : pick([0x5c8a3f, 0x6b9a48, 0x4f7a37, 0x7fae58], rand());
      b.block(-w / 2 + i + 0.5, 0.05 + r * 1.09, 0.02, size - 0.05, 1.03, 0.1, { color });
    }
  },
  'moss-wall'(b, w) {
    b.block(0, 0, -0.2, w, FLOOR_H, 0.24, { color: 0x1e3018, finish: 'matte' });
    const rand = makeRandom(8), n = Math.round(w * 40), greens = [0x3f7a2e, 0x579a3c, 0x2f6428, 0x78b04a, 0x8fbf5c];
    for (let i = 0; i < n; i++) {
      const x = (rand() - 0.5) * (w - 0.8), y = 0.2 + rand() * (FLOOR_H - 0.7);
      b.leaf(x, y, 0, 0.45 + rand() * 0.35, { color: greens[Math.floor((Math.sin(x * 0.7) + Math.cos(y * 0.9 + x * 0.3) + 2) * 0.9 + rand() * 1.3) % 5], rot: [-0.5 - rand() * 0.7, (rand() - 0.5) * 2.4, rand() * 6.3] });
    }
    for (let i = 0; i < w; i++) b.sphere((rand() - 0.5) * (w - 2), 0.8 + rand() * (FLOOR_H - 2), -0.12, 0.3 + (i % 3) * 0.08, { color: greens[i % 5], faceted: true, finish: 'matte' });
    for (let i = 0; i < w * 0.7; i++) b.sphere((rand() - 0.5) * (w - 1), 1 + rand() * (FLOOR_H - 2), 0.2, 0.1, { color: i % 2 ? PALETTE.white : 0xf0b8cc });
  },
};
const buildWalls = (id: WallId) => (b: BrickBatch) => {
  b.at(CX, 0, -21.06, 0, () => WALL[id](b, W));
  b.at(-13.06, 0, CZ, Math.PI / 2, () => WALL[id](b, D));
};

export class Finishes {
  readonly group = new THREE.Group();
  private readonly built = new Map<string, THREE.Group>();
  private key = '';
  update(layout: CafeLayout): void {
    const floor: FloorId = layout.floor in FLOOR ? layout.floor : 'charcoal', wall: WallId = layout.wall in WALL ? layout.wall : 'black-brick';
    const key = `${floor}|${wall}`;
    if (key === this.key) return;
    this.key = key;
    for (const g of this.built.values()) g.visible = false;
    this.show(`f:${floor}`, FLOOR[floor], false);
    this.show(`w:${wall}`, buildWalls(wall), true);
  }
  private show(id: string, build: (b: BrickBatch) => void, castShadow: boolean): void {
    let g = this.built.get(id);
    if (!g) {
      const b = new BrickBatch();
      build(b);
      this.built.set(id, (g = b.build({ castShadow })));
      this.group.add(g);
    }
    g.visible = true;
  }
  dispose(): void { for (const g of this.built.values()) disposeGroup(g); }
}
