/** Everything between the districts: land, water, roads, bridges, the park and the hills. */
import * as THREE from 'three';
import { PALETTE, shade } from '../../bricks';
import { makeRandom, pick } from '../../rng';
import { AVENUE, CANAL, PARK, QUAY } from './layout';
import type { MapBatch } from './mapBatch';
import { house, lamp, parasol, palmTree, tree } from './props';

const EDGE = 0xb7b2a6;
export function buildGround(b: MapBatch): void {
  land(b);
  roads(b);
  park(b);
  suburbs(b);
  hills(b);
}
function land(b: MapBatch): void {
  const slab = (x0: number, x1: number, z0: number, z1: number) => {
    b.pattern('pavers', (x0 + x1) / 2, -2.4, (z0 + z1) / 2, x1 - x0, 2.4, z1 - z0, 0x97999b);
    b.block((x0 + x1) / 2, -0.42, (z0 + z1) / 2, x1 - x0 + 0.5, 0.36, z1 - z0 + 0.5, { color: EDGE });
  };
  slab(-50, QUAY.east, -53, CANAL.far);
  slab(-50, QUAY.x, CANAL.near, QUAY.south);
  b.as('grass', () => {
    b.pattern('studs', -125, -2.4, -120, 350, 2.44, 134, 0x4c8a3c);
    b.pattern('studs', -175, -2.4, -15.2, 250, 2.44, 75.6, 0x4c8a3c);
    b.pattern('studs', -175, -2.4, 113.9, 250, 2.44, 172.2, 0x4c8a3c);
  });
  // Quay rail and bollards.
  for (let i = 0; i < 16; i++) b.round(QUAY.x + 0.4 + i * 2, 0, CANAL.far - 0.3, 0.16, 0.4, { color: 0x2a2e33, segments: 8 });
  for (let i = 0; i < 12; i++) b.round(QUAY.x - 0.3, 0, CANAL.near + 1 + i * 2.2, 0.16, 0.4, { color: 0x2a2e33, segments: 8 });
  for (let i = 0; i < 16; i++) b.block(-30 + i * 2.9, 0, CANAL.far - 0.25, 2.7, 0.09, 0.09, { color: 0x2a2e33 }).block(-31.4 + i * 2.9, 0, CANAL.far - 0.25, 0.12, 0.6, 0.12, { color: 0x2a2e33 });
}
function roads(b: MapBatch): void {
  const { x, z, width } = AVENUE, asphalt = PALETTE.asphalt, dash = PALETTE.white;
  const along = (x0: number, x1: number, at: number) => {
    b.block((x0 + x1) / 2, 0, at, x1 - x0, 0.05, width, { color: asphalt, finish: 'matte' });
    for (let k = x0 + 1; k < x1 - 1; k += 2.4) b.block(k + 0.5, 0.05, at, 1, 0.02, 0.12, { color: dash, finish: 'matte' });
  };
  const across = (z0: number, z1: number, at: number, y = 0) => {
    b.block(at, y, (z0 + z1) / 2, width, 0.05, z1 - z0, { color: asphalt, finish: 'matte' });
    for (let k = z0 + 1; k < z1 - 1; k += 2.4) b.block(at, y + 0.05, k + 0.5, 0.12, 0.02, 1, { color: dash, finish: 'matte' });
  };
  const half = width / 2;
  along(x[0] - half, x[3] + half, z[0]); along(x[0] - half, x[3] + half, z[1]); along(x[0] - half, x[3] + half, z[2]);
  along(x[0] - half, x[2] + half, z[3]);
  across(z[0], CANAL.far, x[3]);
  for (const at of [x[0], x[1], x[2]]) {
    across(z[0], CANAL.far, at);
    across(CANAL.near, z[3], at);
    // Bridge: deck, arch and parapets.
    b.block(at, -0.5, (CANAL.far + CANAL.near) / 2, width + 0.8, 0.5, 6, { color: 0xc4b79c });
    b.block(at, 0, (CANAL.far + CANAL.near) / 2, width, 0.05, 6, { color: asphalt, finish: 'matte' });
    for (const s of [-1, 1]) {
      b.pattern('brick', at + s * (half + 0.2), 0, (CANAL.far + CANAL.near) / 2, 0.36, 0.6, 5.8, 0xb09468);
      for (const e of [-2.8, 2.8]) b.block(at + s * (half + 0.2), 0, (CANAL.far + CANAL.near) / 2 + e, 0.6, 1, 0.6, { color: 0xc4b79c });
      b.block(at + s * (half + 0.2), -2.4, (CANAL.far + CANAL.near) / 2, 0.36, 2, 1, { color: 0xb09468 });
    }
  }
  for (const zx of [z[0], z[1], z[2]]) for (const ax of x) for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) b.block(ax - 1.3 + i * 0.65, 0.055, zx + s * 2.3, 0.34, 0.02, 0.9, { color: dash, finish: 'matte' });
  }
  for (const ax of x) for (const zz of [-42, -33, -18, -8, 8, 16]) lamp(b, ax + 1.95, zz, -Math.PI / 2, 3.2);
}
function park(b: MapBatch): void {
  b.at(PARK.x, 0, PARK.z, 0, () => {
    b.as('grass', () => { b.pattern('studs', 0, 0, -0.9, 27.6, 0.3, 20.4, PALETTE.grass); });
    b.round(0, 0.3, 0, 4.6, 0.07, { color: 0xd8cbb0 });
    for (const [x, z, w, d] of [[0, -6.4, 1.7, 8.6], [0, 6.2, 1.7, 5.6], [-9, 0, 9.4, 1.7], [9, 0, 9.4, 1.7]]) b.block(x, 0.3, z, w, 0.06, d, { color: 0xd8cbb0 });
    b.pattern('water', -8.6, 0.3, 5, 7, 0.08, 4.6, 0x4aa3bd);
    for (let i = 0; i < 12; i++) b.block(-12.1 + (i % 6) * 1.4, 0.3, i < 6 ? 2.6 : 7.4, 1.3, 0.3, 0.5, { color: shade(0x9a9da0, (i % 3) * 0.03) });
    b.block(8.6, 0.32, 5, 2.6, 0.06, 2, { color: 0xd8432f });
    for (let i = 0; i < 4; i++) b.block(7.7 + i * 0.6, 0.38, 5, 0.22, 0.02, 2, { color: PALETTE.white });
    b.block(9.4, 0.38, 4.6, 0.6, 0.4, 0.45, { color: 0xc9a26b });
    for (const [x, z, c] of [[5.8, -4, 0xd8432f], [8.4, -5.6, 0xe0a030], [11, -3.8, 0x3f88a5]]) parasol(b, x, z, [c, PALETTE.white]);
    const rand = makeRandom(41);
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1, x = side * (3 + rand() * 10), z = i < 14 ? -10.4 + rand() * 2.4 : 8 + rand() * 0.8;
      if (i % 5 === 4) palmTree(b, x, z, 3.6, 0.3); else tree(b, x, z, 200 + i, { blossom: i % 3 === 0, y: 0.3, h: i < 14 ? 3 : 1.9, r: i < 14 ? 1.3 : 0.8 });
    }
    for (const [x, z] of [[-4, -4], [4, 4], [-4, 4], [4, -4]]) lamp(b, x, z);
  });
}
/** Low houses around the city, so the model has no hard edge. They carry no sites. */
function suburbs(b: MapBatch): void {
  const rand = makeRandom(77), walls = [0xf0b93f, 0x6fb7a8, 0xef8f7a, 0x7fb2dc, 0xf3e6c4, 0xa9c98a];
  for (let i = 0; i < 26; i++) {
    const x = -57 - Math.floor(i / 9) * 8, z = -46 + (i % 9) * 11.6;
    if ((z > 15 && z < 36) || (i < 9 && z > -36 && z < -14)) continue;
    house(b, x + rand() * 2, z, { w: 3.4 + rand(), d: 3.6, storeys: i % 5 === 0 ? 6 : 2, color: pick(walls, rand()), roof: i % 5 === 0 ? 'flat' : 'gable', roofColor: pick([0xb5613c, 0xa8532f, 0x5b7a86], rand()), seed: 700 + i });
    if (i % 3) palmTree(b, x - 3.4, z + 1.5, 3.4); else tree(b, x - 3.4, z + 1.5, 300 + i);
  }
  for (let i = 0; i < 9; i++) if (i < 4) house(b, -44 + i * 9.6 + rand() * 2, -58, { w: 4, d: 3.6, storeys: 2, color: pick(walls, rand()), roof: 'gable', roofColor: 0x9a4a35, seed: 740 + i });
}
function hills(b: MapBatch): void {
  const rand = makeRandom(5);
  const mound = (x: number, z: number, r: number, layers: number) => {
    b.as('grass', () => { for (let i = 0; i < layers; i++) b.round(x + i * 0.6, i * 1.3, z - i * 0.7, r * (1 - i / (layers + 1)), 1.3, { color: shade(0x4c8a3c, -0.02 + i * 0.022), segments: 16, flat: true }); });
  };
  for (const [x, z, r, n] of [[-46, -84, 17, 5], [-14, -96, 22, 6], [62, -98, 20, 5], [-88, -60, 18, 4], [-98, -8, 15, 4], [-90, 60, 20, 4], [96, -104, 16, 4]]) mound(x, z, r, n);
  // KL Tower on its green knoll in the park, in sight from every district.
  b.at(PARK.x - 9.6, 0.2, PARK.z - 6.4, 0, () => {
    b.as('grass', () => { b.round(0, 0, 0, 3.4, 1.4, { color: 0x4c8a3c, rTop: 2.2, segments: 16, flat: true }); });
    b.round(0, 1.4, 0, 0.85, 8.6, { color: 0xe6e1d4, rTop: 0.55, segments: 16 });
    b.round(0, 10, 0, 0.7, 0.9, { color: 0xd9d2c0, rTop: 1.7, segments: 18 });
    b.round(0, 10.9, 0, 1.8, 0.95, { color: PALETTE.warmLight, finish: 'window', segments: 18 });
    b.round(0, 11.85, 0, 1.9, 0.4, { color: 0xb5613c, rTop: 1.5, segments: 18 });
    b.round(0, 12.25, 0, 0.9, 0.7, { color: 0xe6e1d4, rTop: 0.35, segments: 14 });
    b.round(0, 12.95, 0, 0.18, 4, { color: 0xd8432f, rTop: 0.04, segments: 8 });
  });
  for (let i = 0; i < 130; i++) {
    const back = i % 3 !== 0, x = back ? -100 + rand() * 146 : -66 - rand() * 50, z = back ? -64 - rand() * 12 : -50 + rand() * 120;
    if ((z > 17 && z < 33) || (back && x > 6 && x < 58)) continue;
    if (i % 3 === 1) palmTree(b, x, z, 4 + rand() * 2.4); else tree(b, x, z, 400 + i, { h: 3 + rand(), r: 1.3 });
  }
}
export function buildWater(material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), material);
  mesh.position.y = -1.3;
  mesh.receiveShadow = true;
  return mesh;
}
