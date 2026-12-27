/**
 * The black building in three parts: `buildBase` (back and -x walls, pavement things, always there), `buildShell`
 * (front, +x wall and all upper floors, lifted off in the room view) and `buildCutaway` (the low edge that replaces it).
 */
import * as THREE from 'three';
import { awning, BrickBatch, brickSign, brickWall, brickWindow, cornice, flowerBox, PALETTE, railing, roofVent, shade, signWidth, skylight } from '../../bricks';
import { FLOOR_H } from './layout';

const BLACK = PALETTE.black, SOFT = PALETTE.blackSoft, EDGE = PALETTE.blackEdge;
export const LID = { first: 8, second: 7.2, left: -14, setback: 5 } as const;
export const ROOF_LOW = FLOOR_H + LID.first;
export const ROOF_HIGH = ROOF_LOW + LID.second;
/** Middle and width of the taller part. */
export const TOWER = { x: (LID.left + LID.setback) / 2, w: LID.setback - LID.left } as const;

const matte = { finish: 'matte' as const };
/** Charred timber boards with a lit seam between them. */
function boards(b: BrickBatch, x: number, y: number, w: number, h: number): void {
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) b.block(x - w / 2 + (i + 0.5) * (w / n), y, 0.08, w / n - 0.07, h, 0.22, { color: i % 3 === 1 ? SOFT : BLACK, ...matte });
}
function paperLantern(b: BrickBatch, x: number, y: number, z: number): void {
  b.round(x, y + 1.5, z, 0.34, 0.12, { color: BLACK });
  b.round(x, y + 1.12, z, 0.56, 0.38, { color: 0xd9a566, rTop: 0.36, finish: 'lamp', segments: 14 });
  b.round(x, y + 0.42, z, 0.56, 0.7, { color: 0xd9a566, finish: 'lamp', segments: 14 });
  b.round(x, y + 0.08, z, 0.34, 0.34, { color: 0xd9a566, rTop: 0.56, finish: 'lamp', segments: 14 });
  b.round(x, y - 0.04, z, 0.34, 0.12, { color: BLACK });
  for (const h of [0.42, 0.78, 1.12]) b.round(x, y + h, z, 0.58, 0.05, { color: 0xc9a56a, segments: 14 });
  b.block(x, y + 1.6, z, 0.06, 0.7, 0.06, { color: BLACK });
}

function shopFront(b: BrickBatch): void {
  const wall = brickWall(b, {
    w: 28, h: FLOOR_H, color: BLACK, accents: [SOFT, EDGE], finish: 'matte', seed: 11,
    openings: [{ x: -8, y: 0.8, w: 9, h: 6.4 }, { x: 0, y: 0, w: 5, h: 7.2 }, { x: 8, y: 0.8, w: 9, h: 6.4 }],
  });
  for (const p of [wall[0], wall[2]]) {
    for (const s of [-1, 1]) b.block(p.x + s * (p.w / 2 - 0.12), p.y, -0.4, 0.24, p.h, 0.5, { color: EDGE });
    b.block(p.x, p.y + p.h - 0.22, -0.4, p.w, 0.22, 0.5, { color: EDGE });
    b.block(p.x, p.y, -0.4, p.w, 0.22, 0.5, { color: EDGE });
    b.block(p.x, p.y + 5.1, -0.4, p.w - 0.4, 0.12, 0.3, { color: EDGE });
    for (const i of [-1, 1]) b.block(p.x + i * p.w / 6, p.y + 5.1, -0.4, 0.12, 1.2, 0.3, { color: EDGE });
    b.block(p.x, p.y - 0.28, 0.2, p.w + 0.5, 0.3, 1, { color: PALETTE.matchaDeep });
    b.studs(p.x, p.y + 0.02, 0.35, p.w, 0.7, { color: PALETTE.matchaDeep });
  }
  // The door stands open, folded back against the piers, behind a split curtain.
  for (const s of [-1, 1]) {
    b.block(s * 2.4, 0, -0.35, 0.24, 7.2, 0.7, { color: PALETTE.matcha });
    b.block(s * 2.62, 0, -1.7, 0.2, 6.2, 2.1, { color: EDGE });
    b.block(s * 2.5, 1.4, -1.7, 0.06, 4, 1.5, { color: 0xdceae6, finish: 'glass' });
    b.sphere(s * 2.42, 3, -2.45, 0.14, { color: PALETTE.gold, finish: 'metal' });
  }
  b.block(0, 6.98, -0.35, 5, 0.22, 0.7, { color: PALETTE.matcha });
  b.block(0, 6.75, 0.12, 4.7, 0.12, 0.12, { color: PALETTE.wood });
  for (let i = 0; i < 4; i++) {
    const x = -1.71 + i * 1.14;
    b.block(x, 5.55, 0.12, 1.06, 1.25, 0.07, { color: i % 2 ? PALETTE.matcha : PALETTE.matchaDeep, ...matte });
    if (i === 1 || i === 2) b.round(x, 6.15, 0.14, 0.3, 0.05, { color: PALETTE.cream, rot: [Math.PI / 2, 0, 0], segments: 18 });
  }
  b.brick(0, -0.02, 1, 5.4, 1.6, { h: 0.12, color: EDGE });
  awning(b, { x: 0, y: 8.7, w: 27, out: 2.6, drop: 1.25, colors: [PALETTE.matcha, BLACK], stripe: 1.1 });
  for (const s of [-1, 1]) {
    paperLantern(b, s * 3.25, 4.3, 1.1);
    b.block(s * 3.25, 6.5, 0.6, 0.1, 0.1, 1.2, { color: EDGE, finish: 'metal' });
    b.block(s * 13.2, 0, 0.12, 1.3, FLOOR_H - 0.2, 0.3, { color: SOFT, ...matte });
    b.block(s * 13.2, 0, 0.2, 1.6, 0.9, 0.5, { color: EDGE });
  }
  b.at(14, 0, -11, Math.PI / 2, () => brickWall(b, { w: 22, h: FLOOR_H, color: BLACK, accents: [SOFT], finish: 'matte', seed: 5 }));
}
export function buildBase(b: BrickBatch): void {
  b.block(0, -0.6, -11, 28, 0.4, 22, { color: 0x15110e, finish: 'matte' });
  b.block(-13.6, 0, -11, 0.8, FLOOR_H, 21.6, { color: BLACK, ...matte });
  b.block(0, 0, -21.6, 28, FLOOR_H, 0.8, { color: BLACK, ...matte });
  // Capped tops, so the cut walls look like laid bricks from above.
  b.block(-13.48, FLOOR_H - 0.1, -10.5, 1.02, 0.12, 21, { color: EDGE, ...matte });
  b.block(0, FLOOR_H - 0.1, -21.48, 28, 0.12, 1.02, { color: EDGE, ...matte });
  b.block(-12.96, FLOOR_H - 0.34, -11, 0.12, 0.16, 20.1, { color: PALETTE.matcha });
  b.block(0, FLOOR_H - 0.34, -20.96, 26, 0.16, 0.12, { color: PALETTE.matcha });
  b.studs(-13.5, FLOOR_H, -10.5, 1, 21, { color: EDGE, ...matte });
  b.studs(0, FLOOR_H, -21.5, 28, 1, { color: EDGE, ...matte });
  b.block(0, -0.2, -0.5, 28, 0.2, 1, { color: EDGE });
  b.block(13.5, -0.2, -11, 1, 0.2, 21, { color: EDGE });
  b.block(-13.5, -0.2, -11, 1, 0.2, 21, { color: EDGE });
  b.block(0, -0.01, -2, 4.4, 0.06, 1.9, { color: PALETTE.matchaDeep, ...matte });
  b.block(0, 0.04, -2, 3.9, 0.03, 1.4, { color: SOFT, ...matte });
  // Pavement board with the house drink.
  b.at(3.6, 0, 4.4, 0.4, () => {
    b.block(0, 0.1, 0, 1.7, 2.5, 0.14, { color: PALETTE.wood, rot: [-0.18, 0, 0] });
    b.block(0, 0.1, -0.75, 1.7, 2.5, 0.14, { color: PALETTE.wood, rot: [0.18, 0, 0] });
    b.transform(new THREE.Matrix4().makeRotationX(-0.18).setPosition(0, 0.1, 0.09), () => {
      b.block(0, 0.18, 0, 1.44, 2.1, 0.06, { color: 0x202726, ...matte });
      brickSign(b, 'MATCHA', 0, 1.75, 0.03, { height: 0.26, color: PALETTE.matchaPale, depth: 0.04 });
      b.round(0, 0.7, 0.06, 0.34, 0.05, { color: PALETTE.matcha, rot: [Math.PI / 2, 0, 0], segments: 16 });
      b.block(0, 0.42, 0.06, 0.8, 0.3, 0.05, { color: PALETTE.cream });
    });
  });
  planter(b, 13, 1.3, 2);
  planter(b, -13, 1.3, 3);
}
/** Knee-high wall that marks the front and the +x side while the real walls are away. */
export function buildCutaway(b: BrickBatch): void {
  const h = 0.8, low = (x: number, z: number, w: number, d: number) => {
    b.block(x, 0, z, w, h, d, { color: BLACK, ...matte });
    b.block(x, h - 0.16, z, w + 0.1, 0.12, d + 0.1, { color: PALETTE.matcha });
    b.studs(x, h, z, w, d, { color: EDGE, ...matte });
  };
  for (const s of [-1, 1]) {
    low(s * 8.25, -0.5, 11.5, 1);
    b.block(s * 2.4, 0, -0.5, 0.5, 2.6, 0.9, { color: PALETTE.matcha });
    b.block(s * 2.4, 2.6, -0.5, 0.66, 0.16, 1.06, { color: BLACK });
    b.round(s * 2.4, 2.76, -0.5, 0.26, 0.5, { color: 0xd9a566, finish: 'lamp', segments: 14 });
    b.round(s * 2.4, 3.26, -0.5, 0.3, 0.1, { color: BLACK, segments: 14 });
  }
  low(13.5, -11.5, 1, 21);
}
function planter(b: BrickBatch, x: number, z: number, seed: number): void {
  b.block(x, 0, z, 1.3, 1.1, 1.3, { color: EDGE });
  b.block(x, 1.1, z, 1.1, 0.06, 1.1, { color: 0x3a2a1e });
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4 + seed, up = i / 20;
    b.leaf(x + Math.cos(a) * 0.15, 1.1 + up * 1.7, z + Math.sin(a) * 0.15, 1.05 - up * 0.45, { color: PALETTE.cypress[i % 3], rot: [-0.5 - up * 0.5, a, 0] });
  }
}

/** Large panes need far clearer glass than the kit's, or the street behind them turns grey. */
export class ShopGlass {
  readonly group = new THREE.Group();
  private readonly material = new THREE.MeshStandardMaterial({ color: 0xdceae6, roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false });
  private readonly geometry = new THREE.PlaneGeometry(9, 6.4);
  constructor() {
    for (const x of [-8, 8]) {
      const pane = new THREE.Mesh(this.geometry, this.material);
      pane.position.set(x, 4, -0.42);
      this.group.add(pane);
    }
  }
  dispose(): void { this.geometry.dispose(); this.material.dispose(); }
}

export function buildShell(b: BrickBatch): void {
  shopFront(b);
  // First floor: tall black-framed windows over the shop name.
  b.block(0, FLOOR_H, 0.12, 28.3, 0.35, 1, { color: PALETTE.matchaDeep });
  b.at(0, FLOOR_H, 0, 0, () => {
    const xs = [-11, -5.5, 0, 5.5, 11];
    const open = brickWall(b, { w: 28, h: LID.first, color: BLACK, accents: [SOFT, EDGE], finish: 'matte', seed: 21, openings: xs.map((x) => ({ x, y: 3.2, w: 3, h: 4 })) });
    for (const o of open) brickWindow(b, { ...o, frame: EDGE, style: 'grid', sill: PALETTE.matchaDeep, lintel: SOFT });
    for (const x of [-8.25, -2.75, 2.75, 8.25]) boards(b, x, 3.2, 1.5, 4);
    b.block(0, 0.42, 0.1, signWidth('KURO MATCHA', 1.4) + 1.6, 1.85, 0.3, { color: SOFT, ...matte });
    brickSign(b, 'KURO MATCHA', 0, 0.64, 0.25, { height: 1.4, color: 0x74b043, finish: 'lamp', depth: 0.3 });
    for (const s of [-1, 1]) b.block(s * (signWidth('KURO MATCHA', 1.4) / 2 + 1.7), 0.9, 0.2, 0.9, 0.9, 0.3, { color: PALETTE.matcha });
    b.at(0, LID.first, 0, 0, () => cornice(b, { y: 0, w: 28, color: SOFT, finish: 'matte' }));
  });
  b.at(14, FLOOR_H, -11, Math.PI / 2, () => {
    const open = brickWall(b, { w: 22, h: LID.first, color: BLACK, accents: [SOFT, EDGE], finish: 'matte', seed: 8, openings: [-6, 0, 6].map((x) => ({ x, y: 3.2, w: 2.5, h: 4 })) });
    for (const o of open) brickWindow(b, { ...o, frame: EDGE, style: 'sash', sill: PALETTE.matchaDeep, lintel: SOFT });
  });
  b.block(-13.6, FLOOR_H, -11, 0.8, LID.first, 21.6, { color: BLACK, ...matte });
  b.block(0, FLOOR_H, -21.6, 28, LID.first, 0.8, { color: BLACK, ...matte });
  b.block(0, FLOOR_H, -11, 27, 0.4, 20.4, { color: SOFT, ...matte });

  // Second floor covers the left side, a roof garden fills the rest.
  b.block(0, ROOF_LOW, -11, 27.6, 0.4, 21.4, { color: SOFT, ...matte });
  b.at(TOWER.x, ROOF_LOW, 0, 0, () => {
    const open = brickWall(b, { w: TOWER.w, h: LID.second, color: BLACK, accents: [SOFT, EDGE], finish: 'matte', seed: 31, openings: [-6.5, -2.2, 2.2, 6.5].map((x) => ({ x, y: 2.4, w: 2.5, h: 3.2 })) });
    for (const o of open) brickWindow(b, { ...o, frame: EDGE, style: 'sash', sill: PALETTE.matchaDeep, lintel: SOFT });
    b.at(0, LID.second, 0, 0, () => cornice(b, { y: 0, w: TOWER.w, color: PALETTE.matchaDeep, finish: 'matte' }));
  });
  b.at(LID.setback, ROOF_LOW, -8, Math.PI / 2, () => {
    const [door, win] = brickWall(b, { w: 16, h: LID.second, color: BLACK, accents: [SOFT, EDGE], finish: 'matte', seed: 32, openings: [{ x: -4, y: 0, w: 2.5, h: 5.6 }, { x: 2.5, y: 1.6, w: 5, h: 4 }] });
    brickWindow(b, { ...door, frame: EDGE, style: 'tall', sill: null });
    brickWindow(b, { ...win, frame: EDGE, style: 'shop', sill: PALETTE.matchaDeep });
  });
  b.block(LID.left + 0.4, ROOF_LOW, -8, 0.8, LID.second, 15.8, { color: BLACK, ...matte });
  b.block(TOWER.x, ROOF_LOW, -15.8, TOWER.w, LID.second, 0.8, { color: BLACK, ...matte });
  b.block(TOWER.x, ROOF_HIGH, -8, TOWER.w - 0.4, 0.4, 15.6, { color: SOFT, ...matte });
  b.studs(TOWER.x, ROOF_HIGH + 0.4, -9, TOWER.w - 2, 11, { color: SOFT, finish: 'matte' });
  b.at(-10, ROOF_HIGH + 0.4, -10, 0.2, () => roofVent(b, { color: EDGE }));
  b.at(-3.6, ROOF_HIGH + 0.4, -10.5, 0, () => skylight(b, { w: 4, d: 3, frame: EDGE }));
  b.block(1.6, ROOF_HIGH + 0.4, -12.6, 1.8, 3.4, 1.8, { color: BLACK, ...matte });
  b.block(1.6, ROOF_HIGH + 3.8, -12.6, 2.2, 0.4, 2.2, { color: EDGE });
  for (const s of [-0.4, 0.4]) b.round(1.6 + s, ROOF_HIGH + 4.2, -12.6, 0.28, 0.7, { color: 0x8a4a38 });

  // Roof garden.
  b.block(9.6, ROOF_LOW + 0.4, -8, 8, 0.16, 14, { color: PALETTE.wood, ...matte });
  for (let i = 0; i < 15; i++) b.block(9.6, ROOF_LOW + 0.55, -14.5 + i * 0.94, 7.9, 0.06, 0.82, { color: shade(PALETTE.wood, i % 2 ? 0.02 : -0.02), ...matte });
  b.at(9.6, ROOF_LOW + 1.5, 0.1, 0, () => railing(b, { length: 8.4, h: 1.7, color: EDGE }));
  b.at(13.7, ROOF_LOW + 0.5, -8, Math.PI / 2, () => railing(b, { length: 15, h: 2, color: EDGE }));
  flowerBox(b, { x: 9.6, y: ROOF_LOW + 0.55, z: -1.4, w: 6.6, color: EDGE, flowers: [PALETTE.matchaPale, PALETTE.white, 0xe8a7bd] });
}
export function buildWindowBoxes(b: BrickBatch): void {
  for (const x of [-11, -5.5, 0, 5.5, 11]) flowerBox(b, { x, y: FLOOR_H + 2.45, z: 0.6, w: 3, color: EDGE, flowers: [PALETTE.white, PALETTE.matchaPale, 0xe9a3b9] });
  for (const x of [-11.5, -7.2, -2.8, 1.5]) flowerBox(b, { x, y: ROOF_LOW + 1.65, z: 0.75, w: 2.4, color: EDGE, flowers: [0xe9a3b9, PALETTE.white] });
}
export function buildNeon(b: BrickBatch): void {
  // The street camera crops the tall roof, so the name stands on the lower one.
  brickSign(b, 'KURO', 9.5, ROOF_LOW + 1.5, 0.3, { height: 2.9, color: 0x7ed030, finish: 'neon', depth: 0.45, legs: { height: 0.7, color: PALETTE.steel } });
  // A steaming bowl next to the name.
  b.at(TOWER.x - 4, ROOF_HIGH + 2.6, -0.8, 0, () => {
    const pink = 0xff9ec4, green = 0x7ed030;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      b.block(Math.cos(a) * 1.25, 1.5 + Math.sin(a) * 1.25, 0, 0.42, 0.24, 0.3, { color: green, finish: 'neon', rot: [0, 0, a + Math.PI / 2] });
    }
    b.block(0, 1.55, 0, 2.9, 0.24, 0.3, { color: green, finish: 'neon' });
    b.block(0, 0, 0, 1.1, 0.22, 0.3, { color: green, finish: 'neon' });
    for (const s of [-0.55, 0.15, 0.85]) for (let i = 0; i < 3; i++) b.block(s - 0.15 + (i % 2) * 0.2, 2.1 + i * 0.42, 0, 0.18, 0.44, 0.24, { color: pink, finish: 'neon', rot: [0, 0, i % 2 ? 0.5 : -0.5] });
    for (const s of [-0.9, 0.9]) b.block(s, -1.2, 0, 0.2, 2.8, 0.2, { color: PALETTE.steel, finish: 'metal' });
  });
  // Vertical blade sign over the pavement.
  b.at(14.1, 0, 0.9, 0, () => {
    b.block(0, 9.6, 0.35, 0.3, 6.6, 1.5, { color: BLACK, ...matte });
    for (const side of [1, -1]) b.at(side * 0.17, 0, 0.35, (side * Math.PI) / 2, () => {
      [...'TEA'].forEach((ch, i) => brickSign(b, ch, 0, 14.2 - i * 2, 0, { height: 1.5, color: 0x7ed030, finish: 'neon', depth: 0.1 }));
    });
  });
}
