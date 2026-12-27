import * as THREE from 'three';
import type { PickId, ScreenPoint } from '../contract';

/** Finds pickable objects by userData. Only marked objects are tested, so scenery never blocks a click and costs nothing. */
export class Picker {
  private ray = new THREE.Raycaster();
  constructor(private camera: THREE.PerspectiveCamera) {}

  private targets(root: THREE.Object3D): THREE.Object3D[] {
    const found: THREE.Object3D[] = [];
    root.traverseVisible((o) => { if (o.userData.pick || o.userData.picks) found.push(o); });
    return found;
  }
  at(x: number, y: number, root: THREE.Object3D): PickId | null {
    this.ray.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2), this.camera);
    for (const hit of this.ray.intersectObjects(this.targets(root), true)) {
      const many = hit.object.userData.picks as (PickId | null)[] | undefined;
      const id = many && hit.instanceId !== undefined ? many[hit.instanceId] : null;
      if (id) return id;
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o.userData.pick) return o.userData.pick as PickId;
    }
    return null;
  }
  toScreen(p: THREE.Vector3): ScreenPoint {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight, visible: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
  }
  private centers(id: PickId, root: THREE.Object3D): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    const matrix = new THREE.Matrix4();
    for (const o of this.targets(root)) {
      if (o.userData.pick === id) {
        const box = new THREE.Box3().setFromObject(o);
        if (!box.isEmpty()) out.push(box.getCenter(new THREE.Vector3()));
      }
      if (o instanceof THREE.InstancedMesh) {
        (o.userData.picks as (PickId | null)[] | undefined)?.slice(0, o.count).forEach((p, i) => {
          if (p !== id) return;
          o.getMatrixAt(i, matrix);
          o.geometry.computeBoundingBox();
          out.push(o.geometry.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(matrix).applyMatrix4(o.matrixWorld));
        });
      }
    }
    return out;
  }
  center(id: PickId, root: THREE.Object3D): THREE.Vector3 | null {
    return this.centers(id, root)[0] ?? null;
  }
  /** A screen position where a click really hits `id`. For tests. */
  clickPoint(id: PickId, root: THREE.Object3D): ScreenPoint | null {
    root.updateMatrixWorld(true);
    // Highest part first: a head stays clear of the counter and the HUD.
    for (const c of this.centers(id, root).sort((a, b) => b.y - a.y)) {
      const p = this.toScreen(c);
      if (p.visible && this.at(p.x, p.y, root) === id) return p;
    }
    return null;
  }
}
