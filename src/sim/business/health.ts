import type { BusinessState } from '../../contract';
import { ROLE_NAMES } from '../../data';
import { drinkStockIds, menuFor, missingRoles, policiesFor, stockOnHand } from '../../selectors';

/** The light of each cafe on the map, with the worst reason first. */
export function refreshHealth(b: BusinessState): void {
  for (const branch of b.branches) {
    const set = (health: 'green' | 'amber' | 'red', healthReason: string) => Object.assign(branch, { health, healthReason });
    const missing = missingRoles(branch);
    const broken = branch.equipment.find((e) => e.broken);
    const { soldOut } = menuFor(b, branch);
    if (branch.status === 'open' && branch.helpedWeek === b.week && !broken && !missing.length) set('green', 'Help is on the way.');
    else if (branch.status === 'closed') set('red', branch.closedReason ?? 'Closed this week.');
    else if (branch.status === 'pending') set('amber', 'Waiting for its grand opening.');
    else if (branch.lastProfit < 0) set('red', b.week - branch.openedWeek < 3 ? 'New here. Guests are still finding it.' : missing.length ? `Nobody covers: ${missing.map((r) => ROLE_NAMES[r].toLowerCase()).join(', ')}.` : branch.rating < 4.1 ? `Only ${branch.rating.toFixed(1)} stars, so guests stay away.` : 'Too few guests for its rent and wages.');
    else if (broken) set('amber', 'A machine is broken.');
    else if (missing.length) set('amber', `${branch.staff.find((s) => s.absent) ? `${branch.staff.find((s) => s.absent)!.name} is off sick` : 'Somebody new starts next week'}. Nobody covers: ${missing.map((r) => ROLE_NAMES[r].toLowerCase()).join(', ')}.`);
    else if (soldOut.length && soldOut.some((d) => drinkStockIds(d, policiesFor(b, branch.district)).some((id) => stockOnHand(branch, id, b.week) < 100))) set('amber', 'Some drinks are out of stock.');
    else if (branch.rating < 3.7) set('amber', `The rating is only ${branch.rating.toFixed(1)}.`);
    else set('green', 'Doing well.');
  }
}
