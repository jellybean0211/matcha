import * as THREE from 'three';
import type { DrinkId, VesselId } from '../../contract';
import { cached, normalize, PALETTE, solidMaterial } from '../../bricks';

export interface VesselShape { height: number; floor: number; inner(t: number): number }
const lerp = THREE.MathUtils.lerp;
/** `inner(t)` is the inside radius at t from the inside floor (0) to the rim (1). */
export const SHAPES: Record<VesselId, VesselShape> = {
  bowl: { height: 0.98, floor: 0.2, inner: (t) => 0.42 + 0.6 * Math.sqrt(Math.max(0, t)) * (1 - 0.08 * t) },
  cup: { height: 1.25, floor: 0.12, inner: (t) => lerp(0.5, 0.67, t) },
  glass: { height: 1.7, floor: 0.16, inner: (t) => lerp(0.47, 0.58, t) },
};
const WALL = { bowl: 0.09, cup: 0.08, glass: 0.05 } as const;
/** Levels stay under the rim of the wide bowl so the foam has a wall to climb. */
export const surfaceY = (v: VesselId, level: number): number => SHAPES[v].floor + (SHAPES[v].height - SHAPES[v].floor) * level;

export function vesselGeometry(v: VesselId): THREE.BufferGeometry {
  return cached(`vessel:${v}`, () => {
    const s = SHAPES[v], w = WALL[v], points: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)];
    if (v === 'bowl') points.push(new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 0.12));
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      points.push(new THREE.Vector2(s.inner(t) + w, v === 'bowl' ? lerp(0.13, s.height, t) : s.height * t));
    }
    points.push(new THREE.Vector2(s.inner(1) + w * 0.5, s.height + 0.035));
    for (let i = steps; i >= 0; i--) points.push(new THREE.Vector2(s.inner(i / steps), surfaceY(v, i / steps)));
    points.push(new THREE.Vector2(0.001, s.floor));
    return normalize(new THREE.LatheGeometry(points, 32));
  });
}
/** Cup handle, bowl glaze band or glass foot. */
function trimGeometry(v: VesselId): THREE.BufferGeometry {
  return cached(`vessel-trim:${v}`, () => {
    if (v === 'cup') return normalize(new THREE.TorusGeometry(0.32, 0.075, 8, 18, Math.PI * 1.2)).rotateZ(-Math.PI * 0.6).translate(0.74, 0.62, 0);
    if (v === 'bowl') return normalize(new THREE.TorusGeometry(SHAPES.bowl.inner(1) + 0.045, 0.06, 8, 32)).rotateX(Math.PI / 2).translate(0, SHAPES.bowl.height + 0.01, 0);
    return normalize(new THREE.CylinderGeometry(0.53, 0.55, 0.14, 24)).translate(0, 0.07, 0);
  });
}
const CLEAR_CUP = new THREE.MeshStandardMaterial({ color: 0xece6d6, roughness: 0.25, transparent: true, opacity: 0.42, depthWrite: false });
export function makeVessel(v: VesselId, clear = false): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(vesselGeometry(v), clear ? CLEAR_CUP : solidMaterial({ bowl: 0x2c3230, cup: 0xe6dfcd, glass: 0xdff0f4 }[v], v === 'glass' ? 'glass' : 'gloss'));
  const trim = new THREE.Mesh(trimGeometry(v), solidMaterial({ bowl: PALETTE.gold, cup: PALETTE.black, glass: 0xcfe6ea }[v], v === 'bowl' ? 'metal' : v === 'glass' ? 'glass' : 'gloss'));
  if (v === 'cup') trim.rotation.y = 0.9;
  body.castShadow = v !== 'glass' && !clear;
  body.receiveShadow = true;
  if (v === 'glass' || clear) body.renderOrder = 3;
  group.add(body, trim);
  return group;
}

export const LIQUID = { water: 0xc8dcc0, matcha: 0x5f9a2c, hojicha: 0x8a4f26, milk: 0xf6f0e2, strawberry: 0xd8344a, foamMatcha: 0xa9cf6d, foamHojicha: 0xcf9d6c, powderMatcha: 0x86b83c, powderHojicha: 0x9a5c30 } as const;
export const TOP_COLOR: Record<DrinkId, number> = {
  usucha: LIQUID.foamMatcha, 'matcha-latte': 0xb7d38a, 'iced-matcha-latte': 0xc5dba0, 'hojicha-latte': 0xcfa57c, 'strawberry-matcha': LIQUID.foamMatcha, 'kuro-latte': 0xa9bf82,
};
/** Small finished drink for a hand or a table. */
export function makeServed(v: VesselId, drink: DrinkId, scale = 0.62): THREE.Group {
  const group = makeVessel(v), level = 0.82;
  const top = new THREE.Mesh(cached('disc', () => normalize(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2))), solidMaterial(TOP_COLOR[drink]));
  const r = SHAPES[v].inner(level) - 0.01;
  top.scale.set(r, 1, r);
  top.position.y = surfaceY(v, level);
  group.add(top);
  if (v === 'glass') {
    const side = new THREE.Mesh(cached('served-column', () => normalize(new THREE.CylinderGeometry(1, 0.86, 1, 20, 1, true).translate(0, 0.5, 0))), solidMaterial(drink === 'strawberry-matcha' ? 0xe58a94 : 0xcfe0b4));
    side.scale.set(r, surfaceY(v, level) - 0.16, r);
    side.position.y = 0.16;
    group.add(side);
  }
  group.scale.setScalar(scale);
  return group;
}
