import * as THREE from 'three';
import { BrickBatch, batchMaterial, type Finish } from '../../bricks';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const WHITE = new THREE.Color(1, 1, 1);
export interface StampOptions {
  /** Replaces the kit material of a finish. The caller owns it. */
  materials?: Partial<Record<Finish, THREE.Material>>;
  /** `setLit` works: geometry carries the `aLit` attribute. */
  lit?: boolean;
  /** `place` accepts a colour that tints the model. */
  tinted?: boolean;
  castShadow?: boolean;
}
/** One small model drawn many times, with one draw call per finish. Copies start hidden. */
export class Stamp {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private lit: THREE.InstancedBufferAttribute | null = null;

  constructor(readonly count: number, build: (b: BrickBatch) => void, o: StampOptions = {}) {
    const b = new BrickBatch();
    build(b);
    if (o.lit) this.lit = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1);
    for (const source of b.build({ mode: 'all' }).children as THREE.Mesh[]) {
      const finish = finishOf(source.material as THREE.Material);
      const mesh = new THREE.InstancedMesh(source.geometry, o.materials?.[finish] ?? (source.material as THREE.Material), count);
      mesh.userData.ownsGeometry = true;
      if (this.lit) mesh.geometry.setAttribute('aLit', this.lit);
      for (let i = 0; i < count; i++) {
        mesh.setMatrixAt(i, HIDDEN);
        if (o.tinted) mesh.setColorAt(i, WHITE);
      }
      mesh.castShadow = (o.castShadow ?? true) && finish !== 'glass';
      mesh.receiveShadow = finish !== 'glass';
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }
  place(i: number, matrix: THREE.Matrix4 | null, tint?: THREE.Color): void {
    for (const mesh of this.meshes) {
      mesh.setMatrixAt(i, matrix ?? HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
      if (tint && mesh.instanceColor) { mesh.setColorAt(i, tint); mesh.instanceColor.needsUpdate = true; }
    }
  }
  setLit(i: number, value: number): void {
    if (!this.lit || this.lit.getX(i) === value) return;
    this.lit.setX(i, value);
    this.lit.needsUpdate = true;
  }
  dispose(): void {
    for (const mesh of this.meshes) { mesh.geometry.dispose(); mesh.dispose(); }
  }
}
const FINISHES: Finish[] = ['gloss', 'matte', 'metal', 'glass', 'leaf', 'window', 'lamp', 'neon'];
function finishOf(material: THREE.Material): Finish {
  const found = FINISHES.find((f) => batchMaterial(f, 'vertex') === material);
  if (!found) throw new Error('The kit gave a mesh an unknown material');
  return found;
}
