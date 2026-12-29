/** Models that repeat per site or move. Built with the plain brick kit and drawn through Stamp. */
import * as THREE from 'three';
import { type BrickBatch, brickSign, PALETTE, shade } from '../../bricks';

const { black, blackSoft, blackEdge, matcha, matchaDeep, cream, white, gold, warmLight } = PALETTE;
export const CAFE_H = 3.35;
const KNOB = 0.02;
function windowOf(b: BrickBatch, x: number, y: number, z: number, w: number, h: number, turn = 0): void {
  b.at(x, y, z, turn, () => {
    b.block(0, -0.06, 0, w + 0.14, h + 0.12, 0.1, { color: blackEdge, bevel: KNOB });
    b.block(0, 0, 0.04, w, h, 0.06, { color: warmLight, finish: 'window', bevel: 0.001 });
    b.block(0, 0, 0.08, 0.05, h, 0.05, { color: blackEdge, bevel: 0.001 });
  });
}
/** The black cafe. The same at every branch. */
export function cafeModel(b: BrickBatch): void {
  b.block(0, 0, 0, 4.3, 0.16, 4, { color: 0x3a3f42 });
  for (let i = 0; i < 6; i++) b.block(0, 0.16 + i * 0.44, -0.35, 3.7 - (i % 2) * 0.05, 0.43, 2.7 - (i % 2) * 0.05, { color: i % 2 ? blackSoft : black, finish: 'matte', bevel: 0.04 });
  b.block(0, 2.8, -0.35, 3.98, 0.2, 2.98, { color: blackEdge, finish: 'matte' });
  b.block(0, 3, -0.35, 3.8, 0.12, 2.8, { color: black, finish: 'matte' });
  for (let i = 0; i < 4; i++) for (const z of [-1.4, -0.8]) b.round(-1.4 + i * 0.93, 3.12, z, 0.2, 0.11, { color: blackSoft, finish: 'matte', segments: 8 });
  windowOf(b, -0.75, 0.42, 1, 1.75, 1.0);
  b.block(1.02, 0.16, 1.02, 0.78, 1.38, 0.1, { color: matchaDeep, bevel: KNOB });
  b.block(1.02, 0.62, 1.07, 0.5, 0.76, 0.06, { color: warmLight, finish: 'window', bevel: 0.001 });
  for (const x of [-1.15, 0, 1.15]) windowOf(b, x, 2.02, 1, 0.62, 0.62);
  for (const z of [-1.1, 0.35]) { windowOf(b, 1.85, 0.5, z, 0.8, 0.9, Math.PI / 2); windowOf(b, 1.85, 2.02, z, 0.62, 0.62, Math.PI / 2); }
  for (let i = 0; i < 9; i++) {
    const color = i % 2 ? white : matcha, x = -1.72 + i * 0.43;
    b.block(x, 1.5, 1.42, 0.43, 0.08, 1, { color, rot: [0.38, 0, 0], bevel: 0.001 });
    b.block(x, 1.2, 1.88, 0.43, 0.2, 0.06, { color, bevel: 0.001 });
  }
  b.transform(new THREE.Matrix4().makeRotationX(-0.4).setPosition(0, 3.05, 0.72), () => {
    brickSign(b, 'KURO', 0, 0, 0, { height: 0.92, color: matcha, finish: 'neon', depth: 0.12, board: { color: black, pad: 0.16, depth: 0.12 } });
  });
  for (const x of [-1.75, 1.75]) { b.block(x, 0.16, 1.7, 0.42, 0.36, 0.42, { color: blackEdge, bevel: KNOB }); b.sphere(x, 0.72, 1.7, 0.32, { color: 0x4f9a3e, faceted: true }); }
  b.round(-1.35, 3.12, -1.25, 0.09, 0.62, { color: PALETTE.steel, segments: 6 });
}
/** Four bars around a lot, width 1 at the outside. The tint gives the state. */
export function kerbModel(b: BrickBatch): void {
  const s = 5.0, t = 0.3;
  for (const k of [-1, 1]) {
    b.block(0, 0, (k * (s - t)) / 2, s, 0.24, t, { color: 0xffffff, bevel: 0.03 });
    b.block((k * (s - t)) / 2, 0, 0, t, 0.24, s - t * 2, { color: 0xffffff, bevel: 0.03 });
  }
}
export function saleModel(b: BrickBatch): void {
  for (const x of [-0.75, 0.75]) b.block(x, 0, 0, 0.14, 1.5, 0.14, { color: 0x5a3a24, bevel: KNOB });
  b.transform(new THREE.Matrix4().makeRotationX(-0.45).setPosition(0, 0.75, 0.05), () => {
    b.block(0, 0, 0, 2.5, 1.35, 0.16, { color: cream, bevel: KNOB });
    b.block(0, 0.12, 0.1, 2.26, 1.11, 0.04, { color: matchaDeep, bevel: 0.001 });
    brickSign(b, 'RM', 0, 0.27, 0.12, { height: 0.75, color: white, depth: 0.08 });
  });
}
export function padlockModel(b: BrickBatch): void {
  b.block(0, 0, 0, 2, 1.45, 0.8, { color: 0x1b1e20 });
  for (const x of [-0.5, 0.5]) b.block(x, 1.45, 0, 0.32, 0.7, 0.32, { color: white });
  b.block(0, 2.1, 0, 1.32, 0.32, 0.32, { color: white });
  b.round(0, 0.68, 0.38, 0.26, 0.08, { color: white, rot: [Math.PI / 2, 0, 0] });
  b.block(0, 0.3, 0.42, 0.18, 0.42, 0.06, { color: white, bevel: 0.001 });
}
/** Points at a district whose first site can be bought. */
export function starModel(b: BrickBatch): void {
  for (let i = 0; i < 5; i++) b.at(0, 1, 0, 0, () => { b.block(0, 0, 0, 0.62, 1.05, 0.42, { color: gold, finish: 'neon', rot: [0, 0, (i * Math.PI * 2) / 5] }); });
  b.round(0, 1, -0.24, 0.62, 0.48, { color: shade(gold, 0.08), finish: 'neon', rot: [Math.PI / 2, 0, 0] });
}
/** Balloons and a ribbon: a grand opening is owed here. */
export function openingModel(b: BrickBatch): void {
  const colors = [gold, matcha, 0xe86a8a, white];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (1.9 + (i % 3) * 0.32), y = 2.6 + i * 0.52;
    b.sphere(x, y, 1.4 + (i % 2) * 0.35, 0.4, { color: colors[(i + (s > 0 ? 1 : 0)) % 4] });
    b.block(s * 1.95, 0.2, 1.5, 0.04, y - 0.2, 0.04, { color: white, bevel: 0.001 });
  }
  b.block(0, 0.85, 2.15, 3.9, 0.26, 0.08, { color: 0xe0483a, bevel: 0.001 });
  for (const s of [-1, 1]) b.block(s * 0.3, 0.78, 2.22, 0.55, 0.42, 0.12, { color: 0xe0483a, rot: [0, 0, s * 0.5] });
}
/** Boards over the front of a branch that is closed this week. */
export function closedModel(b: BrickBatch): void {
  for (const r of [0.42, -0.42]) b.block(0, 0.85, 2.05, 4, 0.34, 0.12, { color: 0xc9a26b, rot: [0, 0, r] });
}
/** Banner on the branch the player works next. */
export function homeModel(b: BrickBatch): void {
  b.round(1.45, 3.1, -1.3, 0.07, 3, { color: PALETTE.steel, segments: 6 });
  b.block(0.72, 4.9, -1.3, 1.4, 1, 0.08, { color: matcha, bevel: KNOB });
  b.block(0.72, 5.2, -1.25, 0.7, 0.4, 0.06, { color: white, bevel: KNOB });
}
export function rivalModel(b: BrickBatch): void {
  b.block(0, 0, 0, 1.3, 1.1, 1.1, { color: 0xd9682b });
  b.block(0, 0.4, 0.56, 0.9, 0.42, 0.06, { color: warmLight, finish: 'window', bevel: 0.001 });
  b.block(0, 1.1, 0, 1.5, 0.2, 1.3, { color: 0x2c4f8a });
  b.round(0, 1.3, 0, 0.36, 0.5, { color: white, rTop: 0.44 });
}
export function carModel(b: BrickBatch): void {
  for (const x of [-0.5, 0.5]) for (const z of [-0.62, 0.62]) b.round(x + (x < 0 ? -0.06 : -0.1), 0.24, z, 0.24, 0.16, { color: 0x15171a, rot: [0, 0, -Math.PI / 2], segments: 8 });
  b.block(0, 0.2, 0, 1.06, 0.42, 2.1, { color: white });
  b.block(0, 0.62, -0.1, 0.92, 0.4, 1.1, { color: white });
  b.block(0, 0.66, -0.1, 0.96, 0.26, 0.9, { color: 0x20303c });
  b.block(0, 0.66, 0.42, 0.8, 0.26, 0.12, { color: 0x20303c });
  for (const x of [-0.34, 0.34]) { b.block(x, 0.38, 1.03, 0.2, 0.14, 0.08, { color: 0xfff2cc, finish: 'neon' }); b.block(x, 0.38, -1.03, 0.2, 0.12, 0.08, { color: 0xff3a2a, finish: 'neon' }); }
}
export function vanModel(b: BrickBatch): void {
  for (const x of [-0.58, 0.42]) for (const z of [-0.8, 0.8]) b.round(x, 0.26, z, 0.26, 0.16, { color: 0x0d0e0f, rot: [0, 0, -Math.PI / 2], segments: 8 });
  b.block(0, 0.22, -0.3, 1.2, 1.35, 2.1, { color: black, finish: 'matte' });
  b.block(0, 0.22, 0.98, 1.16, 0.75, 0.6, { color: black, finish: 'matte' });
  b.block(0, 0.86, 0.8, 1.04, 0.44, 0.22, { color: 0x3a5260 });
  b.block(0, 0.75, -0.3, 1.24, 0.26, 2.12, { color: matcha });
  for (const x of [-0.38, 0.38]) b.block(x, 0.42, 1.27, 0.2, 0.14, 0.06, { color: 0xfff2cc, finish: 'neon' });
}
export function trainModel(b: BrickBatch): void {
  b.block(0, 0.12, 0, 1.2, 0.24, 4.1, { color: 0x2a2e31 });
  b.block(0, 0.34, 0, 1.34, 1.5, 4.3, { color: black, finish: 'matte' });
  b.block(0, 0.96, 0, 1.38, 0.56, 3.9, { color: warmLight, finish: 'neon', bevel: 0.02 });
  for (let i = 0; i < 6; i++) b.block(0, 0.9, -1.95 + i * 0.78, 1.42, 0.7, 0.14, { color: black, finish: 'matte' });
  b.block(0, 0.6, 0, 1.4, 0.2, 4.34, { color: matcha });
  b.block(0, 1.84, 0, 1.1, 0.16, 3.9, { color: blackEdge });
}
export function boatModel(b: BrickBatch): void {
  b.block(0, 0, -0.2, 1.3, 0.55, 3, { color: 0x7a3b2a });
  b.slope(0, 0, 1.7, 1.3, 0.55, 0.9, { color: 0x7a3b2a });
  b.block(0, 0.55, -0.2, 1.1, 0.08, 2.8, { color: 0xc9a26b });
  b.block(0, 0.6, -0.7, 0.9, 0.6, 1.4, { color: cream });
  b.block(0, 0.75, -0.7, 0.94, 0.26, 1.1, { color: warmLight, finish: 'window' });
  b.block(0, 1.2, -0.7, 1.1, 0.12, 1.6, { color: 0x2f5a41 });
}
export function sailModel(b: BrickBatch): void {
  b.block(0, 0, 0, 1.2, 0.5, 3, { color: white });
  b.slope(0, 0, 1.9, 1.2, 0.5, 0.9, { color: white });
  b.round(0, 0.5, 0.2, 0.06, 5, { color: 0x5a3a24, segments: 6 });
  for (let i = 0; i < 8; i++) b.block(0, 0.9 + i * 0.52, -0.15 - (7 - i) * 0.1, 0.07, 0.5, 0.5 + (7 - i) * 0.24, { color: i % 3 === 1 ? 0xd8432f : cream, bevel: 0.001 });
}
export const personTop = (b: BrickBatch): void => { b.slope(0, 0.36, 0, 0.36, 0.42, 0.2, { color: white, lip: 0.4 }); };
export function personRest(b: BrickBatch): void {
  b.block(0, 0, 0, 0.32, 0.36, 0.2, { color: 0x2b3a55, bevel: 0.01 });
  b.round(0, 0.8, 0, 0.14, 0.24, { color: PALETTE.skin, segments: 8 });
  b.round(0, 0.98, -0.02, 0.17, 0.13, { color: 0x4a2f1e, segments: 8 });
}
