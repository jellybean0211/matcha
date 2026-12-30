/** Pictures of the game's own 3D models for the menus, so a table in the shop is the table in the room. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { brickSign, buildParts, cafeTable, disposeGroup, MinifigCrowd, PALETTE } from '../bricks';
import type { DrinkId, Expression, FurnitureKind, MinifigLook, StockId, UpgradeId, VesselId } from '../contract';
import { DRINK_IDS, RECIPES, UPGRADE_IDS } from '../data';
import { FURNITURE_KINDS } from '../floor';
import { MODELS } from '../world/cafe/furnitureModels';
import * as tools from '../world/cafe/toolModels';
import { makeServed } from '../world/cafe/vessels';

const SIZE = { w: 288, h: 192 }, FACE = { w: 160, h: 176 };
/** Faces taken in one drawing of the screen. More of them show their drawing first and are ready a moment later. */
const FACES_AT_ONCE = 12, MOST_FACES = 400;
const urls = new Map<string, string>(), faces = new Map<string, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; crowd: MinifigCrowd } | null = null, taken = 0, waiting = 0;

const pair = (...groups: [THREE.Object3D, number, number, number?][]): THREE.Group => {
  const g = new THREE.Group();
  for (const [o, x, z, turn = 0] of groups) { o.position.x += x; o.position.z += z; o.rotation.y += turn; g.add(o); }
  return g;
};
const cups = (): THREE.Group => buildParts((b) => {
  for (const [x, z, h] of [[-0.75, 0, 1.5], [0.05, -0.35, 1.75], [0.8, 0.1, 1.5]]) {
    b.round(x, 0, z, 0.3, h, { color: PALETTE.white, rTop: 0.42, segments: 20 });
    b.round(x, h * 0.32, z, 0.355, h * 0.34, { color: PALETTE.matcha, rTop: 0.4, segments: 20 });
    b.round(x, h, z, 0.46, 0.12, { color: PALETTE.black, segments: 20 });
  }
}, { mode: 'all' });
const drink = (id: DrinkId): THREE.Object3D => {
  const step = RECIPES[id].steps[0], g = makeServed((step.kind === 'vessel' ? step.item : 'cup') as VesselId, id, 1);
  if (id === 'kuro-latte') g.add(buildParts((b) => { for (let i = 0; i < 14; i++) b.sphere(Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), 1.08, Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), 0.035, { color: PALETTE.black }); }, { mode: 'all' }));
  if (RECIPES[id].iced) g.add(buildParts((b) => { b.round(0.18, 0.5, 0, 0.05, 1.9, { color: id === 'strawberry-matcha' ? 0xd8344a : PALETTE.matcha, rot: [0, 0, -0.16], segments: 8 }); if (id === 'strawberry-matcha') b.sphere(-0.2, 1.62, 0.1, 0.24, { color: 0xd8344a }); }, { mode: 'all' }));
  return g;
};
const TOOLS: Record<UpgradeId, () => THREE.Object3D> = {
  whisk: () => { const w = tools.whisk(true); w.rotation.z = 1; return pair([w, 0, 0]); }, sieve: () => tools.sieve(true), gooseneck: () => tools.kettle(true, false).group, insulated: () => tools.kettle(false, true).group,
  'second-tray': () => pair([buildParts((b) => { b.block(0, 0, 0, 3.4, 0.14, 2.1, { color: PALETTE.wood }); b.block(0, 0.14, 1, 3.4, 0.12, 0.1, { color: PALETTE.gold }); b.block(0, 0.14, -1, 3.4, 0.12, 0.1, { color: PALETTE.gold }); }, { mode: 'all' }), 0, 0], [lift(drink('usucha'), 0.14), -0.8, 0], [lift(drink('matcha-latte'), 0.14), 0.8, 0]),
  terrace: () => buildParts((b) => cafeTable(b, { top: PALETTE.cream, r: 1.3, leg: PALETTE.black, parasol: [PALETTE.matcha, PALETTE.white] }), { mode: 'all' }),
  neon: () => buildParts((b) => { b.block(0, 0, -0.2, 7.4, 3, 0.3, { color: PALETTE.black }); brickSign(b, 'KURO', 0, 0.6, 0, { height: 1.8, color: 0xb4f060, finish: 'neon', depth: 0.2 }); }, { mode: 'all' }),
};
const STOCK: Record<StockId, () => THREE.Object3D> = {
  'matcha-daily': () => tools.tin(PALETTE.matchaDeep, 'M'), 'matcha-premium': () => tools.tin(PALETTE.black, 'M'), hojicha: () => tools.tin(0x7a4526, 'H'),
  milk: () => pair([tools.milkCarton(), 0, 0]), strawberry: () => tools.syrupBottle(), sesame: () => tools.sesameShaker(), packaging: cups,
};
const lift = (o: THREE.Object3D, y: number) => { o.position.y = y; return o; };
function open(): NonNullable<typeof studio> {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff1d8, 3.2), fill = new THREE.DirectionalLight(0xcfe4ff, 0.9), pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.4;
  pmrem.dispose();
  sun.position.set(3, 6, 5);
  fill.position.set(-5, 2, 3);
  scene.add(sun, fill, new THREE.HemisphereLight(0xffffff, 0xb79f80, 0.7));
  return { renderer, scene, crowd: new MinifigCrowd(1, false) };
}
/** Fits the camera around the model, seen from the same corner as the room. */
function shoot(object: THREE.Object3D, size: { w: number; h: number }, from: THREE.Vector3, box = new THREE.Box3().setFromObject(object)): string {
  const { renderer, scene } = (studio ??= open());
  renderer.setSize(size.w, size.h, false);
  scene.add(object);
  object.updateMatrixWorld(true);
  const camera = new THREE.OrthographicCamera(), mid = box.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
  camera.position.copy(mid).addScaledVector(from.clone().normalize(), 40);
  camera.lookAt(mid);
  camera.updateMatrixWorld();
  let x = 0, y = 0;
  for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) { v.set(cx, cy, cz).applyMatrix4(camera.matrixWorldInverse); x = Math.max(x, Math.abs(v.x)); y = Math.max(y, Math.abs(v.y)); }
  const half = Math.max(y, (x * size.h) / size.w) * 1.04, wide = (half * size.w) / size.h;
  Object.assign(camera, { left: -wide, right: wide, top: half, bottom: -half, near: 1, far: 90 });
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  object.removeFromParent();
  return renderer.domElement.toDataURL('image/webp', 0.9);
}
const CORNER = new THREE.Vector3(0.55, 0.62, 1), FRONT = new THREE.Vector3(0.12, 0.06, 1), ABOVE = new THREE.Vector3(0.35, 1.05, 1);
/** One picture at a time, so nobody notices the work. */
const ROLL: [string, () => THREE.Object3D][] = [
  ...FURNITURE_KINDS.map((k): [string, () => THREE.Object3D] => [k, () => { const g = new THREE.Group(), extras = new THREE.Group(); g.add(buildParts((b) => MODELS[k].build(b), { mode: 'all' }), extras); MODELS[k].extras?.(extras, 0)(1, 0.016); return g; }]),
  ...UPGRADE_IDS.map((id): [string, () => THREE.Object3D] => [id, TOOLS[id]]), ...DRINK_IDS.map((id): [string, () => THREE.Object3D] => [id, () => drink(id)]),
  ...(Object.keys(STOCK) as StockId[]).map((id): [string, () => THREE.Object3D] => [`stock-${id}`, STOCK[id]]),
];
/** Call once per frame. Returns true when the menus should draw again. */
export function developPhotos(): boolean {
  const more = waiting > 0;
  taken = waiting = 0;
  const next = ROLL.shift();
  if (!next) return more;
  const object = next[1](), box = new THREE.Box3().setFromObject(object);
  urls.set(next[0], shoot(object, SIZE, next[0] === 'neon' ? FRONT : (DRINK_IDS as string[]).includes(next[0]) ? ABOVE : CORNER, box));
  disposeGroup(object as THREE.Group);
  return more || !ROLL.length || ROLL.length % 6 === 0;
}
export const photo = (id: FurnitureKind | UpgradeId | DrinkId | `stock-${StockId}`): string | null => urls.get(id) ?? null;
const HEAD = new THREE.Box3(new THREE.Vector3(-1.28, 1.55, -1), new THREE.Vector3(1.28, 4.55, 1.2));
/** Head and shoulders of a figure. null while too many are asked for at once. */
export function portrait(look: MinifigLook, expression: Expression): string | null {
  const key = `${expression}${JSON.stringify(look)}`, had = faces.get(key);
  if (had) return had;
  if (taken >= FACES_AT_ONCE) { waiting++; return null; }
  taken++;
  if (!studio && !document.createElement('canvas').getContext('webgl2')) return null;
  const { crowd } = (studio ??= open()), fig = crowd.add(look);
  Object.assign(fig, { heading: 0.22, expression, pose: 'hold', time: 0 });
  crowd.update(1);
  Object.assign(fig, { pose: 'idle', time: 0 });
  crowd.update(1);
  const url = shoot(crowd.group, FACE, FRONT, HEAD);
  crowd.remove(fig);
  if (faces.size >= MOST_FACES) faces.delete(faces.keys().next().value!);
  faces.set(key, url);
  return url;
}
