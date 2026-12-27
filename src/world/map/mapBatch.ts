import * as THREE from 'three';
import { batchMaterial, blockGeometry, BrickBatch, type Finish, leafColors, type PartOptions, roundGeometry, slopeGeometry, studGeometry } from '../../bricks';
import type { Season } from '../../contract';
import { pick } from '../../rng';
import { type Pattern, patternMaterial } from './materials';

/** What the season does to a part's colour. */
export type Role = 'plain' | 'leaf' | 'blossom' | 'evergreen' | 'grass';
interface Bin { geometry: THREE.BufferGeometry; finish: Finish | Pattern | 'snow'; matrices: THREE.Matrix4[]; colors: number[]; districts: number[]; roles: Role[] }
type RoundOptions = PartOptions & { rTop?: number; segments?: number; flat?: boolean };
const PATTERNS: readonly string[] = ['brick', 'studs', 'pavers', 'water'];
const SNOW = 0xf1f6f9;

/** A brick batch for tiny scale: every box is one stretched shape, so the size of a part never costs a draw call. Remembers district and role for repainting. */
export class MapBatch extends BrickBatch {
  private bins = new Map<string, Bin>();
  private world = new THREE.Matrix4();
  private district = 0;
  private role: Role = 'plain';

  override at(x: number, y: number, z: number, rotY: number, fn: (b: this) => void): this {
    return this.transform(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z), fn);
  }
  override transform(matrix: THREE.Matrix4, fn: (b: this) => void): this {
    const saved = this.world.clone();
    this.world.multiply(matrix);
    fn(this);
    this.world.copy(saved);
    return this;
  }
  /** Parts inside turn grey while this district is locked. */
  inDistrict(district: number, fn: () => void): void {
    this.district = district;
    fn();
    this.district = 0;
  }
  as(role: Role, fn: () => void): void {
    const saved = this.role;
    this.role = role;
    fn();
    this.role = saved;
  }
  private put(geometry: THREE.BufferGeometry, finish: Bin['finish'], x: number, y: number, z: number, scale: THREE.Vector3, color: number, rot?: [number, number, number]): this {
    const key = `${geometry.uuid}:${finish}`;
    let bin = this.bins.get(key);
    if (!bin) this.bins.set(key, (bin = { geometry, finish, matrices: [], colors: [], districts: [], roles: [] }));
    const q = new THREE.Quaternion();
    if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ'));
    bin.matrices.push(this.world.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, scale)));
    bin.colors.push(color);
    bin.districts.push(this.district);
    bin.roles.push(this.role);
    return this;
  }
  override add(geometry: THREE.BufferGeometry, x: number, y: number, z: number, o: PartOptions, scale: [number, number, number] | number = 1): this {
    return this.put(geometry, o.finish ?? 'gloss', x, y, z, typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale), o.color, o.rot);
  }
  override block(x: number, y: number, z: number, w: number, h: number, d: number, o: PartOptions): this {
    return this.add(blockGeometry(1, 1, 1, 0.045), x, y, z, o, [w, h, d]);
  }
  override slope(x: number, y: number, z: number, w: number, h: number, d: number, o: PartOptions & { lip?: number }): this {
    return this.add(slopeGeometry(1, 1, 1, 0.06), x, y, z, o, [w, h, d]);
  }
  override round(x: number, y: number, z: number, r: number, h: number, o: RoundOptions): this {
    const taper = Math.round(((o.rTop ?? r) / r) * 4) / 4;
    return this.add(roundGeometry(1, taper, 1, o.segments && o.segments <= 8 ? 8 : 16, o.flat), x, y, z, o, [r, h, r]);
  }
  override studs(x: number, y: number, z: number, w: number, d: number, o: PartOptions & { density?: number; rand?: () => number }): this {
    const nx = Math.max(1, Math.round(w)), nz = Math.max(1, Math.round(d));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if (o.density !== undefined && (o.rand ?? Math.random)() > o.density) continue;
      this.add(studGeometry(), x + (i + 0.5) * (w / nx) - w / 2, y, z + (k + 0.5) * (d / nz) - d / 2, { color: o.color, finish: o.finish });
    }
    return this;
  }
  /** Box with a surface pattern: brick courses, studs or paving. */
  pattern(kind: Pattern, x: number, y: number, z: number, w: number, h: number, d: number, color: number): this {
    return this.put(blockGeometry(1, 1, 1, 0.01), kind, x, y, z, new THREE.Vector3(w, h, d), color);
  }
  /** Lies here only in winter or snow. */
  snow(x: number, y: number, z: number, w: number, d: number): this {
    return this.put(blockGeometry(1, 1, 1, 0.045), 'snow', x, y, z, new THREE.Vector3(w, 0.22, d), SNOW);
  }

  buildMap(): PaintedCity { return new PaintedCity([...this.bins.values()]); }
}

export interface Paint { season: Season; snowy: boolean; /** 0 = full colour, 1 = bare grey model. Index is the district id; 0 is common ground. */ grey: readonly number[] }
const A = new THREE.Color(), B = new THREE.Color();
export function greyed(out: THREE.Color, amount: number): THREE.Color {
  if (amount <= 0) return out;
  const light = 0.05 + 0.5 * (out.r * 0.3 + out.g * 0.59 + out.b * 0.11);
  return out.lerp(B.setRGB(light, light * 1.02, light * 1.05), amount * 0.94);
}
export class PaintedCity {
  readonly group = new THREE.Group();
  private parts: { mesh: THREE.InstancedMesh; bin: Bin; byDistrict: Map<number, number[]> }[] = [];
  private snow: THREE.InstancedMesh | null = null;
  private owned: THREE.Material[] = [];

  constructor(bins: Bin[]) {
    const patterns = new Map<string, THREE.Material>();
    for (const bin of bins) {
      let material: THREE.Material;
      if (PATTERNS.includes(bin.finish)) {
        material = patterns.get(bin.finish) ?? patternMaterial(bin.finish as Pattern);
        patterns.set(bin.finish, material);
      } else material = batchMaterial(bin.finish === 'snow' ? 'matte' : (bin.finish as Finish), 'instance');
      const mesh = new THREE.InstancedMesh(bin.geometry, material, bin.matrices.length);
      bin.matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, A.set(bin.colors[i])); });
      mesh.castShadow = bin.finish !== 'glass' && bin.finish !== 'window' && bin.finish !== 'water' && bin.finish !== 'pavers';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      if (bin.finish === 'snow') { this.snow = mesh; mesh.visible = false; continue; }
      const byDistrict = new Map<number, number[]>();
      bin.districts.forEach((d, i) => { const list = byDistrict.get(d); if (list) list.push(i); else byDistrict.set(d, [i]); });
      this.parts.push({ mesh, bin, byDistrict });
    }
    this.owned.push(...patterns.values());
  }
  /** `districts` limits the work while one district fades in. */
  paint({ season, snowy, grey }: Paint, districts?: readonly number[]): void {
    const white = season === 'winter' || snowy;
    if (this.snow) this.snow.visible = white;
    for (const { mesh, bin, byDistrict } of this.parts) {
      let touched = false;
      for (const [district, list] of byDistrict) {
        if (districts && !districts.includes(district)) continue;
        touched = true;
        for (const i of list) {
          const role = bin.roles[i], roll = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
          if (role === 'leaf' || role === 'blossom') A.set(pick(leafColors(season, role === 'blossom'), roll));
          else A.set(bin.colors[i]);
          if (role === 'grass') {
            if (season === 'autumn') A.lerp(B.set(0xb09a3c), 0.3);
            if (season === 'summer') A.lerp(B.set(0x86b83c), 0.2);
          }
          if (white && role !== 'plain') A.lerp(B.set(SNOW), role === 'grass' ? 0.86 : role === 'evergreen' ? 0.3 : 0.45);
          greyed(A, grey[district]);
          if (bin.finish === 'window' || bin.finish === 'lamp' || bin.finish === 'neon') A.multiplyScalar(1 - grey[district] * 0.9);
          mesh.setColorAt(i, A);
        }
      }
      if (touched) mesh.instanceColor!.needsUpdate = true;
    }
  }
  get instances(): number { return this.parts.reduce((s, p) => s + p.mesh.count, 0); }
  dispose(): void {
    for (const p of this.parts) p.mesh.dispose();
    this.snow?.dispose();
    for (const m of this.owned) m.dispose();
  }
}
