import * as THREE from 'three';
import type { CameraAnchor } from '../../contract';
import { LOT, SITES } from './layout';

const YAW = 0.2, PITCH = 0.95;
/** Part of the screen that must hold the sites, in fractions from the top left. */
interface Frame { left: number; right: number; top: number; bottom: number }
interface Corner { point: THREE.Vector3; district: number }
const CORNERS: Corner[] = SITES.flatMap(({ position: p, district }) => [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [0, 4.8].map((y) => ({ district, point: new THREE.Vector3(p.x + (x * LOT) / 2, y, p.z + (z * LOT) / 2) })))));

/** Moves the camera, without turning it, to the nearest place from which every site lies inside its frame. */
export function fitSites(anchor: CameraAnchor, frameOf: (district: number) => Frame, aspect: number, yaw = YAW, pitch = PITCH): void {
  const back = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = back.clone().cross(right);
  const tan = Math.tan(THREE.MathUtils.degToRad(anchor.fov) / 2);
  const rows = CORNERS.map(({ point, district }) => {
    const f = frameOf(district);
    return {
      x: point.dot(right), y: point.dot(up), z: point.dot(back),
      l: (f.left * 2 - 1) * tan * aspect, r: (f.right * 2 - 1) * tan * aspect, b: (1 - f.bottom * 2) * tan, t: (1 - f.top * 2) * tan,
    };
  });
  /** Allowed camera offsets at one distance; empty when low > high. */
  const room = (away: number) => {
    const out = { x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity };
    for (const q of rows) {
      const depth = away - q.z;
      out.x0 = Math.max(out.x0, q.x - q.r * depth); out.x1 = Math.min(out.x1, q.x - q.l * depth);
      out.y0 = Math.max(out.y0, q.y - q.t * depth); out.y1 = Math.min(out.y1, q.y - q.b * depth);
    }
    return out;
  };
  let near = 60, far = 900;
  for (let i = 0; i < 30; i++) {
    const middle = (near + far) / 2, r = room(middle);
    if (r.x0 <= r.x1 && r.y0 <= r.y1) far = middle; else near = middle;
  }
  const r = room(far);
  anchor.position.copy(right).multiplyScalar((r.x0 + r.x1) / 2).addScaledVector(up, (r.y0 + r.y1) / 2).addScaledVector(back, far);
  anchor.target.copy(anchor.position).addScaledVector(back, -far);
}
/** The part of the window the office leaves free on the City tab: right of its panel, under the top bar and around the "Open the cafe" card in the corner. */
export function mapFrames(width: number, height: number): (district: number) => Frame {
  const panel = 12 + Math.max(0, Math.min(560, width - 370));
  const free = { left: (panel + 10) / width, right: 1 - 12 / width, top: 92 / height, bottom: 1 - 18 / height };
  const aboveCard = { ...free, bottom: 1 - CARD.top / height }, besideCard = { ...free, right: 1 - CARD.width / width };
  return (district) => (district === 6 ? aboveCard : district === 2 ? besideCard : free);
}
const CARD = { width: 340, top: 322 } as const;

/** [x, y, z] of the camera and [x, y, z] it looks at. It runs along every row, so each cafe passes close to the lens, front first. */
const PATH: [number, number, number, number, number, number][] = [
  [-66, 26, 84, -34, 0, 38], [-42, 14, 64, -28, 1, 38], [-14, 12, 63, -2, 1, 38], [10, 13, 60, 12, 1, 34], [44, 15, 44, 32, 1, 12],
  [30, 13, 36, 14, 2, 10], [0, 14, 38, -10, 1, 10], [-34, 13, 36, -34, 1, 8], [-54, 14, 18, -36, 1, -10], [-32, 13, 12, -20, 1, -12],
  [0, 13, 12, 8, 1, -14], [34, 14, 12, 34, 1, -14], [54, 15, -6, 34, 2, -34], [30, 14, -12, 20, 3, -38], [0, 15, -11, -6, 6, -40],
  [-32, 14, -11, -34, 1, -40], [-58, 24, 6, -20, 1, -22],
];
const FLIGHT = 44, RISE = 9;
export class Flyover {
  readonly anchor: CameraAnchor = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 34, tilt: { focus: 0.45, blur: 0.5 } };
  private eye = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  private look = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(p[3], p[4], p[5])), false, 'centripetal');
  private wide: CameraAnchor = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 34, tilt: { focus: 0.6, blur: 0.12 } };
  time = 0;

  restart(): void { this.time = 0; }
  /** True once the whole city is in the picture. */
  get done(): boolean { return this.time >= FLIGHT + RISE; }
  update(dt: number): void {
    this.time += dt;
    const { anchor, wide, eye, look } = this, height = window.innerHeight;
    // The ending text covers the lower part of the screen.
    const frame = { left: 0.05, right: 0.95, top: 0.08, bottom: Math.max(0.6, 1 - 250 / height) };
    fitSites(wide, () => frame, window.innerWidth / height, 0.36 + Math.sin(Math.max(0, this.time - FLIGHT) * 0.07) * 0.16, 0.74);
    const t = Math.min(1, this.time / FLIGHT), rise = THREE.MathUtils.smootherstep(this.time, FLIGHT - 1.5, FLIGHT + RISE);
    // Same parameter on both curves keeps each look-at point paired with its camera point.
    eye.getPoint(t, anchor.position);
    look.getPoint(t, anchor.target);
    anchor.position.lerp(wide.position, rise);
    anchor.target.lerp(wide.target, rise);
    anchor.tilt.focus = THREE.MathUtils.lerp(0.45, wide.tilt.focus, rise);
    anchor.tilt.blur = THREE.MathUtils.lerp(0.5, wide.tilt.blur, rise);
  }
}
