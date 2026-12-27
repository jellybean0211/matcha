/** One tray with the drink on it, in its own space: tray top at y = 0. Grows the contents smoothly. */
import * as THREE from 'three';
import type { DrinkInProgress, Tray, VesselId, WorldView } from '../../contract';
import { METERS, VESSELS } from '../../data';
import { blockGeometry, buildParts, cached, disposeGroup, normalize, ownMaterial, PALETTE, solidMaterial, sphereGeometry } from '../../bricks';
import { type DrinkLook, readDrink } from './drinkModel';
import { damp } from './layout';
import type { Crumbs, Puffs } from './particles';
import { Emitter } from './particles';
import { surfaceMaterial } from './surface';
import { LIQUID, makeVessel, SHAPES, surfaceY } from './vessels';

const ROWS = 26, SIDES = 28;
const disc = () => cached('disc', () => normalize(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2)));
const FOAM_MAX = 46, SEEDS = 34, CUBES = 5;
const dummy = new THREE.Object3D();
const golden = (i: number) => i * 2.39996;

/** Fill of every step so far. The state keeps only scores, so the view has to remember. Shared by all views of one tray. */
export class Fills {
  amounts: number[] = [];
  /** Grows when a different drink, or a remake, sits on the tray. */
  version = 0;
  private key = '';
  update(drink: DrinkInProgress | null): void {
    if (!drink) { this.key = ''; this.amounts = []; return; }
    const key = `${drink.customerId}:${drink.drink}:${drink.vessel}`;
    if (key !== this.key || drink.stepIndex < this.amounts.length - 1) {
      this.amounts = [];
      this.key = key;
      this.version++;
    }
    drink.steps.forEach((s, i) => {
      if (i < drink.stepIndex) this.amounts[i] ??= s.kind === 'vessel' || s.kind === 'finish' ? 1 : METERS[s.kind].center;
      if (i === drink.stepIndex && drink.meter) this.amounts[i] = drink.meter.value;
    });
  }
}

export class DrinkView {
  readonly group = new THREE.Group();
  look: DrinkLook | null = null;
  vessel: VesselId | null = null;
  /** Extra shake from the whisk, -1..1. */
  stir = 0;
  private version = -1;
  private readonly vessels: Record<VesselId, THREE.Group>;
  private readonly contents = new THREE.Group();
  private readonly border = ownMaterial(PALETTE.matcha);
  private readonly surface = surfaceMaterial();
  private readonly top: THREE.Mesh;
  private readonly column: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private readonly mound: THREE.Mesh;
  private readonly moundMaterial = ownMaterial(LIQUID.powderMatcha, 'matte');
  private readonly line: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private readonly foam: THREE.InstancedMesh;
  private readonly foamMaterial = ownMaterial(LIQUID.foamMatcha);
  private readonly seeds: THREE.InstancedMesh;
  private readonly ice: THREE.Mesh[] = [];
  private readonly iceMaterial = new THREE.MeshStandardMaterial({ color: 0xe4f4fa, roughness: 0.08, transparent: true, opacity: 0.72 });
  private readonly puddle: THREE.Mesh;
  private readonly puddleMaterial = new THREE.MeshStandardMaterial({ color: LIQUID.matcha, roughness: 0.1 });
  private readonly base: THREE.Group;
  private readonly steam = new Emitter();
  private shown = { level: 0, foam: 0, swirl: 0, clump: 0, mound: 0, spill: 0 };
  private readonly topColor = new THREE.Color();
  private dropIn = 1;
  private iceAge = 9;
  private seedAge = 9;
  private spin = 0;

  /** `clear` makes the walls see-through, so the level inside a tall cup can be read from any side. */
  constructor(private readonly clear = false) {
    this.base = buildParts((b) => {
      b.block(0, 0, 0, 2.7, 0.12, 2.3, { color: PALETTE.woodDark, finish: 'matte' });
      for (const s of [-1, 1]) {
        b.block(s * 1.28, 0.1, 0, 0.14, 0.16, 2.3, { color: PALETTE.black });
        b.block(0, 0.1, s * 1.08, 2.42, 0.16, 0.14, { color: PALETTE.black });
        for (const k of [-1, 1]) b.round(s * 1.12, 0.12, k * 0.92, 0.12, 0.1, { color: PALETTE.gold, finish: 'metal', segments: 10 });
      }
    }, { mode: 'all' });
    this.base.position.y = -0.12;
    const rim = new THREE.Mesh(cached('tray-rim', () => {
      const shape = new THREE.Shape([[-1.22, -1.02], [1.22, -1.02], [1.22, 1.02], [-1.22, 1.02]].map(([x, y]) => new THREE.Vector2(x, y)));
      shape.holes.push(new THREE.Path([[-1.13, -0.93], [-1.13, 0.93], [1.13, 0.93], [1.13, -0.93]].map(([x, y]) => new THREE.Vector2(x, y))));
      return normalize(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2));
    }), this.border);
    rim.position.y = 0.012;
    this.vessels = { bowl: makeVessel('bowl'), cup: makeVessel('cup', clear), glass: makeVessel('glass') };
    this.top = new THREE.Mesh(disc(), this.surface.material);
    this.top.receiveShadow = true;
    const column = new THREE.CylinderGeometry(1, 0.86, 1, SIDES, ROWS, true).translate(0, 0.5, 0);
    column.setAttribute('color', new THREE.BufferAttribute(new Float32Array(column.getAttribute('position').count * 3), 3));
    this.column = new THREE.Mesh(column, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2 }));
    this.mound = new THREE.Mesh(cached('powder-mound', () => {
      const g = new THREE.CylinderGeometry(0.06, 1, 1, 11, 3, true).toNonIndexed();
      g.translate(0, 0.5, 0).computeVertexNormals();
      return normalize(g);
    }), this.moundMaterial);
    this.line = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xa6e05a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    this.line.renderOrder = 4;
    this.foam = new THREE.InstancedMesh(sphereGeometry(0.1), this.foamMaterial, FOAM_MAX);
    this.seeds = new THREE.InstancedMesh(blockGeometry(0.1, 0.05, 0.06, 0.02), solidMaterial(0x121212), SEEDS);
    this.foam.frustumCulled = this.seeds.frustumCulled = false;
    for (let i = 0; i < CUBES; i++) {
      const cube = new THREE.Mesh(blockGeometry(0.42, 0.42, 0.42, 0.06), this.iceMaterial);
      cube.renderOrder = 2;
      this.ice.push(cube);
    }
    this.puddle = new THREE.Mesh(disc(), this.puddleMaterial);
    this.puddle.position.y = 0.022;
    this.contents.add(this.top, this.column, this.mound, this.line, this.foam, this.seeds, ...this.ice);
    this.group.add(this.base, rim, this.puddle, this.contents, ...VESSELS.map((v) => this.vessels[v]));
  }
  reset(): void { this.version = -1; this.look = null; this.vessel = null; }
  surfaceY(): number { return this.vessel ? surfaceY(this.vessel, this.shown.level) : 0.1; }
  rimY(): number { return (this.vessel ? SHAPES[this.vessel].height : 0.9); }
  /** Inside radius at the surface. */
  radius(): number { return this.vessel ? SHAPES[this.vessel].inner(this.shown.level) : 0.5; }
  /** Colour of the whisked tea, for splashes. */
  colorHex(): number { return this.topColor.getHex(); }

  /** `fx` belongs to the parent space. Without it the view stays quiet, for the small trays. */
  update(tray: Tray | null, fills: Fills, active: boolean, view: WorldView, dt: number, fx: { crumbs: Crumbs; puffs: Puffs } | null): void {
    this.border.color.setHex(active ? PALETTE.matcha : 0x3a3f3c);
    this.border.emissive.setHex(active ? 0x5f8f2f : 0);
    this.border.emissiveIntensity = active ? 0.7 + Math.sin(view.time * 3) * 0.25 : 0;

    const drink = tray?.drink ?? null, vessel = drink?.vessel ?? null;
    if (!drink) this.reset();
    const hadIce = this.look?.ice, hadSesame = this.look?.sesame, had = this.vessel;
    const fresh = drink !== null && fills.version !== this.version;
    this.version = fills.version;
    this.vessel = vessel;
    this.look = drink && vessel ? readDrink(drink, fills.amounts) : null;
    if (vessel && had !== vessel) this.dropIn = 0;
    this.dropIn = Math.min(1, this.dropIn + dt * 3.2);
    const bounce = this.dropIn < 1 ? Math.abs(Math.cos(this.dropIn * Math.PI * 1.5)) * (1 - this.dropIn) * 1.3 : 0;
    for (const v of VESSELS) {
      this.vessels[v].visible = v === vessel;
      this.vessels[v].position.set(this.stir * 0.035, bounce, 0);
    }
    this.contents.visible = this.look !== null;
    this.contents.position.set(this.stir * 0.035, bounce, 0);
    const look = this.look;
    if (!look || !vessel) {
      this.puddle.visible = false;
      this.shown = { level: 0, foam: 0, swirl: 0, clump: 0, mound: 0, spill: 0 };
      this.iceAge = this.seedAge = 9;
      return;
    }
    const k = fresh ? 1 : damp(16, dt), s = this.shown;
    for (const key of Object.keys(s) as (keyof typeof s)[]) s[key] += (look[key] - s[key]) * k;
    if (fresh) this.topColor.copy(look.top); else this.topColor.lerp(look.top, damp(8, dt));
    this.iceAge = look.ice && !hadIce && !fresh ? 0 : this.iceAge + dt;
    this.seedAge = look.sesame && !hadSesame && !fresh ? 0 : this.seedAge + dt;

    const shape = SHAPES[vessel], y = surfaceY(vessel, s.level), r = shape.inner(s.level) - 0.012;
    const wet = look.layers.length > 0;
    this.top.visible = wet;
    this.top.position.y = y;
    this.top.scale.set(r, 1, r);
    const u = this.surface.uniforms;
    this.spin += dt * (0.12 + Math.abs(this.stir) * 5 + (tray?.drink?.meter?.active ? 1.6 : 0));
    u.uTop.value.copy(this.topColor);
    u.uFoamColor.value.setHex(look.foamColor);
    u.uPowder.value.setHex(look.powderColor);
    u.uSwirl.value = s.swirl; u.uFoam.value = s.foam; u.uClump.value = s.clump; u.uTime.value = view.time; u.uSpin.value = this.spin;

    this.column.visible = wet && (vessel === 'glass' || (this.clear && vessel === 'cup'));
    if (this.column.visible) this.paintColumn(look, shape.floor, y, r);
    this.mound.visible = s.mound > 0.02;
    if (this.mound.visible) {
      const size = Math.min(1, 0.35 + s.mound * 0.65);
      this.moundMaterial.color.setHex(look.powderColor);
      this.mound.position.y = wet ? y - 0.02 : surfaceY(vessel, 0);
      this.mound.scale.set((wet ? r : shape.inner(0.12)) * size * 0.92, 0.34 * s.mound, (wet ? r : shape.inner(0.12)) * size * 0.92);
    }
    this.line.visible = look.line !== null && active;
    if (look.line) {
      const low = Math.min(0.97, look.line.low), high = Math.min(1, look.line.high), outside = vessel === 'glass' ? 0.07 : this.clear && vessel === 'cup' ? 0.1 : -0.02;
      const inside = tray?.drink?.meter && s.level >= low && s.level <= high;
      const width = shape.inner((low + high) / 2) + outside;
      this.line.position.y = surfaceY(vessel, low);
      this.line.scale.set(width, surfaceY(vessel, high) - surfaceY(vessel, low), width);
      this.line.material.opacity = inside ? 0.95 : 0.55 + Math.sin(view.time * 5) * 0.12;
    }
    this.placeFoam(s.foam, y, r, look.foamColor, view.time);
    this.placeIce(look.ice, y, r, view.time, shape.height, fx?.crumbs ?? null);
    this.seeds.visible = look.sesame;
    if (look.sesame) this.placeSeeds(y, r);
    this.puddle.visible = s.spill > 0.03;
    this.puddleMaterial.color.copy(this.topColor);
    this.puddle.scale.set(0.5 + s.spill * 0.62, 1, 0.5 + s.spill * 0.46);
    if (fx && look.hot && !view.lowDetail) {
      for (let i = this.steam.take(3.2, dt); i > 0; i--) fx.puffs.emit((Math.random() - 0.5) * r, y + 0.1, (Math.random() - 0.5) * r, 0.75, 0.42, 0.2);
    }
  }
  private paintColumn(look: DrinkLook, floor: number, y: number, r: number): void {
    this.column.position.y = floor;
    this.column.scale.set(r, Math.max(0.01, y - floor), r);
    const color = this.column.geometry.getAttribute('color') as THREE.BufferAttribute;
    const total = look.layers.at(-1)?.to || 1, c = new THREE.Color(), blend = 0.09;
    for (let row = 0; row <= ROWS; row++) {
      const at = (1 - row / ROWS) * total;
      c.copy(look.layers[0].color);
      for (let i = 1; i < look.layers.length; i++) c.lerp(look.layers[i].color, THREE.MathUtils.smoothstep(at, look.layers[i - 1].to - blend, look.layers[i - 1].to + blend));
      if (look.foam > 0 && look.layers.at(-1)!.color.g > 0.1) c.lerp(new THREE.Color(look.foamColor), THREE.MathUtils.smoothstep(at, total * 0.93, total) * look.foam);
      for (let i = 0; i <= SIDES; i++) color.setXYZ(row * (SIDES + 1) + i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
  }
  private placeFoam(foam: number, y: number, r: number, color: number, time: number): void {
    this.foam.visible = foam > 0.03;
    if (!this.foam.visible) return;
    this.foamMaterial.color.setHex(color);
    for (let i = 0; i < FOAM_MAX; i++) {
      const out = 1 - (i / FOAM_MAX) ** 1.5 * 0.85, grown = THREE.MathUtils.clamp(foam * 2.1 - (i / FOAM_MAX) * 1.1, 0, 1);
      const a = golden(i) + this.spin * 0.6, size = grown * (0.55 + ((i * 7) % 5) * 0.17) * (1 + Math.sin(time * 2 + i) * 0.05);
      dummy.position.set(Math.cos(a) * (r - 0.09) * out, y + 0.005, Math.sin(a) * (r - 0.09) * out);
      dummy.scale.set(size, size * 0.72, size);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.foam.setMatrixAt(i, dummy.matrix);
    }
    this.foam.instanceMatrix.needsUpdate = true;
  }
  private placeIce(on: boolean, y: number, r: number, time: number, height: number, crumbs: Crumbs | null): void {
    this.ice.forEach((cube, i) => {
      const t = this.iceAge - i * 0.11;
      cube.visible = on && t > 0;
      if (!cube.visible) return;
      const a = golden(i) + 0.5, ring = i === 4 ? 0 : Math.max(0.1, r - 0.27);
      const rest = Math.max(0.36, y - 0.26 + (i === 4 ? 0.2 : (i % 2) * 0.1)) + Math.sin(time * 1.6 + i * 2) * 0.015;
      const fall = height + 1.5 - t * t * 11;
      if (fall > rest) cube.position.y = fall;
      else {
        if (cube.userData.wet !== true && t < 0.8) {
          crumbs?.burst(new THREE.Vector3(0, y + 0.1, 0), 4, [0xe4f4fa, 0xf6f0e2], 2.2, 0.07, 0.04);
        }
        cube.userData.wet = true;
        cube.position.y = rest - Math.sin(Math.min(1, (t - Math.sqrt((height + 1.5 - rest) / 11)) * 3.5) * Math.PI) * 0.14;
      }
      if (fall > rest + 0.3) cube.userData.wet = false;
      cube.position.x = Math.cos(a) * ring;
      cube.position.z = Math.sin(a) * ring;
      cube.rotation.set(i * 0.7 + 0.2, i * 1.1, i * 0.5 + (fall > rest ? t * 6 : 0));
    });
  }
  private placeSeeds(y: number, r: number): void {
    for (let i = 0; i < SEEDS; i++) {
      const a = golden(i), ring = Math.sqrt((i + 0.5) / SEEDS) * r * 0.72;
      dummy.position.set(Math.cos(a) * ring, y + 0.02, Math.sin(a) * ring);
      dummy.rotation.set(0, i * 1.7, 0);
      dummy.scale.setScalar(this.seedAge > 0.25 + (i / SEEDS) * 0.6 ? 1 : 0);
      dummy.updateMatrix();
      this.seeds.setMatrixAt(i, dummy.matrix);
    }
    this.seeds.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    disposeGroup(this.base);
    this.foam.dispose();
    this.seeds.dispose();
    this.column.geometry.dispose();
    this.line.geometry.dispose();
    for (const m of [this.border, this.surface.material, this.moundMaterial, this.foamMaterial, this.iceMaterial, this.puddleMaterial, this.column.material, this.line.material]) m.dispose();
  }
}
