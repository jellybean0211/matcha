import type { BusinessState, CustomerType, Emit, GameState, ShiftSetup } from '../../contract';
import { CUSTOMER_TYPES, REVIEWS, SHIFT, UPGRADE_EFFECTS } from '../../data';
import { clamp, hasSystem, homeBranch, policiesFor, seasonOf } from '../../selectors';
import { resolveDefault } from './decisions';
import { pickHome } from './empire';
import { expectedGuests } from './demand';
import { roll } from './dice';
import { createSetup } from './factory';
import { refreshHealth } from './health';
import { runAutoOrders, shareStock } from './supply';
import { TUNING } from './tuning';
import { leafBonus } from './week';

function guestMix(b: BusinessState, grandOpening: boolean): Record<CustomerType, number> {
  const w = Object.fromEntries(Object.entries(CUSTOMER_TYPES).map(([k, t]) => [k, t.weight])) as Record<CustomerType, number>;
  const season = seasonOf(b.week);
  if (season === 'summer') { w.tourist *= 2; w.commuter *= 0.8; }
  if (season === 'winter') w.tourist *= 0.6;
  if (season === 'autumn') w.regular *= 1.25;
  if (b.events.some((e) => e.kind === 'transport-strike')) w.commuter *= 0.35;
  if (b.events.some((e) => e.kind === 'street-festival')) w.tourist *= 1.8;
  if (grandOpening) w.regular *= 0.4;
  return w;
}

/** The first month is for finding your feet. */
export const CALM_WEEKS = 5;
export function prepareShift(state: GameState, emit: Emit): ShiftSetup {
  const b = state.business;
  for (const item of b.inbox) resolveDefault(b, item, emit);
  b.inbox = [];
  pickHome(b);
  const branch = homeBranch(b);
  if (branch.status === 'pending') branch.openedWeek = b.week;
  runAutoOrders(b, emit);
  shareStock(b);
  refreshHealth(b);
  const setup = createSetup(state);
  // The same rounding as the forecast on screen, so it comes true.
  const guests = expectedGuests(b, branch);
  const whole = Math.round(guests) + (b.upgrades.includes('neon') ? UPGRADE_EFFECTS.neonCustomers : 0);
  const repeats = Object.values(b.repeatSituations).reduce((s, n) => s + n, 0);
  const { roster } = policiesFor(b, branch.district);
  return {
    ...setup,
    customerCount: branch.status === 'closed' ? 0 : clamp(whole, SHIFT.minCustomers, SHIFT.maxCustomers),
    typeWeights: guestMix(b, setup.grandOpening),
    qualityBonus: leafBonus(b, branch, policiesFor(b, branch.district)),
    difficultRate: hasSystem(b, 'difficult-customers') ? (b.week < CALM_WEEKS ? 0.4 : 1) * Math.min(TUNING.maxDifficultRate, REVIEWS.difficultRate + repeats * TUNING.repeatDifficult) : 0,
    staff: setup.staff.map((s) => ({ ...s, speed: clamp(s.speed * (roster === 'lean' ? 0.7 : roster === 'full' ? 1.2 : 1), 0.1, 1) })),
  };
}
