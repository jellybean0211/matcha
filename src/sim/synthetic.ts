/** A finished shift without playing it. Used by the balance script and by tests that only care about the business side. */
import type { CustomerExperience, DrinkId, ShiftResult, ShiftSetup } from '../contract';
import { DRINK_STOCK, QUALITY } from '../data';
import { randomLook, randomName } from '../looks';
import { makeRandom, pickWeighted } from '../rng';
import { clamp } from '../selectors';
import { buildResult, createShiftState } from './shift/factory';

export interface SyntheticPlay { quality: number; /** Share of customers served. */ serveRate?: number; /** Patience left at serving. */ patience?: number }
export function synthesizeShift(setup: ShiftSetup, play: SyntheticPlay): ShiftResult {
  const rand = makeRandom(setup.seed);
  const shift = createShiftState(setup);
  const { serveRate = 1, patience = 0.6 } = play;
  for (let i = 0; i < setup.customerCount; i++) {
    const available = Object.fromEntries(Object.entries(setup.orderWeights).filter(([d]) =>
      setup.menu.includes(d as DrinkId) && stockIds(d as DrinkId, setup).every((id) => shift.stock[id] >= 1)));
    const drink = pickWeighted<DrinkId>(available, rand());
    const servedIt = drink !== null && i < Math.round(setup.customerCount * serveRate);
    const quality = servedIt ? clamp(play.quality + (rand() - 0.5) * 0.06) : null;
    const experience: CustomerExperience = {
      customerId: i + 1, name: randomName(rand), type: 'commuter', regularId: null, look: randomLook(rand, setup.season),
      drink: drink ?? 'matcha-latte', outcome: servedIt ? 'served' : 'walked-out', quality, flaws: quality !== null && quality < 0.7 ? ['thin-foam'] : [],
      patienceLeft: servedIt ? patience : 0, angry: !servedIt, causes: servedIt ? [] : [drink ? 'long-wait' : 'out-of-stock'],
      starsDelta: 0, reviewReach: 1, forcedCause: null, invitesRepeat: null,
    };
    shift.experiences.push(experience);
    if (!servedIt || quality === null || !drink) {
      shift.totals.walkedOut++;
      continue;
    }
    for (const id of stockIds(drink, setup)) shift.stock[id] -= 1;
    shift.totals.served++;
    shift.totals.sales += setup.prices[drink];
    shift.totals.tips += setup.prices[drink] * QUALITY.tipRate * quality * patience;
    shift.drinks.push({ drink, quality, flaws: experience.flaws, customerId: i + 1 });
  }
  return buildResult(shift);
}
const stockIds = (drink: DrinkId, setup: ShiftSetup) => DRINK_STOCK[drink].map((id) => (id === 'matcha' ? setup.matchaStock : id));
