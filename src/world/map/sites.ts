/** The 100 sites: lots, kerb lights, cafes, markers and the click boxes. */
import * as THREE from 'three';
import { blockGeometry, PALETTE, sphereGeometry } from '../../bricks';
import type { Branch, GameState, PickId } from '../../contract';
import { DISTRICTS } from '../../data';
import { findBranch } from '../../selectors';
import type { Sparks } from './sparks';
import { districtCenter, LOT_TOP, SITES, siteIndex } from './layout';
import { greyed } from './mapBatch';
import { litMaterial, mapNight, patternMaterial } from './materials';
import { CAFE_H, cafeModel, closedModel, homeModel, kerbModel, openingModel, padlockModel, rivalModel, saleModel, starModel } from './models';
import { Stamp } from './stamp';

const N = SITES.length, FALL = 0.95, LEAVE = 0.5, DROP = 24;
const COLOR = { green: 0x4fe05a, amber: 0xffb11f, red: 0xff2f22, pending: 0xffd23c, closed: 0x767c82, sale: 0xf2efe4, locked: 0x565b60 } as const;
type SiteLook = keyof typeof COLOR;
interface Site { look: SiteLook; branchId: string | null; /** Seconds since the change; negative waits its turn. */ age: number; motion: 'still' | 'landing' | 'leaving'; home: boolean; rival: boolean }
const bounce = (t: number): number => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  return t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375;
};
const lookOf = (branch: Branch | undefined, locked: boolean): SiteLook =>
  branch ? (branch.status === 'pending' ? 'pending' : branch.status === 'closed' ? 'closed' : branch.health) : locked ? 'locked' : 'sale';

export class Sites {
  readonly group = new THREE.Group();
  private sites: Site[] = SITES.map(() => ({ look: 'locked', branchId: null, age: 99, motion: 'still', home: false, rival: false }));
  private lit = { window: litMaterial(0.35, 1.7), neon: litMaterial(0.35, 2.2) };
  private flat = new THREE.MeshBasicMaterial();
  private lotMaterial = patternMaterial('studs');
  private hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private cafes = new Stamp(N, cafeModel, { lit: true, materials: this.lit });
  private kerbs = new Stamp(N, kerbModel, { tinted: true, castShadow: false, materials: { gloss: this.flat } });
  private sale = new Stamp(N, saleModel);
  private openings = new Stamp(N, openingModel);
  private closed = new Stamp(N, closedModel);
  private rivals = new Stamp(N, rivalModel);
  private home = new Stamp(1, homeModel);
  private locks = new Stamp(DISTRICTS.length, padlockModel);
  private stars = new Stamp(DISTRICTS.length, starModel);
  private lots: THREE.InstancedMesh;
  private beacons: THREE.InstancedMesh;
  private glow: THREE.InstancedMesh;
  private glowMaterial: THREE.ShaderMaterial;
  private hits: THREE.InstancedMesh;
  private marker = new THREE.Group();
  private markerMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private outline = new THREE.MeshBasicMaterial({ color: 0x0b0d0c });
  private arrowEdge = new THREE.MeshBasicMaterial({ color: 0x0b0d0c, side: THREE.BackSide });
  private markerIndex = -1;
  private known = false;
  private grey: readonly number[] = [];

  constructor(private sparks: Sparks) {
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(geometry, material, N);
      for (let i = 0; i < N; i++) mesh.setColorAt(i, C.set(0xffffff));
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.lots = instanced(blockGeometry(5, LOT_TOP, 5, 0.04), this.lotMaterial);
    this.lots.receiveShadow = true;
    this.beacons = instanced(sphereGeometry(0.62), this.flat);
    this.glowMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: mapNight },
      vertexShader: 'varying vec2 vUv; varying vec3 vTint; void main() { vUv = uv * 2.0 - 1.0; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uNight; varying vec2 vUv; varying vec3 vTint; void main() { float f = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(vTint * f * f * (0.1 + uNight * 0.75), 1.0); }',
    });
    this.glow = instanced(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), this.glowMaterial);
    this.glow.userData.ownsGeometry = true;
    this.glow.renderOrder = 4;
    this.hits = instanced(blockGeometry(1, 1, 1, 0.001), this.hitMaterial);
    this.hits.userData.picks = Array<PickId | null>(N).fill(null);
    SITES.forEach(({ position: p }, i) => {
      this.lots.setMatrixAt(i, M.makeTranslation(p.x, 0, p.z));
      this.kerbs.place(i, M.makeTranslation(p.x, LOT_TOP, p.z));
    });
    for (const s of [this.cafes, this.kerbs, this.sale, this.openings, this.closed, this.rivals, this.home, this.locks, this.stars]) this.group.add(s.group);
    this.buildMarker();
  }
  private buildMarker(): void {
    // White on a dark edge reads on grass and grey plots alike.
    const frame = (size: number, t: number, y: number, material: THREE.Material) => {
      for (const s of [-1, 1]) for (const turned of [false, true]) {
        const mesh = new THREE.Mesh(blockGeometry(turned ? t : size, 0.3, turned ? size - t * 2 : t, 0.02), material), off = (s * (size - t)) / 2;
        mesh.position.set(turned ? off : 0, y, turned ? 0 : off);
        this.marker.add(mesh);
      }
    };
    frame(6.5, 0.95, LOT_TOP, this.outline);
    frame(6.1, 0.55, LOT_TOP + 0.08, this.markerMaterial);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.3, 4).rotateX(Math.PI), this.markerMaterial);
    const edge = new THREE.Mesh(arrow.geometry, this.arrowEdge);
    edge.scale.setScalar(1.22);
    edge.position.y = 0.16;
    arrow.add(edge);
    arrow.name = 'arrow';
    arrow.userData.ownsGeometry = true;
    this.marker.add(arrow);
    this.marker.visible = false;
    this.group.add(this.marker);
  }

  /** Next sync shows the state at once instead of dropping cafes in. */
  forget(): void { this.known = false; }
  /** Reads the business state and starts landings and removals. Returns true when something changed. */
  sync(state: Readonly<GameState>): boolean {
    const b = state.business, rivals = new Set((b.rival?.cafes ?? []).map((c) => siteIndex(c.district, c.site)));
    let changed = false, wait = 0;
    SITES.forEach(({ district, site }, i) => {
      const s = this.sites[i], id = `b-${district}-${site}`, branch = findBranch(b, id);
      const look = lookOf(branch, b.districts[district - 1].status === 'locked');
      const next = { look, branchId: branch?.id ?? null, home: branch?.id === b.homeBranchId, rival: rivals.has(i) || Boolean(branch?.rivalNearby) };
      if (this.known && s.look === next.look && s.branchId === next.branchId && s.home === next.home && s.rival === next.rival) return;
      changed = true;
      if (!this.known) Object.assign(s, { age: 99, motion: 'still' });
      else if (next.branchId && !s.branchId) { Object.assign(s, { age: -wait, motion: 'landing' }); wait += 0.13; }
      else if (!next.branchId && s.branchId) Object.assign(s, { age: 0, motion: 'leaving' });
      Object.assign(s, next);
      this.draw(i);
      (this.hits.userData.picks as (PickId | null)[])[i] = next.branchId ? `branch:${next.branchId}` : `site:${district}:${site}`;
      const h = next.branchId ? CAFE_H : 0.7, p = SITES[i].position;
      this.hits.setMatrixAt(i, next.branchId ? M.makeScale(4.7, h, 4.7).setPosition(p.x, LOT_TOP, p.z) : M.makeScale(5.2, h, 5.2).setPosition(p.x, 0, p.z));
    });
    if (changed) {
      this.hits.instanceMatrix.needsUpdate = true;
      this.hits.computeBoundingSphere();
      DISTRICTS.forEach((d, i) => {
        const c = districtCenter(d.id), status = b.districts[i].status;
        this.locks.place(i, status === 'locked' ? M.makeRotationX(-0.4).setPosition(c.x - 11.2, 0.3, c.z + 8.1) : null);
        this.starred[i] = status === 'available';
        if (status !== 'available') this.stars.place(i, null);
      });
    }
    this.known = true;
    return changed;
  }
  private starred: boolean[] = DISTRICTS.map(() => false);
  /** `amount` per district id, 1 = locked and grey. */
  setGrey(grey: readonly number[]): void {
    this.grey = grey;
    SITES.forEach((_, i) => { this.paintLot(i); });
  }
  private paintLot(i: number): void {
    const s = this.sites[i];
    this.lots.setColorAt(i, greyed(C.set(s.look === 'sale' || s.look === 'locked' ? 0x7fb45a : 0x4b5154), this.grey[SITES[i].district] ?? 0));
    this.lots.instanceColor!.needsUpdate = true;
  }
  private draw(i: number): void {
    const s = this.sites[i], { position: p } = SITES[i], owned = s.branchId !== null;
    const t = THREE.MathUtils.clamp(s.age / (s.motion === 'leaving' ? LEAVE : FALL), 0, 1);
    let lift = 0, size = 1, squash = 1;
    if (s.motion === 'landing') { lift = DROP * (1 - bounce(t)); size = s.age < 0 ? 0 : 1; squash = 1 - 0.22 * Math.max(0, 1 - Math.abs(t - 0.42) * 9); }
    if (s.motion === 'leaving') { lift = 9 * t * t; size = 1 - t; }
    const shown = (owned || s.motion === 'leaving') && size > 0.001;
    const at = shown ? M.compose(V.set(p.x, LOT_TOP + lift, p.z), Q.identity(), S.set(size * (2 - squash), size * squash, size * (2 - squash))) : null;
    this.cafes.place(i, at);
    this.cafes.setLit(i, s.look === 'closed' ? 0 : 1);
    this.openings.place(i, s.look === 'pending' && at ? at : null);
    this.closed.place(i, s.look === 'closed' && at ? at : null);
    if (s.home) this.home.place(0, at);
    this.rivals.place(i, s.rival ? M2.makeTranslation(p.x + 1.75, LOT_TOP, p.z + 1.95) : null);
    this.sale.place(i, !owned && s.look === 'sale' && s.motion !== 'leaving' ? M2.makeTranslation(p.x, LOT_TOP, p.z) : null);
    C.set(COLOR[s.look]);
    this.kerbs.place(i, M2.makeTranslation(p.x, LOT_TOP - 0.02, p.z), C);
    this.beacons.setMatrixAt(i, owned && size > 0 ? M2.makeScale(size, size, size).setPosition(p.x - 1.35, LOT_TOP + lift + 4.1 * squash, p.z - 1.25) : ZERO);
    this.beacons.setColorAt(i, C);
    this.glow.setMatrixAt(i, owned && lift < 1 && s.look !== 'closed' ? M2.makeTranslation(p.x, 0.36, p.z + 0.8) : ZERO);
    this.glow.setColorAt(i, C.lerp(WARM, s.look === 'red' || s.look === 'amber' ? 0.35 : 0.65));
    for (const mesh of [this.beacons, this.glow]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
    this.paintLot(i);
  }
  /** Returns true while a cafe moves, so the shadow map must refresh. */
  /** `party`: the last flight shows cafes and fireworks, no status lights. */
  update(selected: { district: number; site: number; closeUp?: boolean } | null, time: number, dt: number, party = false): boolean {
    let moving = false;
    this.beacons.visible = !selected?.closeUp && !party;
    this.kerbs.group.visible = !party;
    this.marker.visible = this.markerIndex >= 0 && !selected?.closeUp;
    for (let i = 0; i < N; i++) {
      const s = this.sites[i];
      if (s.motion !== 'still') {
        const before = s.age, land = FALL / 2.75;
        s.age += dt;
        moving = true;
        if (s.motion === 'landing' && before < land && s.age >= land) this.sparks.burst(V2.copy(SITES[i].position).setY(0.6), 26, [0xe8e2d4, PALETTE.matcha, 0xcfc8ba], 5, 0.7);
        if (s.age >= (s.motion === 'leaving' ? LEAVE : FALL)) { s.motion = 'still'; s.age = 99; }
        this.draw(i);
      } else if (s.look === 'red' || s.look === 'amber' || s.look === 'pending') {
        const beat = s.look === 'red' ? 1 + 0.32 * Math.max(0, Math.sin(time * 6)) : 1 + 0.14 * Math.sin(time * 2.6);
        const p = SITES[i].position;
        this.beacons.setMatrixAt(i, M2.makeScale(beat, beat, beat).setPosition(p.x - 1.35, LOT_TOP + 4.1, p.z - 1.25));
        this.beacons.instanceMatrix.needsUpdate = true;
      }
    }
    this.starred.forEach((on, i) => {
      if (!on) return;
      const c = districtCenter(i + 1);
      this.stars.place(i, M2.makeRotationFromEuler(E.set(-0.75, Math.sin(time * 1.6) * 0.5, 0)).scale(STAR).setPosition(c.x - 11.2, 0.7 + Math.abs(Math.sin(time * 2.4)) * 0.8, c.z + 8));
    });
    const index = selected ? siteIndex(selected.district, selected.site) : -1;
    if (index !== this.markerIndex) {
      this.markerIndex = index;
      this.marker.visible = index >= 0;
      if (index >= 0) this.marker.position.copy(SITES[index].position);
    }
    if (index >= 0) {
      const s = this.sites[index], arrow = this.marker.getObjectByName('arrow')!;
      arrow.position.y = (s.branchId ? (s.home ? 8.3 : 7) : 4) + Math.abs(Math.sin(time * 3.2)) * 0.9;
      arrow.rotation.y = time * 1.5;
    }
    return moving;
  }
  getPoint(id: PickId): THREE.Vector3 | null {
    // The signpost of a district stands on its back edge, clear of the roofs.
    // The one of KLCC keeps off the twin towers.
    if (id.startsWith('district:')) return districtCenter(Number(id.slice(9))).add(new THREE.Vector3(id.endsWith(':10') ? -10 : 0, 6, -8));
    const m = /^(?:site:(\d+):(\d+)|branch:b-(\d+)-(\d+))$/.exec(id);
    const site = m && SITES[siteIndex(Number(m[1] ?? m[3]), Number(m[2] ?? m[4]))];
    return site ? site.position.clone().setY(this.sites[SITES.indexOf(site)].branchId ? LOT_TOP + CAFE_H + 1.4 : 1.6) : null;
  }
  dispose(): void {
    for (const s of [this.cafes, this.kerbs, this.sale, this.openings, this.closed, this.rivals, this.home, this.locks, this.stars]) s.dispose();
    for (const m of [this.lots, this.beacons, this.glow, this.hits]) m.dispose();
    for (const m of [this.lit.window, this.lit.neon, this.flat, this.lotMaterial, this.hitMaterial, this.glowMaterial, this.markerMaterial, this.outline, this.arrowEdge]) m.dispose();
    this.glow.geometry.dispose();
    (this.marker.getObjectByName('arrow') as THREE.Mesh).geometry.dispose();
  }
}
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion();
const E = new THREE.Euler();
const STAR = new THREE.Vector3(1.5, 1.5, 1.5);
const C = new THREE.Color(), WARM = new THREE.Color(0xffb45e);
