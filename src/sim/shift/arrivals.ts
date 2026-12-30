import type { ArrivalPlan, Customer, CustomerType, DrinkId, ForcedCustomer, RegularMemory, ShiftSetup, ShiftState, SituationId } from '../../contract';
import { CUSTOMER_TYPES, SHIFT, SITUATION_OPTIONS, UPGRADE_EFFECTS } from '../../data';
import { DECOR } from '../../floor';
import { randomLook, randomName, suit } from '../../looks';
import { nextRandom, pick, pickWeighted } from '../../rng';
import { stepCount, TUNING } from './model';

const SITUATIONS = (Object.keys(SITUATION_OPTIONS) as SituationId[]).filter((id) => id !== 'sent-back');

/** Two guests are waiting when the doors open, so the week starts with something to do. */
/** With so few guests a rush only means a long wait after it. */
const CALM_COUNT = 12;
const SECOND_GUEST_AT = 2.5;
/** Morning and afternoon rushes: guests bunch up instead of coming at an even pace. */
function arrivalTimes(count: number, rand: () => number): number[] {
  const span = SHIFT.seconds * TUNING.lastArrivalAt;
  return Array.from({ length: count }, (_, i) => {
    const u = count === 1 ? 0 : (i + (i ? (rand() - 0.5) * (count > CALM_COUNT ? 0.6 : 0.3) : 0)) / count;
    return 0.2 + Math.max(0, u - (count > CALM_COUNT ? 0.045 : 0.015) * Math.sin(u * Math.PI * 4)) * span;
  }).sort((a, b) => a - b).map((t, i) => (i === 1 ? Math.min(t, SECOND_GUEST_AT) : t));
}
function situationFor(setup: ShiftSetup, type: CustomerType, index: number, used: Set<SituationId>, rand: () => number): SituationId | null {
  if (rand() >= setup.difficultRate) return null;
  const possible = SITUATIONS.filter((id) => {
    if (id === 'shouts-at-staff') return setup.staff.length > 0;
    if (id === 'changes-order') return setup.menu.length > 1 && type !== 'tea-master';
    if (id === 'cuts-queue') return index > 0;
    if (id === 'camps-table') return type !== 'commuter';
    return true;
  });
  const fresh = possible.filter((id) => !used.has(id));
  const chosen = pick(fresh.length ? fresh : possible, rand());
  used.add(chosen);
  return chosen;
}

export function planArrivals(shift: ShiftState): ArrivalPlan[] {
  const { setup } = shift;
  const rand = () => nextRandom(shift);
  const forced = setup.overrides.customers;
  const plans: ForcedCustomer[] = forced ?? Array.from({ length: setup.customerCount }, () => ({}));
  const times = arrivalTimes(plans.length, rand);
  const pool: RegularMemory[] = setup.regulars.filter((r) => r.lastQuality >= TUNING.regularReturnQuality && setup.menu.includes(r.favourite));
  const used = new Set<SituationId>();
  const patienceBase = SHIFT.patienceSeconds * (setup.upgrades.includes('terrace') ? UPGRADE_EFFECTS.terracePatience : 1)
    * (1 + (DECOR.patienceBonus * setup.ambience) / DECOR.maxAmbience);

  const arrivals = plans.map((plan, i): ArrivalPlan => {
    let type = plan.type ?? (forced ? 'regular' : pickWeighted(setup.typeWeights, rand()) ?? 'regular');
    if (type === 'tea-master' && !plan.type && !setup.menu.includes('usucha')) type = 'regular';
    const memory = !forced && type === 'regular' && pool.length > 0 && rand() < TUNING.regularReturnChance
      ? pool.splice(Math.floor(rand() * pool.length), 1)[0] : null;
    const rolled = pickWeighted<DrinkId>(Object.fromEntries(setup.menu.map((d) => [d, setup.orderWeights[d] ?? 1])), rand());
    const order = plan.drink ?? (type === 'tea-master' ? 'usucha' : memory?.favourite ?? rolled ?? 'matcha-latte');
    const planned = situationFor(setup, type, i, used, rand);
    const patienceMax = patienceBase * CUSTOMER_TYPES[type].patience;
    const name = memory?.name ?? randomName(rand);
    const customer: Customer = {
      id: shift.nextId++, name, type, look: memory?.look ?? suit(randomLook(rand, setup.season), name), regularId: memory?.id ?? null,
      stage: 'arriving', resumeStage: null, stageTime: 0, stageLength: SHIFT.walkInSeconds, slot: null, tableId: null,
      order, revealedSteps: stepCount(order), patience: patienceMax, patienceMax, expression: 'neutral',
      situation: plan.situation !== undefined ? plan.situation : planned, servedQuality: null, remakes: 0, paid: 0, tip: 0,
    };
    return { at: plan.at ?? times[i], customer };
  });
  return arrivals.sort((a, b) => a.at - b.at);
}
