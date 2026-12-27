import * as THREE from 'three';
import type { CameraAnchor } from '../contract';

const SECONDS = 1.2;
/** Glides between anchors. Reads the anchor every frame, so a module may move its own anchor (flyover, idle sway). */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(35, 1, 0.5, 900);
  readonly tilt = { focus: 0.5, blur: 0.6 };
  private from = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 35, focus: 0.5, blur: 0.6 };
  private now = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 35, focus: 0.5, blur: 0.6 };
  private t = 1;
  private current: CameraAnchor | null = null;

  /** `cut` jumps, for moves between the street scene and the map scene. */
  go(anchor: CameraAnchor, cut: boolean): void {
    if (anchor === this.current) return;
    this.t = cut || !this.current ? 1 : 0;
    this.current = anchor;
    this.from = { ...this.now, position: this.now.position.clone(), target: this.now.target.clone() };
  }
  update(dt: number): void {
    const a = this.current;
    if (!a) return;
    this.t = Math.min(1, this.t + dt / SECONDS);
    const k = this.t * this.t * (3 - 2 * this.t), { from, now, camera } = this;
    now.position.lerpVectors(from.position, a.position, k);
    now.target.lerpVectors(from.target, a.target, k);
    now.fov = THREE.MathUtils.lerp(from.fov, a.fov, k);
    now.focus = THREE.MathUtils.lerp(from.focus, a.tilt.focus, k);
    now.blur = THREE.MathUtils.lerp(from.blur, a.tilt.blur, k);
    this.tilt.focus = now.focus;
    this.tilt.blur = now.blur;
    camera.position.copy(now.position);
    camera.fov = now.fov;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    camera.lookAt(now.target);
    camera.updateMatrixWorld();
  }
}
