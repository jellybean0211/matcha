import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type P = [number, number, number];
const cache = new Map<string, THREE.BufferGeometry>();
/** Geometries are shared for the life of the page. Never dispose them. */
export function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = cache.get(key);
  if (!geometry) cache.set(key, (geometry = make()));
  return geometry;
}
const n = (v: number) => Math.round(v * 1000) / 1000;

/** Non-indexed, position and normal only, so everything in the kit can merge. */
export function normalize(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = source.index ? source.toNonIndexed() : source;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', flat.getAttribute('position'));
  out.setAttribute('normal', flat.getAttribute('normal'));
  return out;
}
export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(normalize));
}
/** Flat-shaded convex solid. Winding is fixed automatically. */
export function convex(faces: P[][]): THREE.BufferGeometry {
  const center = new THREE.Vector3();
  let count = 0;
  for (const face of faces) for (const p of face) { center.add(new THREE.Vector3(...p)); count++; }
  center.divideScalar(count);
  const position: number[] = [];
  const normal: number[] = [];
  for (const face of faces) {
    let points = face.map((p) => new THREE.Vector3(...p));
    const at = (list: THREE.Vector3[]) => new THREE.Vector3().subVectors(list[1], list[0]).cross(new THREE.Vector3().subVectors(list[2], list[0])).normalize();
    let dir = at(points);
    if (dir.dot(points[0].clone().sub(center)) < 0) {
      points = points.reverse();
      dir = at(points);
    }
    for (let i = 1; i < points.length - 1; i++) {
      for (const p of [points[0], points[i], points[i + 1]]) {
        position.push(p.x, p.y, p.z);
        normal.push(dir.x, dir.y, dir.z);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return out;
}

/** Box with chamfered edges. Origin: centre of the bottom face. */
export function blockGeometry(w: number, h: number, d: number, bevel = 0.05): THREE.BufferGeometry {
  const c = Math.min(bevel, w / 3, h / 3, d / 3);
  return cached(`block:${n(w)}:${n(h)}:${n(d)}:${n(c)}`, () => {
    const x = w / 2, z = d / 2;
    const corner = (sx: number, sy: number, sz: number, face: 0 | 1 | 2): P => [
      sx * (x - (face === 0 ? 0 : c)), sy > 0 ? h - (face === 1 ? 0 : c) : face === 1 ? 0 : c, sz * (z - (face === 2 ? 0 : c)),
    ];
    const faces: P[][] = [];
    const s = [-1, 1];
    for (const a of s) {
      faces.push([corner(a, -1, -1, 0), corner(a, 1, -1, 0), corner(a, 1, 1, 0), corner(a, -1, 1, 0)]);
      faces.push([corner(-1, a, -1, 1), corner(1, a, -1, 1), corner(1, a, 1, 1), corner(-1, a, 1, 1)]);
      faces.push([corner(-1, -1, a, 2), corner(1, -1, a, 2), corner(1, 1, a, 2), corner(-1, 1, a, 2)]);
      for (const e of s) {
        faces.push([corner(a, e, -1, 0), corner(a, e, 1, 0), corner(a, e, 1, 1), corner(a, e, -1, 1)]);
        faces.push([corner(a, -1, e, 0), corner(a, 1, e, 0), corner(a, 1, e, 2), corner(a, -1, e, 2)]);
        faces.push([corner(-1, a, e, 1), corner(1, a, e, 1), corner(1, a, e, 2), corner(-1, a, e, 2)]);
        for (const f of s) faces.push([corner(a, e, f, 0), corner(a, e, f, 1), corner(a, e, f, 2)]);
      }
    }
    return convex(faces);
  });
}
/** The visible skin of one laid brick: front plus chamfers only. Origin: centre of the back face, facing +z. */
export function facingGeometry(w: number, h: number, depth = 0.14, gap = 0.035, chamfer = 0.07): THREE.BufferGeometry {
  return cached(`facing:${n(w)}:${n(h)}:${n(depth)}`, () => {
    const x = w / 2 - gap, y = h / 2 - gap, ix = x - chamfer, iy = y - chamfer;
    const back: P[] = [[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]];
    const front: P[] = [[-ix, -iy, depth], [ix, -iy, depth], [ix, iy, depth], [-ix, iy, depth]];
    return convex([front, ...[0, 1, 2, 3].map((i) => [back[i], back[(i + 1) % 4], front[(i + 1) % 4], front[i]])]);
  });
}
/** Wedge that falls from full height at the back (-z) to `lip` at the front (+z). Origin: centre of the bottom. */
export function slopeGeometry(w: number, h: number, d: number, lip = 0.12): THREE.BufferGeometry {
  return cached(`slope:${n(w)}:${n(h)}:${n(d)}:${n(lip)}`, () => {
    const x = w / 2, z = d / 2, top = Math.min(0.12, d / 4);
    const side = (sx: number): P[] => [[sx, 0, -z], [sx, h, -z], [sx, h, -z + top], [sx, lip, z], [sx, 0, z]];
    const a = side(-x), b = side(x);
    return convex([a, b, ...[0, 1, 2, 3, 4].map((i) => [a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]])]);
  });
}
/** Round part. Origin: centre of the bottom. No bottom cap, because it is never seen. */
export function roundGeometry(rBottom: number, rTop: number, h: number, segments = 12, flat = false): THREE.BufferGeometry {
  return cached(`round:${n(rBottom)}:${n(rTop)}:${n(h)}:${segments}:${flat}`, () => {
    let side: THREE.BufferGeometry = new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1, true).translate(0, h / 2, 0);
    if (flat) {
      side = side.toNonIndexed();
      side.computeVertexNormals();
    }
    if (rTop <= 0.001) return normalize(side);
    const cap = new THREE.CircleGeometry(rTop, segments).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, h, 0);
    return mergeParts([side, cap]);
  });
}
export const STUD_RADIUS = 0.3;
export const STUD_HEIGHT = 0.18;
export const studGeometry = (): THREE.BufferGeometry => roundGeometry(STUD_RADIUS, STUD_RADIUS, STUD_HEIGHT, 10);
export const sphereGeometry = (r: number, detail: 'smooth' | 'faceted' = 'smooth'): THREE.BufferGeometry =>
  cached(`sphere:${n(r)}:${detail}`, () => normalize(detail === 'smooth' ? new THREE.SphereGeometry(r, 14, 10) : new THREE.IcosahedronGeometry(r, 0)));

/** Faceted leaf plate, 1 unit long, folded along the middle. Origin: the stem end. Lies in xz, pointing to +z. */
export function leafGeometry(): THREE.BufferGeometry {
  return cached('leaf', () => {
    const outline: P[] = [[0, 0, 0], [0.34, 0.1, 0.18], [0.5, 0.06, 0.52], [0.24, 0.02, 0.82], [0, -0.06, 1], [-0.24, 0.02, 0.82], [-0.5, 0.06, 0.52], [-0.34, 0.1, 0.18]];
    const mid: P = [0, 0.02, 0.5];
    const position: number[] = [];
    for (let i = 0; i < outline.length; i++) position.push(...mid, ...outline[(i + 1) % outline.length], ...outline[i]);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    out.computeVertexNormals();
    return out;
  });
}
