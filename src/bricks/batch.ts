import * as THREE from 'three';
import { blockGeometry, leafGeometry, mergeParts, normalize, roundGeometry, slopeGeometry, sphereGeometry, STUD_HEIGHT, studGeometry } from './geometry';
import { batchMaterial, type Finish } from './materials';

export const STUD = 1;
export const PLATE_H = 0.4;
export const BRICK_H = 1.2;

export interface PartOptions { color: number; finish?: Finish; /** Euler radians around the part's origin, order YXZ. */ rot?: [number, number, number]; bevel?: number }
interface Bucket { geometry: THREE.BufferGeometry; finish: Finish; matrices: THREE.Matrix4[]; colors: THREE.Color[] }
export interface BuildOptions {
  /** auto: repeated parts become InstancedMesh, rare ones merge. all: merge everything into one mesh per finish, best for something that moves as one, such as a car. */
  mode?: 'auto' | 'all';
  castShadow?: boolean; receiveShadow?: boolean;
}
/** Below this many copies a part is merged instead of instanced. */
const INSTANCE_MIN = 8;
const COLORS = new Map<number, THREE.Color>();
const toColor = (hex: number): THREE.Color => {
  let color = COLORS.get(hex);
  if (!color) COLORS.set(hex, (color = new THREE.Color(hex)));
  return color;
};

/** Collects parts, then builds them into very few meshes. Positions are the centre of a part's bottom face. */
export class BrickBatch {
  private buckets = new Map<string, Bucket>();
  private frame = new THREE.Matrix4();

  /** Runs `fn` with a moved and turned local frame. Nests. */
  at(x: number, y: number, z: number, rotY: number, fn: (b: this) => void): this {
    const saved = this.frame.clone();
    this.frame.multiply(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z));
    fn(this);
    this.frame.copy(saved);
    return this;
  }
  /** Same as `at` with a full transform, for tilted or scaled groups. */
  transform(matrix: THREE.Matrix4, fn: (b: this) => void): this {
    const saved = this.frame.clone();
    this.frame.multiply(matrix);
    fn(this);
    this.frame.copy(saved);
    return this;
  }
  /** Any kit or custom geometry. It must be shared (module-level or `cached`) for instancing to help. */
  add(geometry: THREE.BufferGeometry, x: number, y: number, z: number, o: PartOptions, scale: [number, number, number] | number = 1): this {
    const finish = o.finish ?? 'gloss';
    const key = `${geometry.uuid}:${finish}`;
    let bucket = this.buckets.get(key);
    if (!bucket) this.buckets.set(key, (bucket = { geometry, finish, matrices: [], colors: [] }));
    const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    const q = new THREE.Quaternion();
    if (o.rot) q.setFromEuler(new THREE.Euler(o.rot[0], o.rot[1], o.rot[2], 'YXZ'));
    bucket.matrices.push(this.frame.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, s)));
    bucket.colors.push(toColor(o.color));
    return this;
  }
  /** Smooth bevelled block (a tile when low). Sizes are w (x), h (y), d (z). */
  block(x: number, y: number, z: number, w: number, h: number, d: number, o: PartOptions): this {
    return this.add(blockGeometry(w, h, d, o.bevel), x, y, z, o);
  }
  /** Studded brick covering w × d studs. h defaults to one brick; use PLATE_H for a plate. */
  brick(x: number, y: number, z: number, w: number, d: number, o: PartOptions & { h?: number }): this {
    const h = o.h ?? BRICK_H;
    return this.block(x, y, z, w, h, d, o).studs(x, y + h, z, w, d, o);
  }
  /** Grid of studs over w × d. `density` below 1 leaves some out; pass `rand` for that. */
  studs(x: number, y: number, z: number, w: number, d: number, o: PartOptions & { density?: number; rand?: () => number }): this {
    const nx = Math.max(1, Math.round(w)), nz = Math.max(1, Math.round(d));
    const angle = o.rot?.[1] ?? 0;
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        if (o.density !== undefined && (o.rand ?? Math.random)() > o.density) continue;
        const lx = (i + 0.5) * (w / nx) - w / 2, lz = (k + 0.5) * (d / nz) - d / 2;
        this.add(studGeometry(), x + lx * Math.cos(angle) + lz * Math.sin(angle), y, z - lx * Math.sin(angle) + lz * Math.cos(angle), { color: o.color, finish: o.finish });
      }
    }
    return this;
  }
  /** Wedge, high at -z and low at +z. */
  slope(x: number, y: number, z: number, w: number, h: number, d: number, o: PartOptions & { lip?: number }): this {
    return this.add(slopeGeometry(w, h, d, o.lip), x, y, z, o);
  }
  /** Cylinder or cone (rTop 0). `segments` of 4 to 8 with `flat` gives a faceted part. */
  round(x: number, y: number, z: number, r: number, h: number, o: PartOptions & { rTop?: number; segments?: number; flat?: boolean }): this {
    return this.add(roundGeometry(r, o.rTop ?? r, h, o.segments ?? 12, o.flat), x, y, z, o);
  }
  sphere(x: number, y: number, z: number, r: number, o: PartOptions & { faceted?: boolean }): this {
    return this.add(sphereGeometry(r, o.faceted ? 'faceted' : 'smooth'), x, y, z, o);
  }
  leaf(x: number, y: number, z: number, size: number, o: PartOptions): this {
    return this.add(leafGeometry(), x, y, z, { finish: 'leaf', ...o }, size);
  }
  get count(): number {
    let total = 0;
    for (const bucket of this.buckets.values()) total += bucket.matrices.length;
    return total;
  }

  /** The batch is empty again afterwards. */
  build(options: BuildOptions = {}): THREE.Group {
    const { mode = 'auto', castShadow = true, receiveShadow = true } = options;
    const group = new THREE.Group();
    const rare = new Map<Finish, THREE.BufferGeometry[]>();
    const place = (mesh: THREE.Mesh, finish: Finish) => {
      mesh.castShadow = castShadow && finish !== 'glass';
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);
    };
    for (const { geometry, finish, matrices, colors } of this.buckets.values()) {
      const instanced = mode === 'auto' && (matrices.length >= INSTANCE_MIN || finish === 'window');
      if (instanced) {
        const mesh = new THREE.InstancedMesh(geometry, batchMaterial(finish, 'instance'), matrices.length);
        matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colors[i]); });
        mesh.computeBoundingSphere();
        place(mesh, finish);
        continue;
      }
      const list = rare.get(finish) ?? [];
      rare.set(finish, list);
      matrices.forEach((m, i) => {
        const part = normalize(geometry.clone()).applyMatrix4(m);
        const total = part.getAttribute('position').count;
        const data = new Float32Array(total * 3);
        for (let v = 0; v < total; v++) colors[i].toArray(data, v * 3);
        part.setAttribute('color', new THREE.BufferAttribute(data, 3));
        list.push(part);
      });
    }
    for (const [finish, parts] of rare) {
      const merged = mergeColored(parts);
      const mesh = new THREE.Mesh(merged, batchMaterial(finish, 'vertex'));
      mesh.userData.ownsGeometry = true;
      place(mesh, finish);
    }
    this.buckets.clear();
    return group;
  }
}
function mergeColored(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arrays = parts.map((p) => p.getAttribute(name).array as Float32Array);
    const data = new Float32Array(arrays.reduce((s, a) => s + a.length, 0));
    let offset = 0;
    for (const a of arrays) { data.set(a, offset); offset += a.length; }
    out.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  parts.forEach((p) => p.dispose());
  return out;
}
/** Frees what a built group owns. Shared kit geometry and materials stay. */
export function disposeGroup(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    else if (o instanceof THREE.Mesh && o.userData.ownsGeometry) o.geometry.dispose();
  });
  root.removeFromParent();
}
/** One-off builder: `buildParts(b => b.block(...))`. */
export function buildParts(fn: (b: BrickBatch) => void, options?: BuildOptions): THREE.Group {
  const batch = new BrickBatch();
  fn(batch);
  return batch.build(options);
}
export { mergeParts, STUD_HEIGHT };
