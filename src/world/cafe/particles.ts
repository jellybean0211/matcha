import * as THREE from 'three';
import { blockGeometry, solidMaterial } from '../../bricks';

interface Crumb { p: THREE.Vector3; v: THREE.Vector3; floor: number; life: number; size: number; spin: number; stick: boolean }

/** Hard little brick crumbs: powder, sesame, splashes, coins and confetti. One draw call. */
export class Crumbs {
  readonly mesh: THREE.InstancedMesh;
  private readonly list: Crumb[] = [];
  private readonly color = new THREE.Color();
  private readonly dummy = new THREE.Object3D();
  private next = 0;
  constructor(private readonly max: number, private readonly gravity = 16) {
    this.mesh = new THREE.InstancedMesh(blockGeometry(1, 1, 1, 0.12), solidMaterial(0xffffff), max);
    this.mesh.setColorAt(0, this.color.set(0xffffff));
    this.mesh.frustumCulled = false;
    this.mesh.count = max;
    for (let i = 0; i < max; i++) {
      this.list.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), floor: 0, life: 0, size: 0, spin: 0, stick: false });
      this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
      this.mesh.setColorAt(i, this.color);
    }
  }
  /** Dies on reaching `floor`, or rests there for the rest of its life when `stick` is set. */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, size: number, floor: number, life = 1.6, stick = false): void {
    const i = this.next;
    this.next = (i + 1) % this.max;
    const c = this.list[i];
    c.p.set(x, y, z);
    c.v.set(vx, vy, vz);
    Object.assign(c, { floor, life, size, stick, spin: Math.random() * 6 });
    this.mesh.setColorAt(i, this.color.setHex(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  burst(at: THREE.Vector3, count: number, colors: readonly number[], power: number, size: number, floor: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = power * (0.3 + Math.random() * 0.7);
      this.emit(at.x, at.y, at.z, Math.cos(a) * r * 0.55, r * (0.9 + Math.random() * 0.6), Math.sin(a) * r * 0.55, colors[i % colors.length], size * (0.7 + Math.random() * 0.6), floor, 1.8, true);
    }
  }
  update(dt: number): void {
    const { dummy } = this;
    for (let i = 0; i < this.max; i++) {
      const c = this.list[i];
      if (c.size === 0) continue;
      c.life -= dt;
      c.v.y -= this.gravity * dt;
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < c.floor) {
        if (!c.stick) c.life = 0;
        c.p.y = c.floor;
        c.v.set(c.v.x * 0.4, -c.v.y * 0.25, c.v.z * 0.4);
      } else c.spin += dt * 9;
      if (c.life <= 0) c.size = 0;
      dummy.position.copy(c.p);
      dummy.rotation.set(c.spin, c.spin * 0.7, 0);
      dummy.scale.setScalar(c.size * Math.min(1, c.life * 4));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear(): void { for (const c of this.list) if (c.size) c.life = 0; }
  dispose(): void { this.mesh.dispose(); }
}

const SIZE = new THREE.Vector2();
interface Puff { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number; alpha: number }
/** Soft round sprites: steam, smoke and temper. One draw call. */
export class Puffs {
  readonly points: THREE.Points;
  private readonly list: Puff[] = [];
  private readonly position: THREE.BufferAttribute;
  private readonly look: THREE.BufferAttribute;
  private readonly tint: THREE.BufferAttribute;
  private readonly material: THREE.ShaderMaterial;
  private readonly color = new THREE.Color();
  private next = 0;
  /** `scale` is the scale of the parent group, which point sprites do not inherit. */
  constructor(private readonly max: number, renderer: THREE.WebGLRenderer, scale = 1) {
    const g = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.look = new THREE.BufferAttribute(new Float32Array(max * 2), 2);
    this.tint = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    g.setAttribute('position', this.position);
    g.setAttribute('look', this.look);
    g.setAttribute('tint', this.tint);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uHeight: { value: 900 } },
      vertexShader: `attribute vec2 look; attribute vec3 tint; uniform float uHeight; varying float vA; varying vec3 vC;
        void main() { vA = look.y; vC = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = look.x * uHeight * projectionMatrix[1][1] / max(0.1, -mv.z); }`,
      fragmentShader: `varying float vA; varying vec3 vC;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, d) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    this.points.onBeforeRender = () => { this.material.uniforms.uHeight.value = renderer.getDrawingBufferSize(SIZE).y * scale / 2; };
    for (let i = 0; i < max; i++) this.list.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, life: 0, size: 0, alpha: 0 });
  }
  emit(x: number, y: number, z: number, rise: number, size: number, alpha: number, color = 0xffffff, life = 1.7): void {
    const i = this.next;
    this.next = (i + 1) % this.max;
    const c = this.list[i];
    c.p.set(x, y, z);
    c.v.set((Math.random() - 0.5) * 0.35, rise, (Math.random() - 0.5) * 0.35);
    Object.assign(c, { age: 0, life, size, alpha });
    this.color.setHex(color).toArray(this.tint.array, i * 3);
    this.tint.needsUpdate = true;
  }
  update(dt: number): void {
    this.list.forEach((c, i) => {
      c.age += dt;
      const t = c.life > 0 ? c.age / c.life : 1;
      c.p.addScaledVector(c.v, dt);
      c.p.x += Math.sin(c.age * 3 + i) * dt * 0.12;
      this.position.setXYZ(i, c.p.x, c.p.y, c.p.z);
      this.look.setXY(i, c.size * (0.5 + t * 1.2), t >= 1 ? 0 : c.alpha * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05)));
    });
    this.position.needsUpdate = this.look.needsUpdate = true;
  }
  clear(): void { for (const c of this.list) c.life = 0; }
  dispose(): void { this.points.geometry.dispose(); this.material.dispose(); }
}
/** Turns a rate per second into whole emissions per frame. */
export class Emitter {
  private owed = 0;
  take(rate: number, dt: number): number {
    this.owed = Math.min(12, this.owed + rate * dt);
    const n = Math.floor(this.owed);
    this.owed -= n;
    return n;
  }
}
