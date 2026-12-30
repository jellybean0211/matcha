import * as THREE from 'three';
import type { CameraAnchor } from '../../contract';
import { damp, TO_CAMERA } from './layout';

const DISTANCE = 108, CENTRE = new THREE.Vector3(0, 4.7, -10.4);
/** Half of the room's size on screen, in studs, walls and drink bubble included. */
const HALF_HEIGHT = 16.6, HALF_WIDTH = 20.5;
export const MAX_ZOOM = 2.8;
const PORTRAIT_ZOOM = 3.4;

/** The tilted view. Wheel zooms; the closer it is, the more it follows the player. */
export class RoomCamera {
  readonly anchor: CameraAnchor = { position: new THREE.Vector3(), target: CENTRE.clone(), fov: 17, tilt: { focus: 0.5, blur: 0.22 } };
  private goal = 1;
  private zoom = 1;
  private on = false;
  private readonly look = CENTRE.clone();
  private readonly want = new THREE.Vector3();
  private readonly wheel = (e: WheelEvent) => {
    if (!this.on) return;
    e.preventDefault();
    this.goal = THREE.MathUtils.clamp(this.goal * Math.exp(-THREE.MathUtils.clamp(e.deltaY, -120, 120) * 0.0022), 1, MAX_ZOOM);
  };
  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.addEventListener('wheel', this.wheel, { passive: false });
    this.update(false, null, 0);
  }
  /** `portrait`: close to the head barista, for the mirror. */
  update(on: boolean, player: THREE.Vector3 | null, dt: number, portrait = false, cut = false): void {
    this.on = on;
    this.zoom += ((portrait ? PORTRAIT_ZOOM : this.goal) - this.zoom) * (cut ? 1 : damp(portrait ? 5 : 9, dt));
    const follow = THREE.MathUtils.smoothstep(this.zoom, 1, 1.7);
    this.want.copy(CENTRE);
    // Aim between the player and the drink bubble above the counter.
    if (player) this.want.lerp(new THREE.Vector3(player.x, portrait ? 3 : 4.6, player.z), portrait ? 1 : follow * 0.85);
    this.look.lerp(this.want, cut ? 1 : damp(portrait ? 5 : 3.2, dt));
    const aspect = window.innerWidth / Math.max(1, window.innerHeight), half = Math.max(HALF_HEIGHT, HALF_WIDTH / aspect) / this.zoom;
    this.anchor.target.copy(this.look);
    this.anchor.position.copy(this.look).addScaledVector(TO_CAMERA, DISTANCE);
    this.anchor.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / DISTANCE));
  }
  dispose(): void { this.canvas.removeEventListener('wheel', this.wheel); }
}
