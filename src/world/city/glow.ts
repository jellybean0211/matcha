import * as THREE from 'three';
import type { Mark } from './cityBatch';

/**
 * Soft light on the ground under lamps, shop windows and headlights. It is an additive layer, so 60 lamps cost one draw call
 * and no real lights.
 */
export class GlowLayer {
  readonly mesh: THREE.InstancedMesh;
  private material: THREE.ShaderMaterial;
  private fixed = 0;
  private m = new THREE.Matrix4();
  private base = new THREE.Matrix4();
  constructor(private capacity: number, private strength = 0.55) {
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vTint;
        void main() { vUv = uv * 2.0 - 1.0; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position.z -= 0.0004 * gl_Position.w; }`,
      fragmentShader: `uniform float uNight; varying vec2 vUv; varying vec3 vTint;
        void main() { float f = max(0.0, 1.0 - length(vUv)); gl_FragColor = vec4(vTint * f * f * uNight, 1.0); }`,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.material, capacity);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  setFixed(marks: readonly Mark[], color = 0xffb45e): void {
    this.fixed = 0;
    this.mesh.count = 0;
    for (const mark of marks) if (mark.kind === 'pool') this.push(mark.matrix, mark.w, mark.d, color);
    this.fixed = this.mesh.count;
  }
  /** Drops last frame's moving lights. */
  begin(): void { this.mesh.count = this.fixed; }
  push(at: THREE.Matrix4, w: number, d: number, color: number, power = 1): void {
    const i = this.mesh.count;
    if (i >= this.capacity) return;
    this.mesh.setMatrixAt(i, this.base.copy(at).multiply(this.m.makeScale(w, 1, d)));
    this.mesh.setColorAt(i, TINT.set(color).multiplyScalar(this.strength * power));
    this.mesh.count = i + 1;
  }
  end(night: number): void {
    this.material.uniforms.uNight.value = night;
    this.mesh.visible = night > 0.01 && this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); this.mesh.dispose(); }
}
const TINT = new THREE.Color();
