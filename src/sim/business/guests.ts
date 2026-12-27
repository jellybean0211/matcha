import type { BusinessState, ShiftResult } from '../../contract';
import { clamp } from '../../selectors';
import { roll } from './dice';
import { newId } from './factory';

const MAX_REGULARS = 8;
/** Good drinks make regulars, bad ones and walk-outs lose them. */
export function rememberGuests(b: BusinessState, result: ShiftResult): void {
  for (const e of result.experiences) {
    const known = b.regulars.find((r) => r.id === e.regularId);
    const happy = e.outcome === 'served' && (e.quality ?? 0) >= 0.75 && !e.angry;
    if (known) {
      if (!happy && roll(b) < 0.5) b.regulars = b.regulars.filter((r) => r !== known);
      else Object.assign(known, { visits: known.visits + 1, lastQuality: e.quality ?? clamp(known.lastQuality - 0.3) });
    } else if (happy && e.type === 'regular' && b.regulars.length < MAX_REGULARS && roll(b) < 0.4) {
      b.regulars.push({ id: newId(b, 'r'), name: e.name, look: e.look, favourite: e.drink, lastQuality: e.quality!, visits: 1 });
    }
  }
  for (const [id, n] of Object.entries(b.repeatSituations) as [keyof typeof b.repeatSituations, number][]) {
    if (n <= 1) delete b.repeatSituations[id];
    else b.repeatSituations[id] = n - 1;
  }
  for (const { invitesRepeat: id } of result.experiences) if (id) b.repeatSituations[id] = Math.min(6, (b.repeatSituations[id] ?? 0) + 2);
}
