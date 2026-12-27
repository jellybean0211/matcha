import * as THREE from 'three';
import { makeRandom } from '../../rng';
import { CityBatch, fxMaterial, PAINT, toColor } from './cityBatch';

interface Bird { x: number; z: number; toX: number; toZ: number; heading: number; wait: number; air: number; seed: number }
/** Pavement right of the cafe, clear of the guests who queue at the door. */
const HOME = { x: 21, z: 4.6, w: 11, d: 4 } as const;
const FLIGHT = 2.6;

/** Pigeons that peck about in front of the room camera and fly up when somebody walks through them. */
export class Birds {
  readonly mesh: THREE.InstancedMesh;
  private fx = fxMaterial(0.45);
  private rand = makeRandom(515);
  private birds: Bird[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(lowDetail: boolean) {
    const b = new CityBatch();
    b.block(0, 0.3, 0, 0.5, 0.42, 0.85, { color: PAINT, bevel: 0.1 });
    b.block(0, 0.42, -0.6, 0.34, 0.14, 0.5, { color: 0x3d444b });
    b.block(0, 0.6, 0.38, 0.3, 0.42, 0.3, { color: 0x4f7a68, bevel: 0.06 });
    b.block(0, 0.78, 0.58, 0.1, 0.1, 0.18, { color: 0xe0a030 });
    for (const s of [-1, 1]) { b.block(s * 0.28, 0.4, -0.08, 0.1, 0.3, 0.7, { color: 0x6b757e }); b.block(s * 0.13, 0, 0.05, 0.07, 0.32, 0.07, { color: 0xd9713a }); }
    const count = lowDetail ? 4 : 11;
    this.mesh = new THREE.InstancedMesh(b.bake(), this.fx.material, count);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const [x, z] = this.spot();
      this.birds.push({ x, z, toX: x, toZ: z, heading: this.rand() * 6.3, wait: this.rand() * 4, air: 0, seed: this.rand() * 10 });
      this.mesh.setColorAt(i, toColor([0x9aa4ad, 0x7f8a94, 0xc9ced2, 0x8d7f78][i % 4]));
    }
  }
  private spot(): [number, number] {
    return [HOME.x + (this.rand() - 0.5) * HOME.w, HOME.z + (this.rand() - 0.5) * HOME.d];
  }
  update(dt: number, time: number, night: number, walkers: readonly THREE.Vector3[]): void {
    this.fx.uniforms.uNight.value = night;
    this.birds.forEach((b, i) => {
      let y = 0, lean = 0, roll = 0;
      const dx = b.toX - b.x, dz = b.toZ - b.z, left = Math.hypot(dx, dz);
      if (b.air > 0) {
        const step = Math.min(1, dt / b.air);
        b.x += dx * step;
        b.z += dz * step;
        b.air = Math.max(0, b.air - dt);
        y = Math.sin((b.air / FLIGHT) * Math.PI) * 5;
        lean = -0.25;
        roll = Math.sin(time * 26 + b.seed) * 0.45;
      } else if (walkers.some((w) => (w.x - b.x) ** 2 + (w.z - b.z) ** 2 < 3)) {
        [b.toX, b.toZ] = this.spot();
        b.air = FLIGHT;
        b.heading = Math.atan2(b.toX - b.x, b.toZ - b.z);
      } else if (left > 0.05) {
        const step = Math.min(left, dt * 1.5);
        b.x += (dx / left) * step;
        b.z += (dz / left) * step;
        b.heading = Math.atan2(dx, dz);
        y = Math.abs(Math.sin(time * 14 + b.seed)) * 0.07;
      } else {
        b.wait -= dt;
        lean = Math.max(0, Math.sin(time * 5 + b.seed)) * (Math.sin(time * 0.7 + b.seed) > 0 ? 0.7 : 0);
        if (b.wait < 0) {
          b.wait = 1.5 + this.rand() * 4;
          b.toX = THREE.MathUtils.clamp(b.x + (this.rand() - 0.5) * 3, HOME.x - HOME.w / 2, HOME.x + HOME.w / 2);
          b.toZ = THREE.MathUtils.clamp(b.z + (this.rand() - 0.5) * 2, HOME.z - HOME.d / 2, HOME.z + HOME.d / 2);
        }
      }
      this.q.setFromEuler(this.e.set(lean, b.heading, roll, 'YXZ'));
      this.mesh.setMatrixAt(i, this.m.compose(this.p.set(b.x, y, b.z), this.q, this.one));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.fx.material.dispose(); this.mesh.dispose(); }
}
