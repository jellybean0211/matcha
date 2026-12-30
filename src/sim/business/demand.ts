import type { Branch, BusinessState } from '../../contract';
import { RECIPES, SEASONS, SHIFT, WEATHER } from '../../data';
import { calendar, clamp, demandFromRating, orderWeight, rampFactor, roomFactor } from '../../selectors';
import type { DemandFactors } from './books';
import { TUNING } from './tuning';

/** The monsoon has the year-end holiday rush in weeks 2 to 5 and a quiet January in weeks 6 to 9. */
export function calendarDemand(week: number): number {
  const { season, weekOfSeason } = calendar(week);
  const holiday = season !== 'monsoon' ? 1 : weekOfSeason >= 2 && weekOfSeason <= 5 ? 1.08 : weekOfSeason >= 6 && weekOfSeason <= 9 ? 0.94 : 1;
  return SEASONS[season].demand * holiday;
}
export function averageTicket(b: BusinessState): number {
  const { season } = calendar(b.week);
  const total = b.recipes.reduce((s, d) => s + orderWeight(d, season), 0) || 1;
  return b.recipes.reduce((s, d) => s + orderWeight(d, season) * RECIPES[d].price, 0) / total;
}
export function eventDemand(b: BusinessState, branch: Branch): number {
  return b.events.filter((e) => e.startWeek <= b.week && e.endWeek >= b.week && (e.branchId === null || e.branchId === branch.id) && (e.district === null || e.district === branch.district))
    .reduce((m, e) => m * e.demand, 1);
}
/** Everything that decides how many people want a drink this week. `stock` and `staff` are filled in when the week closes. */
export function demandFactors(b: BusinessState, branch: Branch): DemandFactors {
  return {
    rating: Math.max(0.3, demandFromRating(branch.rating)) * (1 + (b.trust - TUNING.trustNormal) * TUNING.trustDemand),
    season: calendarDemand(b.week), weather: WEATHER[b.weather].demand, ramp: rampFactor(branch, b.week),
    events: clamp(eventDemand(b, branch), 0.5, 1.6), rival: branch.rivalNearby ? TUNING.rivalDemand : 1,
    room: roomFactor(b, branch),
    menu: Math.max(1, averageTicket(b) / TUNING.baseTicket) ** -TUNING.ticketElasticity, stock: 1, staff: 1,
  };
}
export const totalDemand = (f: DemandFactors): number => Object.values(f).reduce((m, v) => m * v, 1);
/** How much fuller than an ordinary week this one gets: festivals, weather, holidays. Never below 1. */
export function crowdFactor(b: BusinessState, branch: Branch): number {
  const f = demandFactors(b, branch), ordinary = SEASONS[calendar(b.week).season].demand * demandFromRating(branch.rating) * f.ramp * f.room;
  return Math.max(1, totalDemand(f) / (ordinary || 1));
}
/** Before rounding and before the neon sign. */
export const expectedGuests = (b: BusinessState, branch: Branch): number => SHIFT.baseCustomers * totalDemand(demandFactors(b, branch));
