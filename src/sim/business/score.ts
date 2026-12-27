/** Stars 1..5 for one week at one branch or for one visit. */
import type { Branch, CustomerExperience, Policies } from '../../contract';
import { clamp, missingRoles } from '../../selectors';
import { isBroken } from './equipment';
import { averageMorale, averageSpeed } from './labor';
import { TUNING } from './tuning';

const W = TUNING.scoreWeights;
const stars = (v: number): number => clamp(v, 1, 5);
export function drinkStars(quality: number): number {
  const d = TUNING.drinkStars;
  return stars(d.stars + (Math.max(quality, d.weakAt) - d.at) * d.perPoint - Math.max(0, d.weakAt - quality) * d.weakPerPoint);
}

export function waitStars(branch: Branch, p: Policies): number {
  return stars(4.4 + (averageSpeed(branch) - 0.65) * 1.5 - missingRoles(branch).length * TUNING.missing.waitStars
    - (p.roster === 'lean' ? TUNING.lean.waitStars : p.roster === 'full' ? -TUNING.full.waitStars : 0) - (isBroken(branch, 'dishwasher') ? 0.5 : 0));
}
export function serviceStars(branch: Branch): number {
  return stars(4.4 + (averageMorale(branch) - 0.7) * 3 - missingRoles(branch).length * TUNING.missing.serviceStars);
}
export function branchScore(branch: Branch, p: Policies, quality: number): number {
  return stars(W.drink * drinkStars(quality) + W.wait * waitStars(branch, p) + W.service * serviceStars(branch) + W.clean * (1 + 4 * branch.cleanliness));
}
/** How one guest of a hand-played shift felt, before rounding to a review. */
export function visitScore(e: CustomerExperience, cleanliness: number): number {
  const base = { served: 0, refunded: 2.4, 'left-angry': 1.4, 'walked-out': 1.4, 'turned-away': 2.6 }[e.outcome];
  if (e.outcome !== 'served' || e.quality === null) return stars(base + e.starsDelta);
  return stars(W.drink * drinkStars(e.quality) + W.wait * stars(2.4 + 3 * e.patienceLeft) + W.service * 4.5 + W.clean * (1 + 4 * cleanliness) + e.starsDelta);
}
