import * as THREE from 'three';
import type { Expression, FigurePose, HairStyle, HatStyle, MinifigLook, PickId } from '../contract';
import { mergeParts, normalize } from './geometry';
import { solidMaterial, type Finish } from './materials';

/** Sizes in studs. A chibi figure is a little over two heads tall. */
export const FIG = { height: 4.5, hip: 1.05, shoulder: 2.2, headBase: 2.35, headRadius: 1, seat: 1.35 } as const;
const R = FIG.headRadius, HEAD_MID = 0.9, HAND = -0.98;
const SHOE = 0x2b2523, INK = 0x2a1a16, SHINE = 0xffffff, BLUSH = 0xee7f7c;

type Part =
  | 'hip' | 'legL' | 'legR' | 'shoeL' | 'shoeR' | 'torso' | 'apron' | 'scarf' | 'bag' | 'armL' | 'armR' | 'handL' | 'handR' | 'head' | 'shine' | 'blush'
  | `face-${Expression}` | `hair-${Exclude<HairStyle, 'bald'>}` | `hat-${Exclude<HatStyle, 'none'>}`;

/** Ellipsoid with half-sizes x, y, z. */
const oval = (x: number, y: number, z: number, detail = 14) => normalize(new THREE.SphereGeometry(1, detail, Math.ceil(detail * 0.7)).scale(x, y, z));
/** Puts something built around the origin, facing +z, onto the head. Yaw turns it to the side, pitch raises it. */
const onHead = (g: THREE.BufferGeometry, yaw: number, pitch: number, r: number = R) => g.translate(0, 0, r).rotateX(-pitch).rotateY(yaw).translate(0, HEAD_MID, 0);
/** Part of a turned body around y, centred on the front. */
const turned = (profile: [number, number][], arc = Math.PI * 2) =>
  normalize(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), arc > 6 ? 20 : 12, arc > 6 ? 0 : -arc / 2, arc).scale(1, 1, 0.84));
const dome = (r: number, theta: number, tilt: number, y: number, sy = 1) =>
  normalize(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, theta).scale(1, sy, 1).rotateX(tilt).translate(0, HEAD_MID + y, 0));
const ringOf = (r: number, tube: number, y: number) => normalize(new THREE.TorusGeometry(r, tube, 8, 20).rotateX(Math.PI / 2)).translate(0, y, 0);

function face(expression: Expression): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(onHead(oval(0.145, expression === 'angry' ? 0.19 : 0.225, 0.05), s * 0.4, -0.06, R - 0.01));
    const tilt = { happy: 0.12, neutral: 0, worried: 0.38, angry: -0.5 }[expression];
    parts.push(onHead(oval(0.15, 0.03, 0.03, 8).rotateZ(-s * tilt), s * 0.4, expression === 'angry' ? 0.23 : 0.3, R + 0.03));
  }
  const curve = { happy: 0.1, neutral: 0.03, worried: -0.05, angry: -0.08 }[expression], wide = expression === 'happy' ? 0.17 : 0.11;
  for (let i = -5; i <= 5; i++) {
    const t = i / 5;
    parts.push(onHead(oval(0.034, 0.03, 0.03, 6), t * wide, -0.4 + (t * t - 0.4) * curve, R - 0.005));
  }
  return mergeParts(parts);
}
function makeHair(): Record<`hair-${Exclude<HairStyle, 'bald'>}`, THREE.BufferGeometry> {
  const cap = dome(R * 1.09, Math.PI * 0.57, -0.5, 0);
  const lock = (yaw: number, pitch: number, w: number, h: number, roll = 0) => onHead(oval(w, h, 0.13, 10).rotateZ(roll), yaw, pitch, R * 1.02);
  const fringe = [-0.86, -0.5, -0.16, 0.18, 0.52, 0.86].map((yaw, i) => lock(yaw, 0.46 - (i % 2) * 0.03, 0.22, 0.24, -yaw * 0.35));
  const swept = [-0.8, -0.42, -0.02, 0.4, 0.82].map((yaw, i) => lock(yaw, 0.56 - i * 0.05, 0.27, 0.23, -0.75));
  const sides = (length: number) => [-1, 1].map((s) => oval(0.16, length, 0.24, 10).translate(s * 1.0, HEAD_MID + 0.2 - length * 0.6, 0.12));
  const nape = oval(0.86, 0.6, 0.45).translate(0, HEAD_MID - 0.35, -0.55);
  const curls = Array.from({ length: 46 }, (_, i) => {
    const y = 1 - (i / 45) * 1.5, ring = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4;
    return { x: Math.cos(a) * ring, y, z: Math.sin(a) * ring };
  }).filter((p) => p.z < 0.3 || p.y > 0.5).map((p) => normalize(new THREE.IcosahedronGeometry(0.33, 2)).translate(p.x * 0.98, HEAD_MID + p.y * 0.98, p.z * 0.98));
  return {
    'hair-short': mergeParts([cap, nape, ...fringe, ...sides(0.34)]),
    'hair-side-part': mergeParts([cap, nape, ...swept, ...sides(0.4)]),
    'hair-long': mergeParts([cap, oval(1.02, 1.2, 0.5, 18).translate(0, HEAD_MID - 0.72, -0.62), ...fringe, ...sides(0.78)]),
    'hair-bun': mergeParts([cap, nape, ...fringe, ...sides(0.5), oval(0.46, 0.42, 0.46).translate(0, HEAD_MID + 1.24, -0.28)]),
    'hair-ponytail': mergeParts([cap, nape, ...swept, ...sides(0.46), oval(0.24, 0.24, 0.24, 10).translate(0, HEAD_MID + 0.62, -1), oval(0.32, 0.85, 0.32).rotateX(0.35).translate(0, HEAD_MID - 0.12, -1.38)]),
    'hair-curly': mergeParts([cap, ...curls]),
  };
}
function makeParts(): Record<Part, { geometry: THREE.BufferGeometry; finish: Finish }> {
  const g = (geometry: THREE.BufferGeometry, finish: Finish = 'matte') => ({ geometry, finish });
  const leg = normalize(new THREE.CapsuleGeometry(0.27, 0.5, 5, 12)).translate(0, -0.45, 0);
  const shoe = mergeParts([oval(0.3, 0.2, 0.42).translate(0, -0.86, 0.1)]);
  const arm = normalize(new THREE.CapsuleGeometry(0.21, 0.5, 5, 12)).translate(0, -0.42, 0);
  const hand = oval(0.2, 0.21, 0.2, 10).translate(0, HAND, 0);
  const head = mergeParts([
    oval(R, R, R, 26).translate(0, HEAD_MID, 0), onHead(oval(0.05, 0.04, 0.05, 8), 0, -0.22),
    ...[-1, 1].map((s) => oval(0.12, 0.19, 0.16, 10).translate(s * R, HEAD_MID - 0.08, -0.02)),
  ]);
  const hair = makeHair();
  return {
    hip: g(oval(0.6, 0.34, 0.5)), legL: g(leg), legR: g(leg), shoeL: g(shoe), shoeR: g(shoe),
    torso: g(turned([[0.01, -0.12], [0.6, -0.1], [0.68, 0.06], [0.64, 0.4], [0.54, 0.85], [0.44, 1.1], [0.26, 1.26], [0.01, 1.3]])),
    apron: g(mergeParts([turned([[0.78, -0.42], [0.76, 0], [0.7, 0.42]], 2.3), turned([[0.7, 0.42], [0.61, 0.82], [0.54, 1.02]], 1.25), ringOf(0.66, 0.05, 0).scale(1, 1, 0.86).translate(0, 0.42, 0)]), 'matte'),
    scarf: g(mergeParts([ringOf(0.42, 0.19, 1.16), oval(0.16, 0.42, 0.1).rotateZ(0.15).translate(0.26, 0.76, 0.52)])),
    bag: g(mergeParts([oval(0.52, 0.6, 0.34).translate(0, 0.6, -0.68), oval(0.36, 0.24, 0.16).translate(0, 0.4, -0.96)])),
    armL: g(arm), armR: g(arm), handL: g(hand), handR: g(hand), head: g(head),
    shine: g(mergeParts([-1, 1].flatMap((s) => [onHead(oval(0.05, 0.065, 0.02, 8), s * 0.4 + 0.045, 0.02, R + 0.042), onHead(oval(0.026, 0.03, 0.02, 6), s * 0.4 - 0.05, -0.15, R + 0.036)])), 'gloss'),
    blush: g(mergeParts([-1, 1].map((s) => onHead(oval(0.14, 0.075, 0.03, 10), s * 0.66, -0.31, R - 0.012)))),
    'face-happy': g(face('happy'), 'gloss'), 'face-neutral': g(face('neutral'), 'gloss'), 'face-worried': g(face('worried'), 'gloss'), 'face-angry': g(face('angry'), 'gloss'),
    'hair-short': g(hair['hair-short']), 'hair-side-part': g(hair['hair-side-part']), 'hair-long': g(hair['hair-long']),
    'hair-bun': g(hair['hair-bun']), 'hair-ponytail': g(hair['hair-ponytail']), 'hair-curly': g(hair['hair-curly']),
    'hat-cap': g(mergeParts([dome(1.17, Math.PI / 2, -0.12, 0.26, 0.82), oval(0.72, 0.07, 0.55).rotateX(0.12).translate(0, HEAD_MID + 0.38, 1.22), oval(0.12, 0.07, 0.12, 8).translate(0, HEAD_MID + 1.22, 0)])),
    'hat-beanie': g(mergeParts([dome(1.15, Math.PI / 2, -0.12, 0.3, 0.92), normalize(new THREE.TorusGeometry(1.1, 0.15, 8, 26).rotateX(Math.PI / 2 - 0.12)).translate(0, HEAD_MID + 0.34, 0), oval(0.27, 0.27, 0.27, 10).translate(0, HEAD_MID + 1.46, -0.14)])),
    'hat-tudung': g(mergeParts([
      dome(R * 1.13, Math.PI * 0.6, -0.55, 0), oval(1.02, 1.02, 0.62, 20).translate(0, HEAD_MID - 0.12, -0.5),
      normalize(new THREE.TorusGeometry(0.93, 0.17, 10, 30).rotateX(-0.16)).translate(0, HEAD_MID + 0.02, 0.36),
      oval(0.86, 0.36, 0.66, 18).translate(0, HEAD_MID - 0.98, 0.1), oval(0.6, 0.42, 0.3, 14).translate(0, HEAD_MID - 1.24, 0.42),
    ])),
    'hat-sunhat': g(mergeParts([dome(1.13, Math.PI / 2, -0.1, 0.3, 0.8), oval(1.8, 0.07, 1.8, 28).rotateX(-0.1).translate(0, HEAD_MID + 0.38, 0)])),
  };
}
let library: ReturnType<typeof makeParts> | null = null;

interface Joints { legL: number; legR: number; armL: number; armR: number; outL: number; outR: number; lean: number; headYaw: number; headPitch: number; lift: number }
const REST: Joints = { legL: 0, legR: 0, armL: 0, armR: 0, outL: 0.22, outR: 0.22, lean: 0, headYaw: 0, headPitch: 0, lift: 0 };
/** Negative leg and arm angles swing forward. */
function pose(kind: FigurePose, t: number, stride: number): Joints {
  const j = { ...REST };
  switch (kind) {
    case 'walk': {
      const s = Math.sin(stride);
      return { ...j, legL: s * 0.7, legR: -s * 0.7, armL: -s * 0.55, armR: s * 0.55, lift: Math.abs(Math.cos(stride)) * 0.1 };
    }
    case 'wave': return { ...j, armR: -2.7, outR: 0.35 + Math.sin(t * 9) * 0.3, headPitch: -0.08 };
    case 'angry': return { ...j, armL: -1.5 + Math.sin(t * 13) * 0.45, armR: -1.5 - Math.sin(t * 13) * 0.45, lean: 0.12, headYaw: Math.sin(t * 7) * 0.2, lift: Math.abs(Math.sin(t * 6.5)) * 0.08 };
    case 'sit': return { ...j, legL: -Math.PI / 2, legR: -Math.PI / 2, armL: -0.7, armR: -0.7 - Math.max(0, Math.sin(t * 0.7) - 0.7) * 3, lift: FIG.seat - FIG.hip + 0.36, headYaw: Math.sin(t * 0.4) * 0.3 };
    case 'hold': return { ...j, armL: -1.15, armR: -1.15, outL: -0.14, outR: -0.14, headPitch: 0.05 };
    case 'phone': return { ...j, armR: -2.15, outR: -0.18, headYaw: -0.15 + Math.sin(t * 0.9) * 0.15, headPitch: 0.08 };
    case 'work': return { ...j, armL: -1 + Math.sin(t * 8) * 0.18, armR: -1 - Math.sin(t * 8) * 0.18, lean: 0.08, headPitch: 0.2 };
    default: return { ...j, armL: Math.sin(t * 1.4) * 0.05, armR: -Math.sin(t * 1.4) * 0.05, headYaw: Math.sin(t * 0.5) * 0.25, lift: Math.sin(t * 1.8) * 0.015 };
  }
}

export class Minifig {
  readonly position = new THREE.Vector3();
  /** Radians around y. 0 faces +z. */
  heading = 0;
  scale = 1;
  pose: FigurePose = 'idle';
  expression: Expression = 'neutral';
  visible = true;
  /** Ground speed in studs per second while walking. Sets the step rate. */
  speed = 5;
  pick: PickId | null = null;
  /** @internal */ joints: Joints = { ...REST };
  /** @internal */ time = Math.random() * 10;
  /** @internal */ stride = 0;
  /** @internal */ readonly hands = { L: new THREE.Matrix4(), R: new THREE.Matrix4() };
  constructor(public look: MinifigLook) {}
  /** Point above the hair, in the crowd group's space. */
  headTop(target = new THREE.Vector3()): THREE.Vector3 {
    return target.copy(this.position).setY(this.position.y + (FIG.height + this.joints.lift + 0.3) * this.scale);
  }
  /** Copies the grip matrix of a hand (crowd space, valid after crowd.update) for a cup or phone: `prop.matrixAutoUpdate = false; fig.hand('R', prop.matrix)`. */
  hand(side: 'L' | 'R', target: THREE.Matrix4): THREE.Matrix4 {
    return target.copy(this.hands[side]);
  }
}

const M = () => new THREE.Matrix4();
/** Any number of figures in about 25 draw calls. Parts are written tightly every frame, so hidden figures cost nothing. */
export class MinifigCrowd {
  readonly group = new THREE.Group();
  readonly figures: Minifig[] = [];
  private meshes = new Map<Part, THREE.InstancedMesh>();
  private counts = new Map<Part, number>();
  private color = new THREE.Color();
  private tmp = { root: M(), body: M(), local: M(), out: M(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3() };

  constructor(readonly capacity = 48, private castShadow = true) {}
  add(look: MinifigLook): Minifig {
    const fig = new Minifig(look);
    if (this.figures.length < this.capacity) this.figures.push(fig);
    else console.warn(`MinifigCrowd is full (${this.capacity})`);
    return fig;
  }
  remove(fig: Minifig): void {
    const i = this.figures.indexOf(fig);
    if (i >= 0) this.figures.splice(i, 1);
  }
  private mesh(part: Part): THREE.InstancedMesh {
    let mesh = this.meshes.get(part);
    if (mesh) return mesh;
    library ??= makeParts();
    const { geometry, finish } = library[part];
    mesh = new THREE.InstancedMesh(geometry, solidMaterial(0xffffff, finish), this.capacity);
    mesh.setColorAt(0, this.color.set(0xffffff));
    mesh.castShadow = this.castShadow && !part.startsWith('face') && part !== 'shine' && part !== 'blush';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.picks = [];
    this.meshes.set(part, mesh);
    this.group.add(mesh);
    return mesh;
  }
  private put(part: Part, matrix: THREE.Matrix4, color: number, pick: PickId | null): void {
    const mesh = this.mesh(part);
    const i = this.counts.get(part) ?? 0;
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, this.color.setHex(color));
    mesh.userData.picks[i] = pick;
    this.counts.set(part, i + 1);
  }
  update(dt: number): void {
    const { root, body, local, out, q, e, v, s } = this.tmp;
    this.counts.clear();
    const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => local.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(1, 1, 1));
    for (const fig of this.figures) {
      if (!fig.visible) continue;
      fig.time += dt;
      fig.stride += dt * fig.speed * 1.35;
      const target = pose(fig.pose, fig.time, fig.stride);
      const blend = Math.min(1, dt * 12);
      for (const key of Object.keys(target) as (keyof Joints)[]) fig.joints[key] += (target[key] - fig.joints[key]) * blend;
      const j = fig.joints, { look, pick } = fig;
      root.compose(fig.position, q.setFromEuler(e.set(0, fig.heading, 0)), s.setScalar(fig.scale)).multiply(place(0, j.lift, 0));
      const put = (part: Part, base: THREE.Matrix4, color: number) => this.put(part, out.multiplyMatrices(base, local), color, pick);
      place(-0.29, FIG.hip, 0, j.legL); put('legL', root, look.bottom); put('shoeL', root, SHOE);
      place(0.29, FIG.hip, 0, j.legR); put('legR', root, look.bottom); put('shoeR', root, SHOE);
      place(0, FIG.hip - 0.05, 0); put('hip', root, look.bottom);
      body.multiplyMatrices(root, place(0, FIG.hip, 0, j.lean));
      place(0, 0, 0); put('torso', body, look.top);
      if (look.apron !== null) put('apron', body, look.apron);
      if (look.scarf !== null) put('scarf', body, look.scarf);
      if (look.bag !== null) put('bag', body, look.bag);
      for (const side of ['L', 'R'] as const) {
        const sign = side === 'L' ? 1 : -1;
        place(sign * 0.56, FIG.shoulder - FIG.hip - 0.12, 0, side === 'L' ? j.armL : j.armR, 0, sign * (side === 'L' ? j.outL : j.outR));
        put(`arm${side}`, body, look.top);
        put(`hand${side}`, body, look.skin);
        fig.hands[side].multiplyMatrices(body, local).multiply(local.makeTranslation(0, HAND, 0.1));
      }
      body.multiply(place(0, FIG.headBase - FIG.hip - 0.12, 0, j.headPitch, j.headYaw));
      place(0, 0, 0);
      put('head', body, look.skin);
      put(`face-${fig.expression}`, body, INK);
      put('shine', body, SHINE);
      put('blush', body, BLUSH);
      if (look.hat !== 'none') put(`hat-${look.hat}`, body, look.hatColor);
      if (look.hair !== 'bald' && look.hat !== 'tudung') {
        // Buns and curls would poke through a hat.
        const hair = look.hat === 'none' ? look.hair : look.hair === 'long' || look.hair === 'ponytail' ? 'long' : 'short';
        put(`hair-${hair}`, body, look.hairColor);
      }
    }
    for (const [part, mesh] of this.meshes) {
      mesh.count = this.counts.get(part) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  }
  dispose(): void {
    for (const mesh of this.meshes.values()) mesh.dispose();
    this.meshes.clear();
    this.figures.length = 0;
    this.group.removeFromParent();
  }
}
