/** The bar along the back wall: one crafted station per STATIONS column, its click targets and its live details. */
import * as THREE from 'three';
import type { GameState, PickId, StationId, UpgradeId, WorldView } from '../../contract';
import { KETTLE, SHIFT, VESSELS } from '../../data';
import { BrickBatch, brickSign, cached, disposeGroup, normalize, ownMaterial, PALETTE, shade, solidMaterial } from '../../bricks';
import { cellCenter, stationCell } from '../../floor';
import { hitBox, type Pools } from './decor';
import { COUNTER, damp, STATION_FOR, STATION_IDS, stationX } from './layout';
import { Emitter, type Puffs } from './particles';
import * as model from './toolModels';
import { makeVessel } from './vessels';

const { black: BLACK, blackSoft: SOFT, blackEdge: EDGE, wood: WOOD, woodDark: DARK, steel: STEEL, gold: GOLD } = PALETTE;
const matte = { finish: 'matte' as const }, metal = { finish: 'metal' as const };
const TOP = COUNTER.top, Z = COUNTER.z;
const at = (id: StationId, dx = 0, dz = 0, y: number = TOP): THREE.Vector3 => new THREE.Vector3(stationX(id) + dx, y, Z + dz);

/** Cabinet fronts, one per grid column from -x to +x. Local x is centred on the column, z = 0 is the front face. */
const doors = (b: BrickBatch) => { for (const s of [-1, 1]) { b.block(s * 0.47, 0.3, 0.04, 0.86, 2.1, 0.12, { color: SOFT, ...matte }); b.block(s * 0.16, 1.5, 0.12, 0.08, 0.5, 0.1, { color: GOLD, ...metal }); } };
const drawers = (b: BrickBatch, n = 3, color: number = SOFT) => { for (let i = 0; i < n; i++) { const h = 2.14 / n; b.block(0, 0.28 + i * h, 0.04, 1.84, h - 0.08, 0.12, { color, ...matte }); b.block(0, 0.28 + (i + 0.55) * h, 0.12, 0.5, 0.09, 0.1, { color: GOLD, ...metal }); } };
const slats = (b: BrickBatch) => { for (let i = 0; i < 6; i++) b.block(-0.78 + i * 0.31, 0.26, 0.05, 0.22, 2.18, 0.14, { color: shade(0x7a5136, (i % 2) * 0.03) }); };
const steelFront = (b: BrickBatch) => { b.block(0, 0.26, 0.04, 1.86, 2.18, 0.12, { color: STEEL, ...metal }); for (const y of [0.98, 1.72]) { b.block(0, y, 0.1, 1.7, 0.05, 0.08, { color: 0x70777c, ...metal }); b.block(0, y + 0.3, 0.12, 0.7, 0.1, 0.12, { color: BLACK }); } };
const cubby = (b: BrickBatch) => {
  b.block(0, 0.26, 0.02, 1.86, 2.18, 0.06, { color: 0x0d0f0f, ...matte });
  b.block(0, 1.3, 0.12, 1.86, 0.1, 0.26, { color: WOOD });
  b.block(0, 0.26, 0.12, 1.86, 0.1, 0.26, { color: WOOD });
  for (let i = 0; i < 3; i++) { b.round(-0.58 + i * 0.58, 0.36, 0.14, 0.2, 0.32, { color: [PALETTE.cream, PALETTE.matcha, PALETTE.white][i], rTop: 0.25, segments: 12 }); b.round(-0.58 + i * 0.58, 1.4, 0.14, 0.17, 0.5, { color: [GOLD, PALETTE.cream, PALETTE.matchaDeep][i], segments: 12 }); }
};
const fridge = (b: BrickBatch) => {
  b.block(0, 0.26, 0.02, 1.86, 2.18, 0.06, { color: 0xbfe9f5, finish: 'neon' });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    b.round(-0.63 + i * 0.42, 0.4 + r * 1.02, 0.14, 0.15, 0.5, { color: r ? 0xf6f0e2 : i % 2 ? 0xd8344a : 0xf6f0e2, segments: 10 });
    b.round(-0.63 + i * 0.42, 0.9 + r * 1.02, 0.14, 0.09, 0.18, { color: i % 2 ? PALETTE.matcha : 0x4f8fc4, segments: 8 });
  }
  b.block(0, 1.32, 0.14, 1.7, 0.06, 0.24, { color: STEEL, ...metal });
  for (const s of [-1, 1]) b.block(s * 0.9, 0.26, 0.16, 0.1, 2.18, 0.3, { color: BLACK });
  b.block(0.72, 0.9, 0.34, 0.08, 0.9, 0.1, { color: STEEL, ...metal });
};
const FRONTS: ((b: BrickBatch) => void)[] = [doors, drawers, cubby, doors, (b) => drawers(b, 4, 0x33402f), steelFront, drawers, slats, doors, fridge, steelFront, drawers];

function bar(b: BrickBatch): void {
  const { left, right, back, front } = COUNTER, w = right - left, cx = (left + right) / 2, d = front - back;
  b.block(cx, 0, Z - 0.1, w, 0.26, d - 0.4, { color: 0x0f1111, ...matte });
  b.block(cx, 0.26, Z - 0.05, w, TOP - 0.5, d - 0.12, { color: BLACK, ...matte });
  b.block(cx, TOP - 0.24, Z + 0.04, w + 0.12, 0.24, d + 0.18, { color: DARK, bevel: 0.06 });
  for (let i = 0; i < 4; i++) b.block(cx, TOP - 0.02, back + 0.26 + i * 0.5, w, 0.025, 0.46, { color: shade(0x6b452c, (i % 2) * 0.02) });
  b.block(cx, TOP - 0.36, front + 0.05, w, 0.12, 0.12, { color: PALETTE.matcha, finish: 'lamp' });
  FRONTS.forEach((fn, col) => b.at(-12 + col * 2, 0, front - 0.1, 0, () => fn(b)));
  // Anti-slip runner in the lane.
  b.block(-1, 0, -18, 23.6, 0.05, 1.5, { color: 0x1b1f1e, ...matte });
  for (const s of [-1, 1]) b.block(-1, 0.01, -18 + s * 0.68, 23.4, 0.05, 0.08, { color: PALETTE.matchaDeep, ...matte });
}
/** Shelves, lamps and the menu on the walls. They stay clear of the drink bubble, which opens in front of them. */
function walls(b: BrickBatch): void {
  const shelf = (x: number, y: number, w: number) => {
    b.block(x, y, -20.6, w, 0.14, 0.8, { color: WOOD });
    for (const s of [-1, 1]) b.block(x + s * (w / 2 - 0.3), y - 0.4, -20.8, 0.12, 0.42, 0.36, { color: BLACK });
  };
  shelf(-8, 4.9, 4.2);
  shelf(-3, 5.1, 3.4);
  shelf(7, 5.1, 4.2);
  const tins = [PALETTE.matchaDeep, 0x7a4526, PALETTE.cream, PALETTE.matcha, 0xb23a32];
  for (let i = 0; i < 6; i++) {
    b.round(-4.3 + i * 0.52, 5.24, -20.6, 0.21, 0.6 + (i % 3) * 0.14, { color: tins[i % 5], segments: 14 });
    b.round(-4.3 + i * 0.52, 5.84 + (i % 3) * 0.14, -20.6, 0.23, 0.08, { color: GOLD, ...metal, segments: 14 });
  }
  for (let i = 0; i < 7; i++) {
    b.round(5.3 + i * 0.56, 5.24, -20.6, 0.17, 0.62, { color: [0xc92a42, 0xd9a93a, 0x7a4526, 0x5f9a2c, 0xf3f1ea, 0x3a2a2a, 0xd77a96][i], segments: 12 });
    b.round(5.3 + i * 0.56, 5.86, -20.6, 0.08, 0.26, { color: BLACK, segments: 8 });
  }
  // Menu board between the kettle and the whisking mat.
  b.at(1.9, 4.7, -20.9, 0, () => {
    b.block(0, 0, 0, 3.9, 3, 0.14, { color: WOOD });
    b.block(0, 0.14, 0.05, 3.6, 2.72, 0.12, { color: 0x1c2322, ...matte });
    brickSign(b, 'MENU', 0, 2.1, 0.1, { height: 0.5, color: PALETTE.matchaPale, depth: 0.05 });
    for (let i = 0; i < 4; i++) {
      b.round(-1.4, 0.34 + i * 0.42, 0.12, 0.13, 0.06, { color: [PALETTE.matcha, 0x8a4f26, 0xd8344a, PALETTE.cream][i], rot: [Math.PI / 2, 0, 0], segments: 12 });
      b.block(-0.35, 0.3 + i * 0.42, 0.12, 1.5 - (i % 2) * 0.3, 0.1, 0.04, { color: PALETTE.cream });
      b.block(1.25, 0.3 + i * 0.42, 0.12, 0.4, 0.1, 0.04, { color: GOLD });
    }
  });
  for (const x of [-11.4, -5.5, 4.5, 11.6]) sconce(b, x, -20.6);
  // -x wall: a moon window, the trophy shelf and two lamps.
  b.at(-12.95, 5.2, -10.8, Math.PI / 2, () => {
    b.round(0, 0, 0, 2.3, 0.14, { color: DARK, rot: [Math.PI / 2, 0, 0], segments: 40 });
    b.round(0, 0, 0.08, 2.02, 0.1, { color: 0xa08c62, finish: 'lamp', rot: [Math.PI / 2, 0, 0], segments: 40 });
    for (const x of [-0.7, 0.7]) b.block(x, -1.9, 0.2, 0.1, 3.8, 0.1, { color: BLACK });
    for (const y of [-0.75, 0.65]) b.block(0, y, 0.2, 3.8, 0.1, 0.1, { color: BLACK });
    b.add(cached('moon-branch', () => normalize(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.7, -1, 0], [-0.8, -0.35, 0.05], [0.1, 0.1, 0], [1.1, 0.75, 0.05]].map((p) => new THREE.Vector3(...p as [number, number, number]))), 12, 0.07, 6))), 0, 0, 0.34, { color: 0x3a2a20 });
    for (let i = 0; i < 16; i++) b.leaf(-1.2 + i * 0.15, -0.55 + i * 0.085, 0.36, 0.34, { color: i % 3 ? PALETTE.matcha : PALETTE.matchaDeep, rot: [-1.1, i * 1.3, 0] });
  });
  b.block(-12.6, 3.88, -14.02, 0.8, 0.14, 6.4, { color: WOOD });
  for (const z of [-16.9, -14, -11.1]) b.block(-12.85, 3.46, z, 0.3, 0.42, 0.12, { color: BLACK });
}
function sconce(b: BrickBatch, x: number, z: number): void {
  b.block(x, 6.9, z - 0.2, 0.16, 0.16, 0.7, { color: BLACK });
  b.round(x, 5.7, z + 0.1, 0.36, 0.22, { color: 0xb5894e, rTop: 0.44, finish: 'lamp', segments: 14 });
  b.round(x, 5.92, z + 0.1, 0.44, 0.62, { color: 0xb5894e, finish: 'lamp', segments: 14 });
  b.round(x, 6.54, z + 0.1, 0.44, 0.22, { color: 0xb5894e, rTop: 0.34, finish: 'lamp', segments: 14 });
  for (const y of [5.86, 6.2, 6.5]) b.round(x, y, z + 0.1, 0.46, 0.05, { color: 0xb98d55, segments: 14 });
  b.round(x, 6.74, z + 0.1, 0.2, 0.18, { color: BLACK, segments: 10 });
}
/** Loose things on the bar that never move. */
function clutter(b: BrickBatch): void {
  // Sink with an arched tap and a drying rack.
  const s = at('sink');
  b.block(s.x, TOP - 0.01, s.z, 1.7, 0.08, 1.5, { color: STEEL, ...metal });
  b.block(s.x, TOP + 0.06, s.z + 0.05, 1.3, 0.03, 1.05, { color: 0x3d6370 });
  for (const [x, z, w, d] of [[0, 0.62, 1.6, 0.14], [0, -0.52, 1.6, 0.14], [0.73, 0.05, 0.14, 1.2], [-0.73, 0.05, 0.14, 1.2]]) b.block(s.x + x, TOP + 0.06, s.z + z, w, 0.14, d, { color: STEEL, ...metal });
  b.round(s.x, TOP, s.z - 0.72, 0.13, 0.9, { color: GOLD, ...metal });
  b.add(cached('tap-arch', () => normalize(new THREE.TorusGeometry(0.36, 0.08, 8, 18, Math.PI).rotateY(Math.PI / 2))), s.x, TOP + 0.9, s.z - 0.36, { color: GOLD, ...metal });
  b.round(s.x - 0.66, TOP, s.z - 0.75, 0.16, 0.5, { color: 0x7ec07a, segments: 12 });
  b.block(-10, TOP, Z - 0.1, 1.7, 0.1, 1.5, { color: 0x2d3231 });
  for (let i = 0; i < 5; i++) b.block(-10.6 + i * 0.3, TOP + 0.1, Z - 0.6, 0.05, 0.4, 0.05, { color: STEEL, ...metal });
  // Mats that frame each station.
  b.block(stationX('shelf'), TOP, Z, 3.3, 0.06, 1.5, { color: DARK });
  b.block(stationX('powder'), TOP, Z, 1.8, 0.06, 1.6, { color: 0x24332a, ...matte });
  b.block(stationX('whisk'), TOP, Z + 0.05, 2.5, 0.07, 1.6, { color: 0xb3ad6c, ...matte });
  for (const k of [-1, 1]) b.block(stationX('whisk') + k * 1.18, TOP + 0.01, Z + 0.05, 0.16, 0.08, 1.62, { color: 0x24332a, ...matte });
  for (let i = 0; i < 6; i++) b.block(stationX('whisk') - 0.85 + i * 0.34, TOP + 0.06, Z + 0.05, 0.04, 0.02, 1.5, { color: 0x8f8a52, ...matte });
  b.block(stationX('pour'), TOP, Z, 1.9, 0.06, 1.6, { color: 0x2a3336 });
  // Bamboo scoop and a folded cloth by the whisk.
  b.block(stationX('whisk') + 0.75, TOP + 0.08, Z + 0.45, 0.09, 0.05, 1, { color: 0xd2ae66, rot: [0, 0.5, 0] });
  b.block(stationX('whisk') - 0.8, TOP + 0.07, Z + 0.5, 0.6, 0.12, 0.45, { color: 0xb23a32, ...matte, rot: [0, 0.2, 0] });
  // Toppings tubs.
  for (let i = 0; i < 2; i++) { b.round(stationX('finish') + 0.35 + i * 0.5, TOP, Z - 0.65, 0.22, 0.34, { color: PALETTE.white, segments: 12 }); b.sphere(stationX('finish') + 0.35 + i * 0.5, TOP + 0.3, Z - 0.65, 0.19, { color: [0xd8344a, 0x8a4f26][i], faceted: true }); }
  // Tray mats.
  for (const x of [0, 4]) { b.block(x, TOP, Z, 1.8, 0.04, 1.6, { color: 0x1d2120, ...matte }); b.block(x, TOP + 0.02, Z + 0.72, 1.6, 0.04, 0.06, { color: PALETTE.matcha }); }
  // Till at the end of the bar.
  b.at(9.95, TOP, Z + 0.1, 0.25, () => {
    b.block(0, 0, 0, 1.2, 0.26, 1.1, { color: BLACK });
    b.block(0, 0.26, -0.1, 0.24, 0.36, 0.24, { color: EDGE });
    b.block(0, 0.5, -0.05, 1.15, 0.84, 0.14, { color: BLACK, rot: [-0.25, 0, 0] });
    b.block(0, 0.58, 0.04, 0.96, 0.66, 0.05, { color: 0x3c6b22, finish: 'neon', rot: [-0.25, 0, 0] });
  });
}
const heap = () => cached('bar-heap', () => normalize(new THREE.ConeGeometry(0.4, 0.3, 12).translate(0, 0.15, 0)));

export class Stations {
  readonly group = new THREE.Group();
  private readonly points = new Map<PickId, THREE.Vector3>();
  private readonly shelfVessels: THREE.Group[] = [];
  private readonly sieves = [model.sieve(false), model.sieve(true)];
  private readonly whisks = [model.whisk(false), model.whisk(true)];
  private readonly kettles = [model.kettle(false, false), model.kettle(true, false), model.kettle(false, true), model.kettle(true, true)];
  private readonly kettleHome: THREE.Vector3;
  private readonly matcha: THREE.Group;
  private readonly hojicha: THREE.Group;
  private readonly carton: THREE.Group;
  private readonly syrup: THREE.Group;
  private readonly shaker: THREE.Group;
  private readonly chosen: { id: PickId; mesh: THREE.Group; y: number }[] = [];
  private readonly gauge: THREE.Mesh[] = [];
  private readonly gaugeMaterial = ownMaterial(PALETTE.matcha);
  private readonly coil = ownMaterial(0x180c09);
  private readonly spot: THREE.Mesh;
  private readonly spotMaterial = new THREE.MeshBasicMaterial({ color: 0xa6e05a, transparent: true, depthWrite: false });
  private readonly arrow: THREE.Mesh;
  private readonly steam = new Emitter();
  private flash = 0;

  constructor(private readonly puffs: Puffs, pools: Pools) {
    const b = new BrickBatch();
    bar(b);
    walls(b);
    clutter(b);
    this.group.add(b.build());
    for (const x of [-11.4, -5.5, 4.5, 11.6]) pools.add(x, -18.6, 3.2);
    pools.add(-10.4, -10.8, 4.2);

    const put = (g: THREE.Group, p: THREE.Vector3, pick: PickId | null, size: [number, number] = [0.9, 1.2], turn = 0.35): THREE.Group => {
      g.position.copy(p);
      g.rotation.y = turn;
      this.group.add(g);
      if (pick) this.target(pick, p, size);
      return g;
    };
    for (const id of STATION_IDS) {
      const x = stationX(id);
      this.points.set(`station:${id}`, new THREE.Vector3(x, 5.2, Z));
      if (id !== 'bin') this.group.add(hitBox(`station:${id}`, x, 0, Z + 0.05, 1.96, TOP + 0.05, 2.1));
    }
    VESSELS.forEach((v, i) => {
      const g = put(makeVessel(v), at('shelf', [-1.1, 0.05, 1.05][i], 0.15, TOP + 0.06), `item:${v}`, [v === 'bowl' ? 1.3 : 0.95, 1.5], 0.6);
      g.scale.setScalar(v === 'bowl' ? 0.62 : 0.72);
      this.chosen.push({ id: `item:${v}`, mesh: g, y: g.position.y });
    });
    for (let i = 0; i < SHIFT.vessels; i++) {
      const g = put(makeVessel(i % 3 === 0 ? 'bowl' : i % 3 === 1 ? 'cup' : 'glass'), new THREE.Vector3(-9.7 + i * 0.68, 5.04, -20.55), null, undefined, i);
      g.scale.setScalar(i % 3 === 0 ? 0.32 : 0.42);
      this.shelfVessels.push(g);
    }
    this.matcha = put(model.tin(PALETTE.matchaDeep, 'M'), at('powder', -0.45, -0.4, TOP + 0.06), 'powder:matcha', [0.9, 1.5]);
    this.hojicha = put(model.tin(0x7a4526, 'H'), at('powder', 0.5, -0.4, TOP + 0.06), 'powder:hojicha', [0.9, 1.5]);
    this.matcha.scale.setScalar(0.85);
    this.hojicha.scale.setScalar(0.85);
    this.sieves.forEach((g) => { put(g, at('powder', 0.35, 0.42, TOP + 0.02), null).scale.setScalar(0.68); });
    const pile = new THREE.Mesh(heap(), solidMaterial(0x86b83c, 'matte'));
    pile.position.copy(at('powder', -0.55, 0.45, TOP + 0.05));
    pile.scale.setScalar(0.6);
    this.group.add(pile);
    this.kettleHome = at('kettle', 0, -0.05, TOP + 0.22);
    this.group.add(hitBox('board', 1.9, 4.6, -20.85, 4, 3.2, 0.5), hitBox('fridge', 6, 0.1, COUNTER.front + 0.12, 1.9, 2.5, 0.5));
    this.points.set('board', new THREE.Vector3(1.9, 7.6, -20.8));
    this.points.set('fridge', new THREE.Vector3(6, 3.4, COUNTER.front));
    put(model.kettleBase(), at('kettle', 0, -0.05), 'kettle', [1.9, 1.9], 0).scale.set(0.88, 0.9, 0.86);
    for (const k of this.kettles) { put(k.group, this.kettleHome, null, undefined, -0.5); k.group.scale.multiplyScalar(0.92); }
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 6, 36).rotateX(Math.PI / 2), this.coil);
    coil.position.copy(this.kettleHome);
    this.group.add(coil);
    for (let i = 0; i < 7; i++) {
      const pip = new THREE.Mesh(cached('gauge-pip', () => normalize(new THREE.BoxGeometry(0.17, 0.12, 0.05))), solidMaterial(0x2a2f2d));
      pip.position.copy(at('kettle', -0.6 + i * 0.2, 0.86, TOP + 0.09));
      this.gauge.push(pip);
      this.group.add(pip);
    }
    put(model.whiskStand(), at('whisk', 0.65, -0.4, TOP + 0.06), 'whisk', [1.1, 2.4]);
    this.whisks.forEach((g) => { put(g, at('whisk', 0.65, -0.4, TOP + 0.36), null).scale.setScalar(0.95); });
    const bowl = put(makeVessel('bowl'), at('whisk', -0.35, -0.2, TOP + 0.08), null);
    bowl.scale.setScalar(0.68);
    put(model.milkJug(), at('pour', -0.5, 0.3, TOP + 0.05), 'pour:milk', [0.95, 1.6], -0.4).scale.setScalar(0.85);
    this.carton = put(model.milkCarton(), at('pour', -0.45, -0.55, TOP + 0.05), null, undefined, 0.2);
    this.carton.scale.setScalar(0.8);
    this.syrup = put(model.syrupBottle(), at('pour', 0.5, -0.05, TOP + 0.05), 'pour:strawberry', [0.9, 1.7]);
    const ice = put(model.iceBucket(), at('finish', -0.45, 0.15), 'item:ice', [1.2, 1.4]);
    ice.scale.setScalar(0.85);
    this.shaker = put(model.sesameShaker(), at('finish', 0.55, 0.3), 'item:sesame', [0.75, 1.4]);
    this.chosen.push({ id: 'item:ice', mesh: ice, y: TOP }, { id: 'item:sesame', mesh: this.shaker, y: TOP });
    this.buildBin();

    this.spot = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.98, 40).rotateX(-Math.PI / 2), this.spotMaterial);
    this.arrow = new THREE.Mesh(cached('spot-arrow', () => normalize(new THREE.ConeGeometry(0.42, 0.7, 4).rotateX(Math.PI))), this.spotMaterial);
    this.group.add(this.spot, this.arrow);
  }
  private buildBin(): void {
    const p = at('bin', 0, 0, 0), b = new BrickBatch();
    b.round(p.x, 0, p.z, 0.72, 2.3, { color: EDGE, rTop: 0.84, segments: 20, ...matte });
    for (const y of [0.3, 1.9]) b.round(p.x, y, p.z, 0.8 + y * 0.03, 0.12, { color: PALETTE.matcha, segments: 20 });
    b.round(p.x, 2.3, p.z, 0.9, 0.16, { color: STEEL, ...metal, segments: 20 });
    b.round(p.x, 2.46, p.z, 0.6, 0.02, { color: 0x080909, segments: 20, ...matte });
    b.at(p.x, 2.4, p.z - 0.8, 0, () => b.block(0, 0, 0, 1.4, 1.3, 0.14, { color: EDGE, rot: [-0.2, 0, 0], ...matte }));
    this.group.add(b.build({ mode: 'all' }), hitBox('station:bin', p.x, 0, p.z, 1.7, 1.75, 1.7), hitBox('bin', p.x, 1.75, p.z, 1.4, 1.6, 1.4));
    this.points.set('bin', new THREE.Vector3(p.x, 3.6, p.z));
  }
  private target(pick: PickId, p: THREE.Vector3, [w, h]: [number, number]): void {
    this.group.add(hitBox(pick, p.x, TOP, p.z, w, h, w));
    this.points.set(pick, new THREE.Vector3(p.x, TOP + h + 0.2, p.z));
  }
  getPoint(id: PickId): THREE.Vector3 | null { return this.points.get(id)?.clone() ?? null; }
  kettleReady(): void { this.flash = 1; }

  update(state: Readonly<GameState>, view: WorldView, dt: number): void {
    const { shift, business } = state, upgrades: readonly UpgradeId[] = shift?.setup.upgrades ?? business.upgrades, has = (u: UpgradeId) => upgrades.includes(u);
    this.sieves.forEach((g, i) => { g.visible = i === Number(has('sieve')); });
    this.whisks.forEach((g, i) => { g.visible = i === Number(has('whisk')); });
    const kind = Number(has('gooseneck')) + 2 * Number(has('insulated'));
    this.kettles.forEach((k, i) => { k.group.visible = i === kind; });
    this.heat(shift?.kettle ?? { temp: KETTLE.room, heating: false }, shift?.setup.brokenEquipment.includes('kettle') ?? false, kind, view, dt);

    const owns = (d: string) => business.recipes.some((r) => r === d), left = shift?.stock;
    this.hojicha.visible = owns('hojicha-latte');
    this.syrup.visible = owns('strawberry-matcha');
    this.shaker.visible = owns('kuro-latte');
    // An empty tin or carton lies on its side.
    const lie = (g: THREE.Object3D, empty: boolean) => { g.rotation.z = empty ? Math.PI / 2 : 0; };
    lie(this.matcha, !!left && !!shift && left[shift.setup.matchaStock] <= 0);
    lie(this.hojicha, !!left && left.hojicha <= 0);
    lie(this.carton, !!left && left.milk <= 0);
    lie(this.syrup, !!left && left.strawberry <= 0);
    this.shelfVessels.forEach((g, i) => { g.visible = i < (shift?.cleanVessels ?? SHIFT.vessels); });

    const drink = shift?.trays[shift.activeTray]?.drink ?? null, step = drink?.steps[drink.stepIndex] ?? null;
    const next = step ? STATION_FOR[step.kind] : null;
    for (const c of this.chosen) {
      const on = step?.kind === 'vessel' ? ['item:bowl', 'item:cup', 'item:glass'].includes(c.id) : step?.kind === 'finish' && (c.id === 'item:ice' || c.id === 'item:sesame');
      c.mesh.position.y = c.y + (on ? Math.abs(Math.sin(view.time * 4 + c.mesh.position.x)) * 0.2 : 0);
    }
    const show = view.camera === 'counter' && next !== null && shift?.player?.station !== next;
    this.spot.visible = this.arrow.visible = show;
    if (show) {
      const cell = cellCenter(stationCell(next!));
      this.spot.position.set(cell.x, 0.09, cell.z);
      this.spot.scale.setScalar(1 + Math.sin(view.time * 5) * 0.08);
      this.arrow.position.set(cell.x, 5.9 + Math.sin(view.time * 5) * 0.25, Z);
      this.arrow.rotation.y = view.time * 2;
      this.spotMaterial.opacity = 0.75 + Math.sin(view.time * 5) * 0.2;
    }
  }
  private heat(kettle: { temp: number; heating: boolean }, broken: boolean, kind: number, view: WorldView, dt: number): void {
    const t = kettle.temp, good = t >= KETTLE.goodLow && t <= KETTLE.goodHigh;
    const color = t > KETTLE.goodHigh ? 0xff4a2a : good ? 0x8fd64a : 0x4aa3ff;
    this.gaugeMaterial.color.setHex(color);
    this.gaugeMaterial.emissive.setHex(color);
    this.gaugeMaterial.emissiveIntensity = kettle.heating ? 0.6 + Math.sin(view.time * 14) * 0.5 : 0.8;
    const lit = THREE.MathUtils.clamp(Math.ceil(((t - 50) / 45) * 7), 1, 7);
    this.gauge.forEach((pip, i) => { pip.material = i < lit ? this.gaugeMaterial : solidMaterial(0x2a2f2d); });
    this.coil.emissive.setHex(0xff3a10);
    this.coil.emissiveIntensity += ((kettle.heating ? 1.8 : 0) - this.coil.emissiveIntensity) * damp(6, dt);
    const { group, spout } = this.kettles[kind];
    group.position.y = this.kettleHome.y + (kettle.heating ? Math.abs(Math.sin(view.time * 40)) * 0.03 : 0);
    this.flash = Math.max(0, this.flash - dt * 2);
    const rate = broken ? 6 : Math.max(0, (t - 55) / 6) * (view.lowDetail ? 0.3 : 1) + (kettle.heating ? 9 : 0) + this.flash * 24;
    const cos = Math.cos(group.rotation.y), sin = Math.sin(group.rotation.y);
    for (let i = this.steam.take(rate, dt); i > 0; i--) this.puffs.emit(this.kettleHome.x + spout.x * cos, this.kettleHome.y + spout.y, this.kettleHome.z - spout.x * sin, 1.3 + Math.random() * 0.6, broken ? 1.5 : 0.95, broken ? 0.45 : 0.32, broken ? 0x40444a : 0xffffff, 2);
  }
  dispose(): void {
    disposeGroup(this.group);
    this.spot.geometry.dispose();
    for (const m of [this.gaugeMaterial, this.coil, this.spotMaterial]) m.dispose();
  }
}
