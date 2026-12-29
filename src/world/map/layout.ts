/**
 * Plan of the city model. Units are studs, +z faces the viewer.
 *
 *   row 0   8 Mont Kiara 10 KLCC     9 KL Sentral
 *   row 1   4 PJ         5 Chow Kit  7 Bukit Bintang
 *   row 2   3 Petaling St  park      6 Port Klang
 *           ───────────── canal ──────┐
 *   row 3   1 TTDI       2 ParkCity     │ harbour basin
 */
import * as THREE from 'three';
import { EMPIRE } from '../../data';

export const LOT = 5.4;
export const COLS = [-31.6, 0, 31.6] as const;
export const ROWS = [-36.9, -12.3, 12.3, 39.9] as const;
/** Centre lines of the avenues. */
export const AVENUE = { x: [-47.5, -15.8, 15.8, 47.4], z: [-50.3, -25.5, -0.9, 51.4], width: 3.5 } as const;
/** Rail height of the elevated LRT line. */
export const LRT_TOP = 3;
export const CANAL = { near: 27.8, far: 22.6 } as const;
export const QUAY = { x: 18.4, east: 50, south: 54.4 } as const;
export const PARK = new THREE.Vector3(COLS[1], 0, ROWS[2]);
export const LOT_TOP = 0.3;
const CELLS: Record<number, [col: number, row: number]> = {
  1: [0, 3], 2: [1, 3], 3: [0, 2], 4: [0, 1], 5: [1, 1], 6: [2, 2], 7: [2, 1], 8: [0, 0], 9: [2, 0], 10: [1, 0],
};
export function districtCenter(district: number): THREE.Vector3 {
  const [col, row] = CELLS[district];
  return new THREE.Vector3(COLS[col], 0, ROWS[row]);
}
/** Sites 0-4 are the back row, 5-9 the front row, both left to right. */
export function sitePosition(district: number, site: number): THREE.Vector3 {
  return districtCenter(district).add(new THREE.Vector3(((site % 5) - 2) * LOT, 0, site < 5 ? -4 : 4));
}
export interface SiteRef { district: number; site: number; position: THREE.Vector3 }
export const SITES: SiteRef[] = Array.from({ length: EMPIRE.goal }, (_, i) => {
  const district = Math.floor(i / EMPIRE.sitesPerDistrict) + 1, site = i % EMPIRE.sitesPerDistrict;
  return { district, site, position: sitePosition(district, site) };
});
export const siteIndex = (district: number, site: number): number => (district - 1) * EMPIRE.sitesPerDistrict + site;
