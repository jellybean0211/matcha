import * as THREE from 'three';
import { leafTree, PALETTE, palm } from '../../bricks';
import type { Season } from '../../contract';
import { makeRandom, pick } from '../../rng';
import { CityBatch, type Mark } from './cityBatch';

/** Everything that changes with the season: crowns, fallen leaves and petals. Rebuilt when the season changes. */
export function buildSeason(marks: readonly Mark[], season: Season): THREE.Group {
  const b = new CityBatch(), blossom = season === 'bloom', rainy = season === 'rainy' || season === 'monsoon';
  const fallen: readonly number[] | null = rainy ? PALETTE.leafFallen : blossom ? PALETTE.blossom : null;
  for (const mark of marks) {
    const rand = makeRandom(mark.seed * 31 + 7);
    b.transform(mark.matrix, () => {
      switch (mark.kind) {
        case 'tree':
          // Tree style repeats every 5 marks so that trunks share sizes; leaves always do.
          leafTree(b, { h: mark.w, r: mark.d, season, blossom, seed: 1 + (mark.seed % 5), density: 1.05 });
          return;
        case 'palm': palm(b, { h: mark.w, r: mark.d, seed: 1 + (mark.seed % 4) }); return;
        case 'litter':
          if (fallen) for (let i = 0; i < Math.min(220, mark.w * mark.d * (rainy ? 0.15 : 0.3)); i++) {
            b.leaf((rand() - 0.5) * mark.w, 0.03 + rand() * 0.16, (rand() - 0.5) * mark.d, rainy ? 0.6 : 0.42, { color: pick(fallen, rand()), rot: [(rand() - 0.5) * 0.5, rand() * 6.3, (rand() - 0.5) * 0.5] });
          }
      }
    });
  }
  return b.build();
}
