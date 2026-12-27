import * as THREE from 'three';
import { disposeGroup, lampPost, PALETTE, shade, studdedPlate } from '../../bricks';
import { makeRandom, pick } from '../../rng';
import { building, type BuildingSpec, FLOOR_H, GROUND_H } from './building';
import { CityBatch, type Mark } from './cityBatch';
import { feature, viaduct } from './features';
import { furniture, span } from './props';
import type { Theme } from './themes';

export const CROSSING_X = -33;
export const BUS_STOP_X = 38;
const REACH = 88;

export interface Street {
  group: THREE.Group;
  /** The +x neighbour. It stands between the room camera and the cafe, so it sinks to a roof garden at street level in that view. */
  fold: { group: THREE.Group; marks: Mark[]; drop: number };
  marks: Mark[]; road: THREE.MeshStandardMaterial; dispose(): void;
}

export function buildStreet(t: Theme): Street {
  const b = new CityBatch(), beside = new CityBatch(), rand = makeRandom(t.id * 1009);
  pavements(b, t, rand);
  const drop = buildings(b, beside, t, rand);
  feature(b, t, rand);
  if (t.id === 9) viaduct(b);
  fixtures(b, t, rand);
  const group = b.build(), fold = { group: beside.build(), marks: beside.marks, drop };
  group.add(fold.group);
  const road = buildRoad(rand);
  group.add(road.mesh);
  return { group, fold, marks: b.marks, road: road.material, dispose() { road.mesh.geometry.dispose(); road.material.dispose(); disposeGroup(group); } };
}

/** The road has its own material so rain can make it shine. */
function buildRoad(rand: () => number): { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial } {
  const b = new CityBatch();
  for (let i = 0; i < 48; i++) for (let k = 0; k < 4; k++) b.block(-94 + i * 4, -0.8, 10 + k * 4, 3.98, 0.4, 3.98, { color: shade(PALETTE.asphalt, (rand() - 0.5) * 0.022) });
  for (let i = 0; i < 24; i++) b.block(-92 + i * 8, -0.4, 16, 3.2, 0.03, 0.5, { color: 0xe6e4dc });
  for (let i = 0; i < 7; i++) b.block(CROSSING_X, -0.4, 9.4 + i * 2.2, 5, 0.03, 1.2, { color: 0xe6e4dc });
  for (const [x, z] of [[-8, 14], [26, 18], [-52, 14]]) { b.round(x, -0.4, z, 1.05, 0.04, { color: 0x565b61, segments: 16 }); b.round(x, -0.36, z, 0.7, 0.03, { color: 0x44484d, segments: 16 }); }
  b.block(BUS_STOP_X, -0.4, 21.6, 12, 0.03, 0.3, { color: 0xe0b030 });
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const mesh = new THREE.Mesh(b.bake(), material);
  mesh.receiveShadow = true;
  return { mesh, material };
}

function pavements(b: CityBatch, t: Theme, rand: () => number): void {
  const strip = (x0: number, x1: number, z0: number, z1: number) => {
    const w = x1 - x0, d = z1 - z0;
    b.block((x0 + x1) / 2, -0.75, (z0 + z1) / 2, w, 0.35, d, { color: shade(t.pavement[0], -0.18), finish: 'matte' });
    for (let i = 0; i < Math.round(w / 2); i++) for (let k = 0; k < Math.round(d / 2); k++) {
      const color = pick(t.pavement, rand());
      b.block(x0 + 1 + i * 2, -0.4, z0 + 1 + k * 2, 1.96, 0.4, 1.96, { color });
      if (rand() < 0.07) b.studs(x0 + 1 + i * 2, 0, z0 + 1 + k * 2, 2, 2, { color });
    }
  };
  strip(-REACH, REACH, 0, 8);
  strip(-REACH, REACH, 24, 32);
  for (const z of [7.8, 24.2]) for (let i = 0; i < REACH / 2; i++) b.block(-REACH + 2 + i * 4, -0.7, z, 3.94, 0.74, 0.5, { color: shade(t.pavement[2], 0.08) });
  for (const x of [-60, -18, 18, 60]) for (const z of [8.3, 23.7]) b.block(x, -0.42, z, 1.6, 0.06, 0.7, { color: 0x2a2e33 });
  // Back lanes and the ground under every block.
  b.block(0, -0.9, -60, 260, 0.3, 120, { color: 0x595d61, finish: 'matte' });
  b.block(0, -1.9, 70, 260, 0.3, 92, { color: 0x4f5a4a, finish: 'matte' });
  for (const x of [-60, 60]) b.block(x + Math.sign(x) * 6, -0.5, 62, 68, 0.4, 60, { color: 0x6d7174, finish: 'matte' });
  b.block(8, -0.5, 58, 66, 0.4, 8, { color: 0x7a7e81, finish: 'matte' });
  for (const [x, z, w, d] of [[8, 72, 100, 20], [47.5, 43, 14, 22]]) b.at(x, 0, z, 0, () => { studdedPlate(b, { w, d, color: shade(PALETTE.grass, -0.03), density: 0.5 }); b.mark('snow', 0, 0.03, 0, w - 1, d - 1); });
  if (t.id !== 9) for (let x = -22; x < 56; x += 13) b.mark('tree', x, 0, 57.5 + (x % 2), 10, 3.2);
  for (const [x, z] of [[45, 37], [50, 43], [45, 50]]) b.mark('tree', x, 0, z, 11, 3.2);
  for (let i = 0; i < 9; i++) b.at(-76 + i * 17, -0.55, -27.6, 0, () => { b.block(0, 0, 0, 3, 1.8, 1.8, { color: i % 2 ? 0x2f5a41 : 0x34566f }); b.block(0, 1.8, 0, 3.2, 0.3, 2, { color: 0x2a2e33 }); });
}

/** Returns how far the +x neighbour has to sink for its parapet to end below knee height. */
function buildings(b: CityBatch, beside: CityBatch, t: Theme, rand: () => number): number {
  let serial = 0, lastWall = -1;
  const widths = t.id === 10 ? [14, 16, 12] : t.id === 2 ? [10, 12, 10] : [12, 14, 12, 16, 10];
  const next = (over: Partial<BuildingSpec>): BuildingSpec => {
    const i = serial++;
    let k = Math.floor(rand() * t.walls.length);
    if (k === lastWall) k = (k + 1) % t.walls.length;
    lastWall = k;
    const body = t.bodies[i % t.bodies.length];
    let kind = t.roofs[(i * 2 + t.id) % t.roofs.length];
    if (body === 'glass') kind = 'tower';
    if (body === 'theatre') kind = 'flat';
    const [low, high] = t.floors;
    return {
      w: widths[i % widths.length], d: 20, floors: low + Math.floor(rand() * (high - low + 1)), body, roof: kind, seed: Math.floor(rand() * 1000),
      sign: null, plain: false, sides: 'right', wall: t.walls[k], ...over,
    };
  };
  const row = (from: number, to: number, z: number, turn: number, change: (x: number, index: number) => Partial<BuildingSpec>, gapEvery = 99) => {
    const dir = Math.sign(to - from);
    let x = from, index = 0;
    while ((to - x) * dir > 6) {
      const spec = next({});
      Object.assign(spec, change(x, index));
      // Gabled fronts have no room for rooftop letters.
      if (spec.sign && (spec.roof === 'stepped' || spec.roof === 'pitched')) spec.roof = 'flat';
      const center = x + (dir * spec.w) / 2, into = spec.roof === 'garden' ? beside : b;
      into.at(center, 0, z, turn, () => building(into, t, spec));
      x += dir * (spec.w + 0.1 + (index % gapEvery === gapEvery - 1 ? 4 : 0));
      index++;
    }
  };
  const signs = [...t.signs];
  const sign = () => signs.splice(Math.floor(rand() * signs.length), 1)[0] ?? null;
  const max = t.floors[1], low = Math.min(3, t.floors[0]);

  // Right of the cafe stays low: both cameras look over these two to the cafe.
  row(14.6, REACH, 0, 0, (_x, i) => (i === 0 ? { floors: 2, body: 'shop', roof: 'garden', w: 12 } : i === 1 ? { floors: 1, body: 'shop', roof: 'flat', low: true, w: 12 } : { sign: i === 2 || i === 4 ? sign() : null }));
  row(-14.6, -REACH, 0, 0, (_x, i) => (i === 0 ? { floors: Math.min(4, Math.max(low, max - 1)), sides: 'right', sign: sign() } : { sign: i === 2 ? sign() : null }));
  row(-92, 72, -33, 0, (_x, i) => ({ plain: true, d: 18, floors: Math.max(low, max) + (t.id === 10 && i % 3 === 0 ? 3 : 0), sign: i === 6 || i === 9 ? sign() : null }), 4);
  row(-104, 48, -63, 0, (_x, i) => ({ plain: true, d: 18, floors: max + (i % 3 === 1 ? 1 : 0) + (t.id === 10 ? (i % 2) * 4 : 0), roof: i % 2 ? 'flat' : t.roofs[0] === 'eave' ? 'eave' : 'mansard' }), 5);
  // Across the road: fronts face the cafe, and an opening in the middle keeps the view through the park.
  row(-25, -REACH, 32.4, Math.PI, () => ({ sides: 'left', floors: Math.min(3, max) }));
  row(55, REACH, 32.4, Math.PI, () => ({ sides: 'right', floors: low }));
  return GROUND_H + FLOOR_H + 0.6;
}

function fixtures(b: CityBatch, t: Theme, rand: () => number): void {
  const lamp = (x: number, z: number, turn: number) => {
    b.at(x, 0, z, turn, () => {
      lampPost(b, { color: t.lamp, arms: t.lampArms });
      b.mark('pool', 0, -0.33, 3, 17, 15);
      if (t.lampArms === 2) b.mark('pool', 0, 0.05, -3, 13, 9);
      b.mark('snow', 0, 13.46, 2.4, 0.9, 1.9);
      if (t.lampArms === 1) return;
      b.block(0, 8.4, 0, 0.2, 0.2, 2.6, { color: t.lamp });
      b.block(0, 5.4, 0.9, 0.1, 3, 1.1, { color: t.accent });
    });
  };
  for (const x of [-72, -46, -21, 30, 51, 72]) lamp(x, 7.1, 0);
  for (const x of [-60, -33 + 6, -8, 16, 34, 58]) lamp(x, 24.9, Math.PI);
  const kinds = t.furniture;
  let i = 0;
  for (let x = 25; x < 84; x += 8.5) for (const side of [1, -1]) {
    if (Math.abs(side * x - CROSSING_X) < 5) continue;
    const kind = kinds[i++ % kinds.length];
    if (i % 4 === 3) continue;
    b.at(side * x, 0, 6.3, kind === 'bench' ? Math.PI : 0, () => furniture(b, kind, t, rand));
  }
  for (let x = -80; x < 84; x += 11) {
    if (Math.abs(x - CROSSING_X) < 5 || Math.abs(x - BUS_STOP_X) < 7) continue;
    b.at(x, 0, 30.4, Math.PI, () => furniture(b, kinds[i++ % kinds.length], t, rand));
  }
  for (let x = 29; x < 86; x += t.treeEvery) for (const side of [1, -1]) {
    const px = side * x;
    // The room camera looks in over the pavement just right of the cafe.
    if (Math.abs(px - CROSSING_X) < 4.5 || (px > 0 && px < 36)) continue;
    treePit(b, px, 6.4, t, rand);
  }
  for (let x = -80; x < 86; x += t.treeEvery * 1.2) if (Math.abs(x - CROSSING_X) > 5 && Math.abs(x - 16) > 3 && Math.abs(x + 8) > 3) treePit(b, x, 26.4, t, rand);
  b.at(BUS_STOP_X, 0, 27, Math.PI, () => {
    for (const x of [-3, 3]) b.block(x, 0, -1, 0.25, 5.6, 0.25, { color: 0x2a2e33 });
    b.block(0, 0.8, -1, 5.8, 4, 0.1, { color: 0xbfe0e8, finish: 'glass' });
    b.block(0, 5.6, 0, 7, 0.3, 3, { color: 0x34393b });
    b.block(0, 1.2, -0.5, 4.6, 0.2, 0.9, { color: PALETTE.wood });
    b.block(4.4, 0, 1.4, 0.2, 6.2, 0.2, { color: 0x2a2e33 });
    b.block(4.4, 5.2, 1.4, 1.3, 1.3, 0.2, { color: t.accent });
    b.mark('snow', 0, 5.92, 0, 6.8, 2.8);
  });
  for (const x of [-50, -40, 35, 48]) span(b, t.spans, x, 1, 31, 15.5, t.accent);
  if (t.id === 3) span(b, t.spans, -20, 1, 31, 16.5, t.accent);
}
function treePit(b: CityBatch, x: number, z: number, t: Theme, rand: () => number): void {
  b.block(x, 0, z, 2.6, 0.16, 2.6, { color: 0x34393b });
  b.at(x, 0.14, z, 0, () => studdedPlate(b, { w: 2, d: 2, color: 0x5b4030 }));
  if (t.trees === 'cypress' || (t.trees === 'mixed' && rand() < 0.35)) b.mark('cypress', x, 0.2, z, 12 + Math.floor(rand() * 3) * 1.5, 1.6);
  else { b.mark('tree', x, 0.2, z, 11, 3.2); b.mark('litter', x, 0.03, z, 9, 3.2); }
}
