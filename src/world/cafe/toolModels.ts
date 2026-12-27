/** Hand tools and ingredients on the counter. Every model stands on y = 0 at its own origin; letters face +z. */
import * as THREE from 'three';
import { type BrickBatch, brickSign, buildParts, cached, normalize, PALETTE, shade } from '../../bricks';

const ring = (r: number, tube: number, arc = Math.PI * 2) => cached(`ring:${r}:${tube}:${arc}`, () => normalize(new THREE.TorusGeometry(r, tube, 8, 28, arc)));
export const buildTool = (fn: (b: BrickBatch) => void): THREE.Group => buildParts(fn, { mode: 'all' });
const onFront = (b: BrickBatch, z: number, fn: () => void) => b.at(0, 0, z, 0, fn);

export const tin = (color: number, letter: string) => buildTool((b) => {
  b.round(0, 0, 0, 0.5, 0.92, { color, segments: 20 });
  b.round(0, 0.1, 0, 0.515, 0.62, { color: PALETTE.cream, finish: 'matte', segments: 20 });
  b.round(0, 0.92, 0, 0.54, 0.16, { color: PALETTE.gold, finish: 'metal', segments: 20 });
  b.round(0, 1.08, 0, 0.3, 0.1, { color: PALETTE.gold, finish: 'metal', segments: 14 });
  onFront(b, 0.5, () => brickSign(b, letter, 0, 0.21, 0, { height: 0.4, color, depth: 0.06 }));
});

/** Fine mesh sieve with a long handle towards -x. `fine` is the upgrade. */
export function sieve(fine: boolean): THREE.Group {
  return buildTool((b) => {
    const rim = fine ? PALETTE.gold : PALETTE.steel;
    b.add(ring(0.6, 0.06), 0, 0.34, 0, { color: rim, finish: 'metal', rot: [Math.PI / 2, 0, 0] });
    b.add(cached('sieve-net', () => normalize(new THREE.SphereGeometry(0.58, 20, 7, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5).scale(1, 0.55, 1))), 0, 0.34, 0, { color: fine ? 0xf0dca0 : 0xc8d0d4, finish: 'glass' });
    const wires = fine ? 7 : 4;
    for (let i = 0; i < wires; i++) for (const turn of [0, Math.PI / 2]) b.add(cached('sieve-wire', () => normalize(new THREE.TorusGeometry(0.57, 0.012, 4, 16, Math.PI)).rotateX(Math.PI).scale(1, 0.55, 1)), turn ? ((i + 0.5) / wires - 0.5) * 0.7 : 0, 0.34, turn ? 0 : ((i + 0.5) / wires - 0.5) * 0.7, { color: rim, finish: 'metal', rot: [0, turn, 0] });
    b.block(-1.25, 0.28, 0, 1.3, 0.12, 0.2, { color: fine ? PALETTE.wood : PALETTE.black });
    b.round(-1.9, 0.28, 0, 0.14, 0.12, { color: rim, finish: 'metal', segments: 10 });
  });
}
/** Handle up, tines down, tip at y = 0. The upgrade is a hand-split bamboo chasen, the starter is a black wire whisk. */
export function whisk(bamboo: boolean): THREE.Group {
  return buildTool((b) => {
    const tine = bamboo ? 0xe3c88a : PALETTE.steel, handle = bamboo ? 0xd2ae66 : PALETTE.black, n = bamboo ? 26 : 12;
    const arc = cached(`tine:${bamboo}`, () => normalize(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.12, 0.98], [0.24, 0.6], [0.31, 0.25], [0.24, 0.02], [0.13, 0.1]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 10, bamboo ? 0.02 : 0.026, 4)));
    for (let i = 0; i < n; i++) b.add(arc, 0, 0, 0, { color: shade(tine, (i % 2) * -0.05), finish: bamboo ? 'gloss' : 'metal', rot: [0, (i * Math.PI * 2) / n, 0] });
    b.round(0, 0.02, 0, 0.09, 0.75, { color: tine, rTop: 0.13, segments: 10, finish: bamboo ? 'gloss' : 'metal' });
    b.round(0, 0.92, 0, 0.16, 0.14, { color: bamboo ? 0x2a2320 : PALETTE.matcha, segments: 14 });
    b.round(0, 1.06, 0, 0.17, 0.72, { color: handle, rTop: 0.19, segments: 14 });
    if (bamboo) b.round(0, 1.36, 0, 0.195, 0.05, { color: shade(handle, -0.12), segments: 14 });
    b.round(0, 1.78, 0, 0.19, 0.06, { color: shade(handle, 0.08), rTop: 0.15, segments: 14 });
  });
}
export const whiskStand = () => buildTool((b) => {
  b.round(0, 0, 0, 0.42, 0.14, { color: PALETTE.matchaDeep, segments: 18 });
  b.round(0, 0.14, 0, 0.3, 0.34, { color: PALETTE.matcha, rTop: 0.17, segments: 18 });
});

export interface KettleModel { group: THREE.Group; spout: THREE.Vector3 }
/** Spout towards +x, handle towards -x. */
export function kettle(gooseneck: boolean, insulated: boolean): KettleModel {
  const body = insulated ? PALETTE.black : PALETTE.steel, finish = insulated ? 'matte' : 'metal';
  const spout = gooseneck ? new THREE.Vector3(1.62, 1.3, 0) : new THREE.Vector3(1.32, 1.12, 0);
  const group = buildTool((b) => {
    b.round(0, 0, 0, 0.82, 0.18, { color: PALETTE.blackEdge, finish: 'metal', segments: 28 });
    b.round(0, 0.18, 0, 0.86, 0.95, { color: body, rTop: 0.64, segments: 28, finish });
    b.round(0, 1.13, 0, 0.64, 0.12, { color: insulated ? PALETTE.matcha : shade(PALETTE.steel, -0.1), rTop: 0.5, segments: 28, finish: insulated ? 'gloss' : 'metal' });
    if (insulated) for (const [y, r] of [[0.34, 0.85], [0.78, 0.755]]) b.round(0, y, 0, r, 0.1, { color: PALETTE.matcha, rTop: r - 0.02, segments: 28 });
    b.round(0, 1.25, 0, 0.12, 0.2, { color: PALETTE.black, segments: 12 });
    b.sphere(0, 1.5, 0, 0.14, { color: PALETTE.matcha });
    b.add(ring(0.5, 0.085, Math.PI), -0.62, 0.72, 0, { color: PALETTE.black, rot: [0, 0, Math.PI / 2 + 0.12] });
    const curve = gooseneck
      ? [[0.7, 0.36], [1.02, 0.34], [1.18, 0.62], [1.16, 1.02], [1.32, 1.32], [1.62, 1.3]]
      : [[0.66, 0.56], [0.95, 0.7], [1.12, 0.94], [1.32, 1.12]];
    b.add(cached(`spout:${gooseneck}`, () => normalize(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve.map(([x, y]) => new THREE.Vector3(x, y, 0))), 18, gooseneck ? 0.075 : 0.13, 10))), 0, 0, 0, { color: insulated ? PALETTE.blackEdge : body, finish: 'metal' });
  });
  const size = 0.86;
  group.scale.setScalar(size);
  return { group, spout: spout.multiplyScalar(size) };
}
export const kettleBase = () => buildTool((b) => {
  b.block(0, 0, 0, 2.1, 0.2, 2, { color: PALETTE.black });
  b.round(0, 0.2, 0, 0.9, 0.05, { color: PALETTE.blackEdge, finish: 'metal', segments: 28 });
  b.block(0, 0.05, 1.01, 1.5, 0.12, 0.06, { color: PALETTE.blackSoft });
});
export const MILK_SPOUT = new THREE.Vector3(0.66, 1.12, 0);
/** Steel jug, spout towards +x. */
export const milkJug = () => buildTool((b) => {
  b.round(0, 0, 0, 0.56, 0.6, { color: PALETTE.steel, rTop: 0.5, finish: 'metal', segments: 24 });
  b.round(0, 0.6, 0, 0.5, 0.5, { color: PALETTE.steel, rTop: 0.52, finish: 'metal', segments: 24 });
  b.round(0, 1.06, 0, 0.46, 0.05, { color: 0xf6f0e2, segments: 24 });
  b.slope(0.52, 0.9, 0, 0.4, 0.24, 0.34, { color: PALETTE.steel, finish: 'metal', rot: [0, -Math.PI / 2, Math.PI] });
  b.add(ring(0.34, 0.07, Math.PI), -0.5, 0.56, 0, { color: PALETTE.black, rot: [0, 0, Math.PI / 2] });
});
export const milkCarton = () => buildTool((b) => {
  b.block(0, 0, 0, 0.9, 1.15, 0.9, { color: PALETTE.white });
  b.block(0, 0.12, 0, 0.93, 0.3, 0.93, { color: 0x4f8fc4 });
  b.slope(0, 1.15, 0.225, 0.9, 0.42, 0.45, { color: PALETTE.white });
  b.slope(0, 1.15, -0.225, 0.9, 0.42, 0.45, { color: PALETTE.white, rot: [0, Math.PI, 0] });
  b.block(0, 1.5, 0, 0.9, 0.2, 0.1, { color: 0x4f8fc4 });
  onFront(b, 0.45, () => brickSign(b, 'MILK', 0, 0.62, 0, { height: 0.24, color: 0x2f5f8c, depth: 0.05 }));
});
export const SYRUP_SPOUT = new THREE.Vector3(0.3, 1.52, 0);
export const syrupBottle = () => buildTool((b) => {
  b.round(0, 0, 0, 0.4, 0.85, { color: 0xc92a42, segments: 18 });
  b.round(0, 0.85, 0, 0.4, 0.25, { color: 0xc92a42, rTop: 0.18, segments: 18 });
  b.round(0, 1.1, 0, 0.17, 0.26, { color: PALETTE.white, segments: 12 });
  b.block(0.14, 1.36, 0, 0.42, 0.14, 0.18, { color: PALETTE.black });
  b.round(0, 0.18, 0, 0.415, 0.5, { color: PALETTE.cream, finish: 'matte', segments: 18 });
  b.sphere(0, 0.44, 0.4, 0.17, { color: 0xd8344a });
  for (let i = 0; i < 4; i++) b.leaf(0, 0.6, 0.46, 0.2, { color: PALETTE.matcha, rot: [-0.4, i * 1.57, 0] });
});
export const iceBucket = () => buildTool((b) => {
  b.round(0, 0, 0, 0.56, 0.72, { color: PALETTE.steel, rTop: 0.66, finish: 'metal', segments: 22 });
  b.add(ring(0.66, 0.05), 0, 0.72, 0, { color: shade(PALETTE.steel, 0.1), finish: 'metal', rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = i === 0 ? 0 : 0.18 + (i % 3) * 0.12;
    b.block(Math.cos(a) * r, 0.56 + (i % 2) * 0.12, Math.sin(a) * r, 0.32, 0.32, 0.32, { color: i % 2 ? 0xd6eef7 : 0xeffaff, rot: [i * 0.4, i, i * 0.3] });
  }
});
/** Holes at the top, so it turns over to shake. */
export const sesameShaker = () => buildTool((b) => {
  b.round(0, 0, 0, 0.36, 0.78, { color: 0xe8e2d2, segments: 18, finish: 'glass' });
  b.round(0, 0.03, 0, 0.32, 0.5, { color: 0x1a1a1a, segments: 16, finish: 'matte' });
  b.round(0, 0.78, 0, 0.38, 0.22, { color: PALETTE.black, rTop: 0.34, segments: 18 });
  for (let i = 0; i < 5; i++) b.round(Math.cos(i * 1.256) * 0.18, 1, Math.sin(i * 1.256) * 0.18, 0.05, 0.02, { color: PALETTE.gold, finish: 'metal', segments: 8 });
});
export const knockBox = () => buildTool((b) => {
  b.round(0, 0, 0, 0.55, 0.62, { color: PALETTE.blackEdge, rTop: 0.6, segments: 20, finish: 'matte' });
  b.round(0, 0.6, 0, 0.5, 0.04, { color: 0x0a0b0b, segments: 20, finish: 'matte' });
  b.add(ring(0.58, 0.06), 0, 0.64, 0, { color: PALETTE.steel, finish: 'metal', rot: [Math.PI / 2, 0, 0] });
  b.block(0, 0.6, 0, 1.12, 0.14, 0.18, { color: 0xb8483a });
});
