/** Every kit part once. A working example of the API and a quick check after changing it. */
import * as THREE from 'three';
import type { FigurePose, HairStyle, WorldModule } from '../contract';
import {
  awning, BrickBatch, brickDoor, brickSign, brickWall, brickWindow, cafeTable, chair, cornice, cypress, flowerBox, lampPost, leafTree, MinifigCrowd, PALETTE, paving,
  railing, roofVent, skylight, stoop, studdedPlate,
} from '../bricks';
import { randomLook, staffLook } from '../looks';
import { makeRandom } from '../rng';

function townhouse(b: BrickBatch, color: number, seed: number): void {
  const w = 14, floors = 3, floor = 8;
  const openings = brickWall(b, {
    w, h: floors * floor, color, seed, accents: [0x7c3a2c],
    openings: [{ x: -4, y: 0, w: 2.5, h: 6.4 }, { x: 2.5, y: 1.6, w: 6, h: 4.8 }, ...[1, 2].flatMap((f) => [-4, 0, 4].map((x) => ({ x, y: f * floor + 1.6, w: 2, h: 4 })))],
  });
  brickDoor(b, { ...openings[0], color: PALETTE.darkGreen, transom: true });
  brickWindow(b, { ...openings[1], frame: PALETTE.cream, style: 'shop' });
  for (const o of openings.slice(2)) {
    brickWindow(b, { ...o, frame: PALETTE.white, lintel: PALETTE.cream, shutters: seed % 2 ? PALETTE.darkGreen : null });
    flowerBox(b, { x: o.x, y: o.y - 0.3, w: 2.2 });
  }
  awning(b, { x: 2.5, y: 7.6, w: 7, colors: [PALETTE.brickRed, PALETTE.cream] });
  cornice(b, { y: floors * floor, w, color: PALETTE.cream });
  b.block(0, floors * floor - 0.4, -6, w, 0.4, 11, { color: PALETTE.pavementDark });
  b.at(-3, floors * floor, -5, 0, () => roofVent(b));
  b.at(3, floors * floor, -6, 0, () => skylight(b));
}
export function createGallery(): WorldModule {
  const group = new THREE.Group(), b = new BrickBatch();
  b.at(0, 0, 6, 0, () => paving(b, { w: 60, d: 12 }));
  b.at(0, 0, 20, 0, () => studdedPlate(b, { w: 60, d: 16, color: PALETTE.grass }));
  b.at(-15, 0, 0, 0, () => townhouse(b, PALETTE.brickRed, 1));
  b.at(0, 0, 0, 0, () => townhouse(b, PALETTE.slate, 2));
  b.at(-19, 0, 0, 0, () => stoop(b, { w: 3, steps: 3, color: PALETTE.tan }));
  brickSign(b, 'Kit 0-9 & more!', 0, 26, 0, { height: 3.5, color: PALETTE.ochre, legs: { height: 1, color: PALETTE.steel } });
  brickSign(b, 'MATCHA', 17, 9, 0, { height: 2.4, color: PALETTE.matcha, finish: 'neon', board: { color: PALETTE.black } });
  b.at(-10, 0, 10.5, 0, () => lampPost(b));
  b.at(10, 0, 10.5, 0, () => lampPost(b, { arms: 2 }));
  b.at(14, 0, 18, 0, () => leafTree(b, { season: 'spring', seed: 4 }));
  b.at(23, 0, 18, 0, () => leafTree(b, { season: 'spring', blossom: true, seed: 5 }));
  b.at(-20, 0, 18, 0, () => leafTree(b, { season: 'autumn', seed: 6 }));
  b.at(-27, 0, 18, 0, () => cypress(b));
  b.at(0, 0, 18, 0, () => { cafeTable(b, { parasol: [PALETTE.matcha, PALETTE.cream] }); b.at(-2.2, 0, 0, Math.PI / 2, () => chair(b)); });
  b.at(18, 0, 10, 0, () => railing(b, { length: 8 }));
  b.brick(20, 0, 4, 4, 2, { color: PALETTE.ochre }).slope(20, 1.38, 4, 4, 1.2, 2, { color: PALETTE.brickRed });
  group.add(b.build());

  const crowd = new MinifigCrowd(32), rand = makeRandom(7);
  const poses: FigurePose[] = ['idle', 'walk', 'wave', 'angry', 'hold', 'phone', 'work', 'sit'];
  const hair: HairStyle[] = ['short', 'side-part', 'long', 'bun', 'ponytail', 'curly', 'bald', 'short'];
  poses.forEach((pose, i) => {
    const fig = crowd.add(i === 6 ? staffLook(rand) : { ...randomLook(rand, i > 4 ? 'winter' : 'spring'), hair: hair[i] });
    fig.position.set(-9 + i * 2.6, 0, 7);
    fig.pose = pose;
    fig.expression = pose === 'angry' ? 'angry' : i % 3 === 0 ? 'happy' : i % 3 === 1 ? 'neutral' : 'worried';
    if (pose === 'sit') fig.position.set(-2.2, 0, 18), (fig.heading = Math.PI / 2);
  });
  group.add(crowd.group);
  return {
    group, anchors: { street: { position: new THREE.Vector3(30, 26, 60), target: new THREE.Vector3(0, 9, 4), fov: 34, tilt: { focus: 0.45, blur: 0.7 } } },
    update(_s, _v, dt) { crowd.update(dt); }, onEvent() {}, dispose() { crowd.dispose(); },
  };
}
