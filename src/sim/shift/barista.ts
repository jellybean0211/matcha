/** The hired barista: works the bar, covers empty roles and settles arguments. The boss only pays for it. */
import type { DialogueOutcome, Emit, RecipeStep, ShiftAction } from '../../contract';
import { KETTLE } from '../../data';
import { nextRandom, pick } from '../../rng';
import { clamp } from '../../selectors';
import { activeTray, currentStep } from './drinks';
import { findCustomer, missingItem, type SimCustomer, type SimShift, trayOf } from './model';
import { actPlayer } from './player';

const HAND = {
  /** Standard deviation of every pour at skill 0. It shrinks to nothing at skill 1. */
  spread: 0.46,
  strokesPerSecond: 7,
  pauseSeconds: 1.4, answerSeconds: 2.5, reheatBelow: KETTLE.goodLow + 3,
} as const;

/** A bell curve from three rolls is close enough for a wrist. */
const wobble = (shift: SimShift): number => ((nextRandom(shift) + nextRandom(shift) + nextRandom(shift)) * 2 - 3);

function worth(o: DialogueOutcome, price: number): number {
  return (o.stars ?? 0) * 6 + ((o.money ?? 0) - (o.refundPaid ? price : 0)) * 0.6 + (o.morale ?? 0) * 20 + (o.patienceOthers ?? 0) * 10 + (o.patienceSelf ?? 0) * 3;
}
function answer(shift: SimShift, act: (a: ShiftAction) => void): void {
  const d = shift.dialogue!;
  if ((shift.dialogueAge ?? 0) < HAND.answerSeconds) return;
  const price = shift.setup.prices[findCustomer(shift, d.customerId)?.order ?? 'usucha'];
  const best = [...d.options].sort((x, y) => worth(d.outcomes[y.id], price) - worth(d.outcomes[x.id], price))[0];
  const slip = nextRandom(shift) < (1 - shift.setup.baristaSkill) * 0.4;
  act({ type: 'shift/reply', dialogueId: d.id, optionId: (slip ? pick(d.options, nextRandom(shift)) : best).id });
}
function workStep(shift: SimShift, step: RecipeStep, dt: number, act: (a: ShiftAction) => void): void {
  const hand = shift.hand!, drink = activeTray(shift).drink!, { meter } = drink;
  if (step.kind === 'vessel' || step.kind === 'finish') {
    if (!shift.player.errand) act({ type: 'shift/selectItem', item: step.item });
    return;
  }
  if (!meter) return;
  const key = `${drink.customerId}:${drink.stepIndex}:${findCustomer(shift, drink.customerId)?.remakes ?? 0}`;
  if (hand.step !== key) {
    const middle = (meter.bandLow + meter.bandHigh) / 2;
    Object.assign(hand, { step: key, target: clamp(middle + wobble(shift) * HAND.spread * (1 - shift.setup.baristaSkill), 0.1, 0.98) });
  }
  if (meter.kind === 'whisk') {
    if (meter.value >= hand.target) return;
    hand.stroke += dt * HAND.strokesPerSecond;
    if (hand.stroke < 1) return;
    hand.stroke -= 1;
    hand.dir = hand.dir === 1 ? -1 : 1;
    act({ type: 'shift/whisk', dir: hand.dir, amount: 1 });
    return;
  }
  if (meter.kind === 'water' && !meter.active) {
    if (shift.kettle.heating) return;
    if (shift.kettle.temp < HAND.reheatBelow) {
      if (!shift.player.errand || shift.player.errand.kind === 'floor' || !shift.player.errand.then) act({ type: 'shift/reheat' });
      return;
    }
  }
  if (meter.value >= hand.target) { if (shift.holding) act({ type: 'shift/hold', down: false }); }
  else if (!shift.holding) act({ type: 'shift/hold', down: true });
}
function nextJob(shift: SimShift, act: (a: ShiftAction) => void): void {
  const chore = (kind: string) => shift.chores.find((c) => c.kind === kind);
  const guests = (shift.customers as SimCustomer[]).filter((c) => c.stage === 'waiting' && !c.talk && !trayOf(shift, c.id) && !missingItem(shift, c.order)).sort((a, b) => a.patience - b.patience);
  const job = chore('take-order') ?? (shift.cleanVessels < 2 ? chore('wash-up') : undefined);
  if (job) act({ type: 'shift/chore', choreId: job.id });
  else if (guests.length && shift.cleanVessels > 0) act({ type: 'shift/startTicket', customerId: guests[0].id });
  else if (shift.chores[0]) act({ type: 'shift/chore', choreId: shift.chores[0].id });
}

export function tickBarista(shift: SimShift, dt: number, emit: Emit): void {
  const hand = (shift.hand ??= { step: '', target: 0, stroke: 0, dir: 1, rest: 0 });
  const act = (a: ShiftAction) => { actPlayer(shift, a, emit); };
  if (shift.dialogue) answer(shift, act);
  if (shift.chores.some((c) => c.active)) return;
  const busy = shift.trays.find((t) => t.drink);
  if (busy) {
    hand.rest = HAND.pauseSeconds * (1.2 - shift.setup.baristaSkill) * (shift.trays.length > 1 ? 0.3 : 1);
    const drink = busy.drink!, guest = findCustomer(shift, drink.customerId), job = shift.player.errand;
    if (busy.index !== shift.activeTray) { act({ type: 'shift/selectTray', tray: busy.index }); return; }
    if (!guest || guest.stage === 'leaving' || guest.stage === 'gone') {
      if (shift.holding) act({ type: 'shift/hold', down: false });
      if (activeTray(shift).drink && !(job && job.kind !== 'floor' && job.then?.type === 'shift/bin')) act({ type: 'shift/bin', tray: busy.index });
      return;
    }
    const step = currentStep(shift, drink);
    if (step) workStep(shift, step, dt, act);
    return;
  }
  if ((hand.rest -= dt) > 0 || shift.player.errand) return;
  nextJob(shift, act);
}
