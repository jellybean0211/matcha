import * as THREE from 'three';

const MAX = 900;
/** Landing dust, confetti and fireworks. One draw call, hidden when nothing flies. */
export class Sparks {
  readonly points: THREE.Points;
  private position = new Float32Array(MAX * 3);
  private color = new Float32Array(MAX * 3);
  private size = new Float32Array(MAX);
  private velocity = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private span = new Float32Array(MAX).fill(1);
  private drag = new Float32Array(MAX);
  private next = 0;
  private alive = 0;
  private material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute float aSize; attribute vec3 aTint; varying vec3 vTint; void main() { vTint = aTint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = aSize * projectionMatrix[1][1] * 420.0 / -p.z; }',
    fragmentShader: 'varying vec3 vTint; void main() { vec2 q = abs(gl_PointCoord - 0.5); if (max(q.x, q.y) > 0.42) discard; gl_FragColor = vec4(vTint, 1.0);\n#include <colorspace_fragment>\n}',
  });
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    g.setAttribute('aTint', new THREE.BufferAttribute(this.color, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }
  burst(at: THREE.Vector3, count: number, colors: readonly number[], speed: number, seconds: number, round = false): void {
    for (let k = 0; k < count; k++) {
      const i = this.next, a = Math.random() * Math.PI * 2, up = round ? Math.random() * 2 - 1 : Math.random() * 0.7, flat = Math.sqrt(1 - up * up), v = speed * (0.55 + Math.random() * 0.45);
      this.next = (this.next + 1) % MAX;
      at.toArray(this.position, i * 3);
      C.set(colors[k % colors.length]).toArray(this.color, i * 3);
      this.velocity.set([Math.cos(a) * flat * v, up * v, Math.sin(a) * flat * v], i * 3);
      this.life[i] = this.span[i] = seconds * (0.7 + Math.random() * 0.5);
      this.drag[i] = round ? 1.6 : 2.4;
    }
    this.alive = Math.max(this.alive, seconds * 1.3);
    this.points.visible = true;
  }
  update(dt: number): void {
    if (this.alive <= 0) return;
    this.alive -= dt;
    this.points.visible = this.alive > 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt;
      const slow = Math.exp(-this.drag[i] * dt);
      for (let a = 0; a < 3; a++) {
        this.velocity[i * 3 + a] *= slow;
        this.position[i * 3 + a] += this.velocity[i * 3 + a] * dt;
      }
      this.velocity[i * 3 + 1] -= 5 * dt;
      this.size[i] = 0.75 * Math.max(0, this.life[i] / this.span[i]);
    }
    for (const name of ['position', 'aTint', 'aSize']) this.points.geometry.getAttribute(name).needsUpdate = true;
  }
  dispose(): void { this.points.geometry.dispose(); this.material.dispose(); }
}
const C = new THREE.Color();
