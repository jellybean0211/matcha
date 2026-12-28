/** Whatever was bought while the cafe is open waits in boxes by the door until closing. */
import * as THREE from 'three';
import { BrickBatch, disposeGroup } from '../../bricks';
import type { GameState } from '../../contract';

const SPOTS = [[-4.6, 0, 1.5], [-6.7, 0, 1.2], [-4.9, 1.45, 1.4], [-8.7, 0, 1.4], [-6.6, 1.45, 1.3]] as const, DROP_SECONDS = 0.45;
export class Parcels {
  readonly group = new THREE.Group();
  private readonly boxes = SPOTS.map(([x, y, z], i) => {
    const b = new BrickBatch(), w = 1.8 - (y ? 0.35 : 0), ribbon = i % 2 ? 0xe6c25a : 0x9ccb5f;
    b.block(0, 0, 0, w, 1.4, w * 0.9, { color: 0xc99a62, finish: 'matte' });
    b.block(0, 0.01, 0, w + 0.04, 1.42, 0.28, { color: ribbon });
    b.block(0, 0.01, 0, 0.28, 1.42, w * 0.9 + 0.04, { color: ribbon });
    const box = b.build({ castShadow: true });
    box.position.set(x, y, z);
    box.rotation.y = (i * 0.37) % 0.5 - 0.2;
    box.visible = false;
    this.group.add(box);
    return { box, y, age: 0 };
  });
  update({ shift, business: b }: Readonly<GameState>, dt: number, still: boolean): void {
    const s = shift?.setup, waiting = s ? b.layout.items.filter((i) => !s.layout.items.some((x) => x.id === i.id)).length + b.upgrades.filter((u) => !s.upgrades.includes(u)).length + (s.branchId === b.homeBranchId ? Number(s.layout.floor !== b.layout.floor) + Number(s.layout.wall !== b.layout.wall) : 0) : 0;
    this.boxes.forEach((p, i) => {
      if (i >= waiting) { p.box.visible = false; p.age = 0; return; }
      p.box.visible = true;
      p.age += dt;
      p.box.position.y = p.y + (still ? 0 : (1 - Math.min(1, p.age / DROP_SECONDS)) ** 2 * 6);
    });
  }
  dispose(): void { for (const p of this.boxes) disposeGroup(p.box); }
}
