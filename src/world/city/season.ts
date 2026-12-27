import * as THREE from 'three';
import { cypress, leafColors, leafTree, PALETTE, shade } from '../../bricks';
import type { Season } from '../../contract';
import { makeRandom, pick } from '../../rng';
import { CityBatch, type Mark } from './cityBatch';

const SNOW = 0xf0f5f8;
/** Everything that changes with the season: crowns, snow on every ledge, fallen leaves and petals. Rebuilt when the season or snow changes. */
export function buildSeason(marks: readonly Mark[], season: Season, snowy: boolean, kerbs = true): THREE.Group {
  const b = new CityBatch(), white = season === 'winter' || snowy, blossom = season === 'spring';
  const fallen: readonly number[] | null = season === 'autumn' ? PALETTE.leafAutumn : blossom ? PALETTE.blossom : null;
  for (const mark of marks) {
    const rand = makeRandom(mark.seed * 31 + 7);
    b.transform(mark.matrix, () => {
      switch (mark.kind) {
        case 'tree':
          // Tree style repeats every 5 marks so that trunks share sizes; leaves always do.
          leafTree(b, { h: mark.w, r: mark.d, season, blossom, seed: 1 + (mark.seed % 5), density: season === 'autumn' ? 0.8 : 1.05, colors: snowy && season !== 'winter' ? [...leafColors(season, blossom), SNOW] : undefined });
          return;
        case 'cypress': cypress(b, { h: mark.w, r: mark.d, snow: white }); return;
        case 'snow': if (white) drift(b, mark, rand); return;
        case 'litter':
          if (fallen) for (let i = 0; i < Math.min(220, mark.w * mark.d * (season === 'autumn' ? 0.42 : 0.3)); i++) {
            b.leaf((rand() - 0.5) * mark.w, 0.03 + rand() * 0.16, (rand() - 0.5) * mark.d, season === 'autumn' ? 0.7 : 0.42, { color: pick(fallen, rand()), rot: [(rand() - 0.5) * 0.5, rand() * 6.3, (rand() - 0.5) * 0.5] });
          }
      }
    });
  }
  if (white && kerbs) for (let i = 0; i < 90; i++) {
    const rand = makeRandom(i * 77 + 5), near = i % 2 === 0;
    b.round((rand() - 0.5) * 170, 0, near ? 7 + rand() * 0.7 : 24.3 + rand() * 0.8, 0.8 + Math.floor(rand() * 3) * 0.35, 0.34, { color: shade(SNOW, -rand() * 0.02), rTop: 0.5, segments: 8 });
  }
  return b.build();
}
/** Snow is laid as low rounded plates with studs, a little uneven at the edges. */
function drift(b: CityBatch, { w, d }: Mark, rand: () => number): void {
  const big = w * d > 60;
  if (!big) {
    b.block(0, 0, 0, w, 0.24, d, { color: SNOW, bevel: 0.1 });
    if (w > 2.5 && d > 0.9) b.studs(0, 0.24, 0, Math.floor(w) - 1, Math.max(1, Math.floor(d) - 1), { color: SNOW, density: 0.25, rand });
    return;
  }
  const nx = Math.max(1, Math.floor(w / 4)), nz = Math.max(1, Math.floor(d / 4));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    if (rand() < 0.14) continue;
    const x = (i - (nx - 1) / 2) * (w / nx), z = (k - (nz - 1) / 2) * (d / nz);
    b.block(x, 0, z, 4, rand() < 0.4 ? 0.36 : 0.22, 4, { color: shade(SNOW, -rand() * 0.03), bevel: 0.1 });
    if (rand() < 0.3) b.studs(x, 0.22, z, 2, 2, { color: SNOW });
  }
}
