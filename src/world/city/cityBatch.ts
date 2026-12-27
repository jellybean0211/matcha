import * as THREE from 'three';
import { batchMaterial, blockGeometry, BrickBatch, type BuildOptions, cached, type Finish, normalize, type PartOptions, studGeometry } from '../../bricks';

export type MarkKind = 'snow' | 'pool' | 'tree' | 'cypress' | 'litter';
/** A place the season or light layer decorates later. Size is along the mark's own axes. */
export interface Mark { kind: MarkKind; matrix: THREE.Matrix4; w: number; d: number; seed: number }
interface Bin { geometry: THREE.BufferGeometry; finish: Finish; shadow: boolean; matrices: number[]; colors: THREE.Color[] }

const COLORS = new Map<number, THREE.Color>();
export function toColor(hex: number): THREE.Color {
  let color = COLORS.get(hex);
  if (!color) COLORS.set(hex, (color = new THREE.Color(hex)));
  return color;
}
/** Placeholder colour that a vehicle or model instance replaces with its own paint. */
export const PAINT = 0xff00fe;
/** Vertices above which a repeated part is worth its own draw call. */
const INSTANCE_VERTICES = 16_000;
const unitBox = () => cached('unit-box', () => normalize(new THREE.BoxGeometry(1, 1, 1)));
export const flatBox = (w: number, h: number, d: number) => cached(`flat:${w}:${h}:${d}`, () => normalize(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)));

const shadowRule = new Map<string, boolean>();
/** Thin trim, studs and brick facings add shadow cost but no visible shadow. */
function castsShadow(geometry: THREE.BufferGeometry): boolean {
  let casts = shadowRule.get(geometry.uuid);
  if (casts === undefined) {
    geometry.computeBoundingBox();
    const s = geometry.boundingBox!.getSize(new THREE.Vector3());
    const [thin, middle] = [s.x, s.y, s.z].sort((a, b) => a - b);
    casts = geometry !== studGeometry() && geometry.getAttribute('position').count !== 30 && middle > 0.3 && thin > 0.055;
    shadowRule.set(geometry.uuid, casts);
  }
  return casts;
}

/**
 * Brick batch for whole streets. The kit batch gives every repeated size its own draw call, which is too many for 40 buildings,
 * so this one merges small groups, puts all windows in one mesh and only instances parts with real weight.
 */
export class CityBatch extends BrickBatch {
  readonly marks: Mark[] = [];
  private bins = new Map<string, Bin>();
  private local = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  override at(x: number, y: number, z: number, rotY: number, fn: (b: this) => void): this {
    return this.transform(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z), fn);
  }
  override transform(matrix: THREE.Matrix4, fn: (b: this) => void): this {
    const saved = this.local.clone();
    this.local.multiply(matrix);
    fn(this);
    this.local.copy(saved);
    return this;
  }
  override add(geometry: THREE.BufferGeometry, x: number, y: number, z: number, o: PartOptions, scale: [number, number, number] | number = 1): this {
    const finish = o.finish ?? 'gloss';
    const key = `${geometry.uuid}:${finish}`;
    let bin = this.bins.get(key);
    if (!bin) this.bins.set(key, (bin = { geometry, finish, shadow: castsShadow(geometry), matrices: [], colors: [] }));
    if (typeof scale === 'number') this.s.setScalar(scale);
    else this.s.set(...scale);
    if (o.rot) this.q.setFromEuler(this.e.set(o.rot[0], o.rot[1], o.rot[2], 'YXZ'));
    else this.q.identity();
    this.m.compose(this.p.set(x, y, z), this.q, this.s).premultiply(this.local);
    bin.matrices.push(...this.m.elements);
    bin.colors.push(toColor(o.color));
    return this;
  }
  /** Plain box without bevels, for tiny parts. */
  flat(x: number, y: number, z: number, w: number, h: number, d: number, o: PartOptions): this {
    return this.add(flatBox(w, h, d), x, y, z, o);
  }
  mark(kind: MarkKind, x: number, y: number, z: number, w = 1, d = 1, seed = this.marks.length + 1): this {
    this.marks.push({ kind, matrix: this.local.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), w, d, seed });
    return this;
  }
  override get count(): number {
    let total = 0;
    for (const bin of this.bins.values()) total += bin.colors.length;
    return total;
  }

  override build(options: BuildOptions = {}): THREE.Group {
    const { castShadow = true, receiveShadow = true } = options;
    const group = new THREE.Group();
    const merged = new Map<string, Bin[]>();
    const windows: Bin[] = [];
    const place = (mesh: THREE.Mesh, finish: Finish, shadow: boolean) => {
      mesh.castShadow = castShadow && shadow && finish !== 'glass' && finish !== 'window';
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);
    };
    for (const bin of this.bins.values()) {
      if (bin.finish === 'window') { windows.push(bin); continue; }
      if (bin.colors.length > 7 && bin.geometry.getAttribute('position').count * bin.colors.length > INSTANCE_VERTICES) {
        const mesh = new THREE.InstancedMesh(bin.geometry, batchMaterial(bin.finish, 'instance'), bin.colors.length);
        mesh.instanceMatrix.array.set(bin.matrices);
        bin.colors.forEach((c, i) => mesh.setColorAt(i, c));
        mesh.computeBoundingSphere();
        place(mesh, bin.finish, bin.shadow);
        continue;
      }
      const key = `${bin.finish}:${bin.shadow}`;
      const list = merged.get(key);
      if (list) list.push(bin);
      else merged.set(key, [bin]);
    }
    if (windows.length) place(windowMesh(windows), 'window', false);
    for (const list of merged.values()) {
      const mesh = new THREE.Mesh(mergeBins(list, false), batchMaterial(list[0].finish, 'vertex'));
      mesh.userData.ownsGeometry = true;
      place(mesh, list[0].finish, list[0].shadow);
    }
    this.bins.clear();
    return group;
  }
  /** One geometry for a moving or repeated model, drawn with `fxMaterial`. */
  bake(): THREE.BufferGeometry {
    const geometry = mergeBins([...this.bins.values()], true);
    this.bins.clear();
    return geometry;
  }
}

function windowMesh(bins: Bin[]): THREE.InstancedMesh {
  const total = bins.reduce((n, b) => n + b.colors.length, 0);
  const mesh = new THREE.InstancedMesh(unitBox(), batchMaterial('window', 'instance'), total);
  const m = new THREE.Matrix4(), fit = new THREE.Matrix4(), size = new THREE.Vector3(), center = new THREE.Vector3();
  let i = 0;
  for (const { geometry, matrices, colors } of bins) {
    geometry.computeBoundingBox();
    geometry.boundingBox!.getSize(size);
    geometry.boundingBox!.getCenter(center);
    fit.makeScale(size.x, size.y, size.z).setPosition(center);
    colors.forEach((color, k) => {
      mesh.setMatrixAt(i, m.fromArray(matrices, k * 16).multiply(fit));
      mesh.setColorAt(i++, color);
    });
  }
  mesh.computeBoundingSphere();
  return mesh;
}

/** aFx.x: 1 where instance paint applies. aFx.y: 0 plain, 1 lamp, 2 window. */
function mergeBins(bins: Bin[], fx: boolean): THREE.BufferGeometry {
  const total = bins.reduce((n, b) => n + b.colors.length * b.geometry.getAttribute('position').count, 0);
  const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), color = new Float32Array(total * 3), extra = new Float32Array(fx ? total * 2 : 0);
  const paint = toColor(PAINT), white = toColor(0xffffff);
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  let at = 0;
  for (const { geometry, finish, matrices, colors } of bins) {
    const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal');
    const glow = finish === 'lamp' || finish === 'neon' ? 1 : finish === 'window' ? 2 : 0;
    colors.forEach((c, k) => {
      m.fromArray(matrices, k * 16);
      nm.getNormalMatrix(m);
      const painted = fx && c === paint;
      for (let i = 0; i < p.count; i++, at++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(position, at * 3);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(normal, at * 3);
        (painted ? white : c).toArray(color, at * 3);
        if (fx) { extra[at * 2] = painted ? 1 : 0; extra[at * 2 + 1] = glow; }
      }
    });
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  if (fx) out.setAttribute('aFx', new THREE.BufferAttribute(extra, 2));
  return out;
}

export interface FxUniforms { uNight: { value: number }; uFade: { value: number } }
/** Paintable plastic with built-in lamps and windows. `uFade` 1 turns the model into a grey, unlit stand-in. */
export function fxMaterial(roughness = 0.3): { material: THREE.MeshStandardMaterial; uniforms: FxUniforms } {
  const uniforms: FxUniforms = { uNight: { value: 0 }, uFade: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ roughness, vertexColors: true });
  material.customProgramCacheKey = () => 'city-fx';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aFx;\nvarying float vGlow;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = mix(color.rgb, color.rgb * instanceColor.rgb, aFx.x);
        #endif
        vGlow = aFx.y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nuniform float uFade;\nvarying float vGlow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vGlow > 1.5) diffuseColor.rgb = mix(vec3(0.04, 0.06, 0.085), diffuseColor.rgb, 0.08 + 0.2 * uNight);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.062, 0.068) + dot(diffuseColor.rgb, vec3(0.33)) * 0.22, uFade);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * uNight * (1.0 - uFade) * (vGlow > 1.5 ? 0.9 : vGlow > 0.5 ? 2.4 : 0.0);`);
  };
  return { material, uniforms };
}
export const microBlock = (w: number, h: number, d: number) => blockGeometry(w, h, d, 0.04);
