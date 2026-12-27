/** The real-size trays: in the player's hands, or resting on the bar. */
import * as THREE from 'three';
import type { GameState, WorldView } from '../../contract';
import { disposeGroup } from '../../bricks';
import { DrinkView, Fills } from './drinkView';
import { hitBox } from './decor';
import { COUNTER, damp, TRAY_REST } from './layout';

const SIZE = 0.8;
export class Trays {
  readonly group = new THREE.Group();
  readonly fills = [new Fills(), new Fills()];
  readonly views = [new DrinkView(), new DrinkView()];
  private snap = true;
  constructor() {
    this.views.forEach((v, i) => {
      v.group.position.set(TRAY_REST[i], COUNTER.top + 0.12, COUNTER.z);
      v.group.add(hitBox(`tray:${i}`, 0, 0, 0, 2.6, 1.7, 2.2));
      this.group.add(v.group);
    });
  }
  /** Before anything that reads the fills. */
  remember(state: Readonly<GameState>): void { this.fills.forEach((f, i) => f.update(state.shift?.trays[i]?.drink ?? null)); }
  reset(): void { this.snap = true; this.views.forEach((v) => v.reset()); }
  /** `hands` is where a carried tray belongs. Runs after the player moved. */
  update(state: Readonly<GameState>, view: WorldView, dt: number, hands: { position: THREE.Vector3; heading: number } | null): void {
    const shift = state.shift, count = shift?.trays.length ?? (state.business.upgrades.includes('second-tray') ? 2 : 1);
    const p = new THREE.Vector3();
    this.views.forEach((v, i) => {
      const g = v.group, held = hands !== null && shift?.player?.carrying === i;
      g.visible = i < count;
      if (!g.visible) return;
      if (held) p.copy(hands.position); else p.set(TRAY_REST[i], COUNTER.top + 0.12, COUNTER.z);
      const far = g.position.distanceTo(p);
      // A held tray sticks to the hands; one that is picked up or put down glides there.
      if (this.snap || (held && far < 0.6)) g.position.copy(p); else g.position.lerp(p, damp(held ? 22 : 11, dt));
      g.rotation.y = held ? hands.heading : 0;
      g.scale.setScalar(SIZE);
      v.update(shift?.trays[i] ?? null, this.fills[i], shift?.activeTray === i, view, dt, null);
    });
    this.snap = false;
  }
  dispose(): void {
    this.views.forEach((v) => v.dispose());
    disposeGroup(this.group);
  }
}
