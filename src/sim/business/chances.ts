/** Small offers while the cafe is open: something for the boss to decide between two purchases. Both answers pay, in different ways. */
import type { ActionResult, BusinessState, ChanceKind, Emit } from '../../contract';
import { CHANCES } from '../../data';
import { clamp, fail, homeBranch, OK } from '../../selectors';
import { charge } from './books';
import { liftAll } from './labor';
import { refreshRating } from './reviews';
import { fillJar } from './till';

export interface ChanceEffect { cash?: number; jar?: number; stars?: number; morale?: number }
const EFFECTS: Record<ChanceKind, [ChanceEffect, ChanceEffect]> = {
  tour: [{ cash: -200, jar: 9 }, { cash: 370, stars: -0.02 }],
  film: [{ cash: -140, stars: 0.06 }, { cash: 270, stars: -0.02 }],
  meeting: [{ cash: 650, morale: -0.06 }, { cash: 270, morale: 0.04 }],
  music: [{ cash: -170, jar: 8 }, { stars: 0.03 }],
  birthday: [{ cash: -150, stars: 0.05 }, { jar: 5 }],
  break: [{ cash: -260, morale: 0.15 }, { cash: 240, morale: -0.05 }],
  wedding: [{ cash: 580, morale: -0.05 }, { stars: 0.05 }],
  school: [{ cash: -120, jar: 8 }, { cash: 320, morale: -0.03 }],
  painter: [{ cash: -190, stars: 0.06 }, { jar: 4 }],
  market: [{ cash: 440, morale: -0.04 }, { cash: 150, stars: 0.03 }],
  runner: [{ cash: -100, jar: 7 }, { cash: 290, stars: -0.02 }],
  chef: [{ cash: -220, stars: 0.07 }, { cash: 340, stars: -0.03 }],
  gran: [{ jar: 9 }, { cash: 150 }],
  dog: [{ cash: -70, jar: 6 }, { morale: 0.08 }],
};
const KINDS = Object.keys(EFFECTS) as ChanceKind[];
/** A bigger company gets bigger offers. */
export function chanceEffects(b: BusinessState, kind: ChanceKind): [ChanceEffect, ChanceEffect] {
  const size = Math.max(1, (b.history.at(-1)?.profit ?? 0) / CHANCES.bigWeek);
  return EFFECTS[kind].map((e) => ({ ...e, ...(e.cash ? { cash: Math.round((e.cash * size) / 10) * 10 } : {}) })) as [ChanceEffect, ChanceEffect];
}
export function offerChance(b: BusinessState, time: number): void {
  const till = b.till!;
  if (b.chance && time > b.chance.until) b.chance = null;
  if (b.overrides.eventChance === 0 && !b.overrides.chances) return;
  const at = CHANCES.at[till.chances];
  if (b.chance || at === undefined || time < at) return;
  b.chance = { kind: KINDS[(b.week * CHANCES.at.length + till.chances) % KINDS.length], until: at + CHANCES.stay };
  till.chances++;
}
export function takeChance(b: BusinessState, choice: number, emit: Emit): ActionResult {
  const { chance } = b, home = homeBranch(b);
  if (!chance) return fail('They already left.');
  const e = chanceEffects(b, chance.kind)[choice];
  if (!e) return fail('Pick one of the two.');
  if (e.cash && e.cash < 0 && b.cash < -e.cash) return fail('Not enough cash.');
  b.chance = null;
  if (e.cash) charge(b, 'events', -e.cash, home.id);
  if (e.morale) liftAll(home, e.morale);
  // The price grows with the company, so the promise counts for every cafe.
  if (e.stars) {
    for (const x of b.branches) x.rating = clamp(x.rating + e.stars, 1, 5);
    refreshRating(b);
  }
  emit({ type: 'chanceTaken', kind: chance.kind, choice });
  if (e.jar) fillJar(b, e.jar, emit);
  return OK;
}
