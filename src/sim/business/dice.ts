import type { BusinessState } from '../../contract';
import { nextRandom } from '../../rng';

export const roll = (b: BusinessState): number => nextRandom(b);
export const spread = (b: BusinessState, size: number): number => (nextRandom(b) * 2 - 1) * size;
/** Random events. Tests replace the chance. */
export const eventHappens = (b: BusinessState, chance: number): boolean => nextRandom(b) < (b.overrides.eventChance ?? chance);
/** Accidents that depend on state, such as a breakdown: tests can only switch them off. */
export const accident = (b: BusinessState, chance: number): boolean => nextRandom(b) < (b.overrides.eventChance === 0 ? 0 : chance);
