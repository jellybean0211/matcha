/** What each inbox answer does. The generator in events.ts writes the items; both use the same choice ids. */
import type { ActionResult, Branch, BusinessState, Emit, EquipmentKind, EventKind, InboxItem, StockId } from '../../contract';
import { STAFF_LEVELS } from '../../data';
import { clamp, fail, findBranch, matchaStockId, OK, policiesFor, stockOnHand, weeklyUse } from '../../selectors';
import { charge } from './books';
import { roll } from './dice';
import { patchEquipment, repairEquipment } from './equipment';
import { newId } from './factory';
import { lift, liftAll } from './labor';
import { refreshRating } from './reviews';
import { placeOrder, supplierFor } from './supply';

/** What a district manager answers on their own. Other kinds always reach the owner or the default. */
export const MANAGER_CHOICE: Partial<Record<EventKind, string>> = {
  'raise-request': 'bonus', 'staff-conflict': 'mediate', 'no-show': 'agency', 'review-dispute': 'compensate', 'fridge-failure': 'repair', 'equipment-failure': 'repair', 'bad-batch': 'send-back',
};
/** The team settles these without asking: nobody would choose otherwise. null = the item's own default. */
export const STAFF_CHOICE: Partial<Record<EventKind, string | null>> = {
  'no-show': 'agency', 'fridge-failure': 'repair', 'equipment-failure': 'repair', 'bad-batch': null, 'late-shipment': 'emergency',
};
/** Payments per week, not at once. They never need cash today. */
const WEEKLY_COST: Partial<Record<EventKind, string>> = { 'raise-request': 'agree', poaching: 'match', 'star-employee': 'promote' };

const newestLeaf = (b: BusinessState, branch: Branch) => {
  const item = matchaStockId(policiesFor(b, branch.district));
  return { item, lot: [...branch.stock[item]].sort((x, y) => y.arrivedWeek - x.arrivedWeek)[0] };
};
function boostEvent(b: BusinessState, item: InboxItem, demand: number): void {
  const e = b.events.find((x) => x.kind === item.kind && x.branchId === item.branchId && x.district === item.district);
  if (e) e.demand = demand;
  else b.events.push({ id: newId(b, 'e'), kind: item.kind, title: item.title, detail: item.body, startWeek: b.week, endWeek: b.week, branchId: item.branchId, district: item.district, demand });
}
/** The machine is not named in an InboxItem: it is whatever is broken at that branch. */
const brokenKind = (branch: Branch, fridge: boolean): EquipmentKind | undefined => branch.equipment.find((e) => e.broken && (e.kind === 'fridge') === fridge)?.kind;

export function applyDecision(b: BusinessState, item: InboxItem, choiceId: string, emit: Emit): ActionResult {
  const choice = item.choices.find((c) => c.id === choiceId);
  if (!choice) return fail('There is no such answer.');
  const branch = item.branchId ? findBranch(b, item.branchId) : undefined;
  if (item.branchId && !branch) return OK;
  const person = branch?.staff.find((s) => s.id === item.staffId);
  const pay = () => charge(b, 'events', choice.cost, item.branchId);
  switch (item.kind) {
    case 'raise-request':
      if (!person || !branch) break;
      if (choiceId === 'agree') { person.wage += choice.cost; lift(person, 0.22); }
      else if (choiceId === 'bonus') { charge(b, 'wages', choice.cost, branch.id); lift(person, 0.1); }
      else lift(person, -0.2);
      break;
    case 'poaching':
      if (!person || !branch) break;
      if (choiceId === 'match') { person.wage += choice.cost; lift(person, 0.2); }
      else if (choiceId === 'talk' && roll(b) < 0.3 + person.morale * 0.4) lift(person, 0.08);
      else {
        branch.staff = branch.staff.filter((s) => s.id !== person.id);
        liftAll(branch, -0.04);
        emit({ type: 'staffQuit', staffId: person.id, name: person.name, branchId: branch.id, why: 'A rival paid more.' });
      }
      break;
    case 'staff-conflict':
      if (!branch) break;
      if (choiceId === 'mediate') { pay(); liftAll(branch, 0.05); } else liftAll(branch, -0.13);
      break;
    case 'star-employee':
      if (!person || !branch) break;
      if (choiceId === 'promote') {
        person.wage += choice.cost;
        person.level = Math.min(STAFF_LEVELS.length, (person.level ?? 1) + 1);
        person.skill = clamp(person.skill + 0.12);
        person.speed = clamp(person.speed + 0.1);
        lift(person, 0.2);
        liftAll(branch, 0.04);
      } else lift(person, -0.1);
      break;
    case 'no-show':
      if (choiceId === 'agency') { charge(b, 'wages', choice.cost, item.branchId); if (person) person.absent = false; }
      break;
    case 'bad-batch': {
      if (!branch) break;
      const { item: leaf, lot } = newestLeaf(b, branch);
      if (!lot) break;
      if (choiceId === 'accept') {
        b.cash += lot.qty * lot.unitCost * 0.3;
        lot.unitCost *= 0.7;
        lot.qualityDelta -= 0.14;
      } else {
        branch.stock[leaf] = branch.stock[leaf].filter((l) => l !== lot);
        b.orders.push({ id: newId(b, 'o'), branchId: branch.id, item: leaf, qty: lot.qty, unitCost: lot.unitCost, supplier: lot.supplier, placedWeek: b.week, arrivesWeek: b.week + 1, emergency: false, late: true, qualityDelta: lot.qualityDelta });
      }
      break;
    }
    case 'fridge-failure': case 'equipment-failure': {
      const kind = branch && brokenKind(branch, item.kind === 'fridge-failure');
      if (!branch || !kind) break;
      if (choiceId === 'repair') return repairEquipment(b, branch, kind, emit);
      if (choiceId === 'patch') patchEquipment(b, branch, kind, choice.cost);
      break;
    }
    case 'late-shipment': {
      const stock = item.id.split(':')[1] as StockId | undefined;
      if (choiceId === 'emergency' && branch && stock) placeOrder(b, branch, stock, Math.ceil(weeklyUse(b, branch, stock) / 50) * 50, supplierFor(b, branch, stock), true, emit);
      break;
    }
    case 'street-festival': if (choiceId === 'join') { pay(); boostEvent(b, item, 1.25); } break;
    case 'office-opening': if (choiceId === 'flyers') { pay(); boostEvent(b, item, 1.12); } break;
    case 'food-critic': if (choiceId === 'prepare') { pay(); boostEvent(b, item, 1.02); } break;
    case 'viral-review': if (choiceId === 'respond') { pay(); boostEvent(b, item, 0.97); } else if (choiceId === 'celebrate') { pay(); boostEvent(b, item, 1.25); } break;
    case 'rival-opens': if (choiceId === 'loyalty') { pay(); boostEvent(b, item, 1.06); } break;
    case 'rival-price-cut': if (choiceId === 'vouchers') { pay(); boostEvent(b, item, 0.98); } break;
    case 'review-dispute':
      if (choiceId === 'compensate') { charge(b, 'refunds', choice.cost, item.branchId); b.trust = clamp(b.trust + 0.01); }
      else {
        if (branch) branch.rating = clamp(branch.rating - 0.06, 1, 5);
        b.trust = clamp(b.trust - 0.015);
        refreshRating(b);
      }
      break;
    default: pay();
  }
  return OK;
}
export function resolveInbox(b: BusinessState, itemId: string, choiceId: string, emit: Emit): ActionResult {
  const item = b.inbox.find((i) => i.id === itemId);
  const choice = item?.choices.find((c) => c.id === choiceId);
  if (!item || !choice) return fail('This decision is gone.');
  if (choice.cost > Math.max(0, b.cash) && WEEKLY_COST[item.kind] !== choiceId) return fail('Not enough cash.');
  const done = applyDecision(b, item, choiceId, emit);
  if (done.ok) b.inbox = b.inbox.filter((i) => i.id !== itemId);
  return done;
}
/** Nobody sends back their last tin without being told to: that empties the menu for a week. */
function wouldRunDry(b: BusinessState, item: InboxItem): boolean {
  const branch = item.kind === 'bad-batch' && item.branchId ? findBranch(b, item.branchId) : undefined;
  if (!branch) return false;
  const { item: leaf, lot } = newestLeaf(b, branch);
  return !!lot && stockOnHand(branch, leaf, b.week) - lot.qty < weeklyUse(b, branch, leaf);
}
/** Used for unanswered items: the default, or doing nothing when there is no money for it. */
export function resolveDefault(b: BusinessState, item: InboxItem, emit: Emit, choiceId = item.defaultChoiceId): void {
  const wanted = item.choices.find((c) => c.id === (choiceId === 'send-back' && wouldRunDry(b, item) ? 'accept' : choiceId));
  const affordable = wanted && (wanted.cost <= b.cash || WEEKLY_COST[item.kind] === wanted.id);
  const free = item.choices.filter((c) => c.cost === 0).at(-1);
  const chosen = affordable ? wanted : free;
  if (chosen) applyDecision(b, item, chosen.id, emit);
}
