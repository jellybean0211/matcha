/** Difficult customers: when each one speaks up, and what a reply does. */
import type { ActionResult, DialogueOutcome, Emit, SituationId } from '../../contract';
import { content } from '../../content';
import { SHIFT } from '../../data';
import { nextRandom, pick } from '../../rng';
import { clamp, fail, OK } from '../../selectors';
import { binDrink, halfMade } from './drinks';
import { addCause, findCustomer, hasOpenOrder, isServed, recordVisit, sellable, type SimCustomer, type SimShift, stepCount, trayOf, TUNING, visitOf } from './model';
import { acceptDrink, leave, reopenOrder, settleIn, walkOut } from './service';

const othersWaiting = (shift: SimShift, c: SimCustomer) => shift.customers.filter((o) => o.id !== c.id && hasOpenOrder(o));

function due(shift: SimShift, c: SimCustomer): SituationId | null {
  if (c.talk) return c.talk;
  if (c.settled || !c.situation) return null;
  const waiting = c.stage === 'waiting';
  switch (c.situation) {
    case 'cuts-queue':
      if (c.stage !== 'ordering') return null;
      if (othersWaiting(shift, c).length) return c.situation;
      // With nobody to push past, the same rude guest is on the phone instead.
      c.situation = 'on-phone';
      return null;
    case 'shouts-at-staff': return c.stage === 'ordering' ? c.situation : null;
    case 'on-phone': case 'free-drink': case 'allergy': return waiting ? c.situation : null;
    case 'threatens-review': return waiting && c.stageTime >= TUNING.threatenAfter ? c.situation : null;
    case 'changes-order':
      if (!waiting || !(halfMade(trayOf(shift, c.id)) || c.stageTime >= TUNING.changeMindAfter)) return null;
      if (sellable(shift, c).some((d) => d !== c.order)) return c.situation;
      c.settled = true;
      return null;
    case 'demands-refund': return c.stage === 'seated' && (c.stageTime >= TUNING.demandRefundAfter || shift.status === 'closing') ? c.situation : null;
    case 'camps-table': return c.stage === 'seated' && c.stageTime >= SHIFT.seatedSeconds ? c.situation : null;
    default: return null;
  }
}
/** What the player could see for themselves. Added to the evidence in the case. */
function observed(shift: SimShift, c: SimCustomer, id: SituationId): string[] {
  const facts: string[] = [];
  const tray = trayOf(shift, c.id);
  if (id === 'changes-order') facts.push(tray?.drink ? `Their drink: ${tray.drink.stepIndex} of ${tray.drink.steps.length} steps done` : 'Their drink: not started');
  if (id === 'cuts-queue') facts.push(`People here before them: ${othersWaiting(shift, c).length}`);
  if (id === 'camps-table') facts.push(`Free seats: ${shift.tables.filter((t) => t.customerId === null).length} of ${shift.tables.length}`);
  if (id === 'threatens-review' || id === 'demands-refund' || id === 'sent-back') facts.push(`Patience left: ${Math.round((isServed(c) ? visitOf(shift, c).patienceLeft : c.patience / c.patienceMax) * 100)}%`);
  if (isServed(c)) facts.push(`Drink quality: ${Math.round((c.servedQuality ?? 0) * 100)}%`);
  return facts;
}
function open(shift: SimShift, c: SimCustomer, id: SituationId, emit: Emit): void {
  const visit = visitOf(shift, c);
  const { setup } = shift;
  const menu = sellable(shift, c);
  const staff = setup.staff.find((s) => s.role === 'till') ?? setup.staff[0];
  const chosen = content.situation(id, {
    customerName: c.name, customerType: c.type, order: c.order, price: setup.prices[c.order], quality: isServed(c) ? visit.quality : null,
    flaws: isServed(c) ? visit.flaws : [], menu: menu.includes(c.order) ? menu : [c.order, ...menu], staffName: staff?.name ?? null,
  }, nextRandom(shift), c.situation === id ? setup.overrides.caseId : undefined);
  Object.assign(c, { resumeStage: c.stage, stage: 'dialogue', talk: null, settled: true });
  c.expression = id === 'on-phone' || id === 'allergy' || id === 'camps-table' ? 'neutral' : id === 'changes-order' || id === 'free-drink' ? 'worried' : 'angry';
  if (id === 'on-phone') c.revealedSteps = 1;
  shift.dialogue = {
    id: shift.nextId++, customerId: c.id, situation: id, caseId: chosen.id, line: chosen.line, facts: [...chosen.facts, ...observed(shift, c, id)],
    options: chosen.options, outcomes: chosen.outcomes,
  };
  shift.dialogueAge = 0;
  emit({ type: 'dialogueOpened', customerId: c.id, situation: id });
}
export function openNextDialogue(shift: SimShift, emit: Emit): void {
  if (shift.dialogue || shift.status === 'done') return;
  for (const c of [...shift.customers] as SimCustomer[]) {
    const id = due(shift, c);
    if (id) { open(shift, c, id, emit); return; }
  }
}

function applyMoney(shift: SimShift, c: SimCustomer, o: DialogueOutcome): number {
  let total = o.money ?? 0;
  if (total < 0) shift.totals.compensation -= total;
  else shift.totals.tips += total;
  if (o.refundPaid) {
    const back = c.paid + c.tip;
    shift.totals.refunds += back;
    total -= back;
    c.paid = c.tip = 0;
  }
  return total;
}
function applyOutcome(shift: SimShift, c: SimCustomer, id: SituationId, optionId: string, o: DialogueOutcome): number {
  // A guest who sends a drink back has not paid yet, so a refund books the sale and returns it. A failed remake was paid for the first time round.
  const booked = id === 'sent-back' && o.refundPaid && !c.free && c.paid === 0 ? shift.setup.prices[c.order] : 0;
  c.paid += booked;
  shift.totals.sales += booked;
  const money = applyMoney(shift, c, o) + booked;
  const visit = visitOf(shift, c);
  visit.starsDelta += o.stars ?? 0;
  visit.reviewReach *= o.reviewReach ?? 1;
  visit.forcedCause = o.reviewCause ?? visit.forcedCause;
  visit.angry ||= (o.stars ?? 0) <= -1;
  if (o.invitesRepeat) visit.invitesRepeat = id;
  shift.moraleDelta = (shift.moraleDelta ?? 0) + (o.morale ?? 0);
  c.patience = clamp(c.patience + (o.patienceSelf ?? 0) * c.patienceMax, 0, c.patienceMax);
  if (o.patienceOthers) {
    for (const other of othersWaiting(shift, c)) {
      other.patience = clamp(other.patience + o.patienceOthers * other.patienceMax, 0, other.patienceMax);
      if (id === 'cuts-queue' && o.patienceOthers < 0) addCause(shift, other, 'queue-jumping');
    }
  }
  if (id === 'cuts-queue') c.queuedAt = o.effect === 'move-to-back' ? shift.time : -1;
  if (id === 'on-phone') {
    if (optionId === 'interrupt') c.revealedSteps = stepCount(c.order);
    else c.revealEvery = c.revealIn = TUNING.phoneRevealSeconds;
  }
  return money;
}
function changeOrder(shift: SimShift, c: SimCustomer, wanted: DialogueOutcome['changeTo'], emit: Emit): void {
  const options = sellable(shift, c).filter((d) => d !== c.order);
  const next = wanted && options.includes(wanted) ? wanted : options.length ? pick(options, nextRandom(shift)) : null;
  if (!next) return;
  const tray = trayOf(shift, c.id);
  if (tray) binDrink(shift, tray, emit);
  c.order = next;
  c.revealedSteps = stepCount(next);
  visitOf(shift, c).drink = next;
}
/** The guest goes on with the visit after the talk. */
function carryOn(shift: SimShift, c: SimCustomer, id: SituationId, emit: Emit): void {
  const back = c.resumeStage ?? 'waiting';
  c.resumeStage = null;
  if (id === 'sent-back') {
    acceptDrink(shift, c, c.servedQuality ?? 0, false, emit);
    settleIn(shift, c);
  } else {
    c.stage = back;
    c.stageTime = 0;
    if (id === 'camps-table') c.stageLength = TUNING.campSeconds;
    else if (id === 'demands-refund') c.stageLength = SHIFT.seatedSeconds / 3;
  }
}
function walkAway(shift: SimShift, c: SimCustomer, id: SituationId, o: DialogueOutcome, emit: Emit): void {
  const visit = visitOf(shift, c);
  if (o.refundPaid) {
    // Somebody who drank it and then got the money back still counts as served.
    if (!isServed(c) || id === 'sent-back') visit.outcome = 'refunded';
    recordVisit(shift, c);
    leave(shift, c, 'refunded', emit);
  } else if (isServed(c) && id !== 'sent-back') {
    if (visit.angry) visit.outcome = 'left-angry';
    leave(shift, c, visit.angry ? 'angry' : 'happy', emit);
  } else walkOut(shift, c, visit.angry || (o.stars ?? 0) < 0 || id === 'shouts-at-staff' || id === 'sent-back', emit);
}
export function reply(shift: SimShift, dialogueId: number, optionId: string, emit: Emit): ActionResult {
  const d = shift.dialogue;
  if (!d || d.id !== dialogueId) return fail('That conversation is over.');
  const o = d.outcomes[optionId];
  const c = findCustomer(shift, d.customerId);
  if (!o || !d.options.some((x) => x.id === optionId)) return fail('That is not an option.');
  shift.dialogue = null;
  if (!c) return OK;
  const money = applyOutcome(shift, c, d.situation, optionId, o);
  const effect = d.situation === 'sent-back' && o.refundPaid ? 'leave' : o.effect;
  switch (effect) {
    case 'leave': walkAway(shift, c, d.situation, o, emit); break;
    case 'free-table': leave(shift, c, visitOf(shift, c).angry ? 'angry' : 'happy', emit); break;
    case 'remake':
    case 'change-order':
      if (isServed(c)) {
        reopenOrder(shift, c);
        Object.assign(c, { stage: 'waiting', resumeStage: null, stageTime: 0, revealedSteps: stepCount(c.order) });
        if (effect === 'change-order') changeOrder(shift, c, o.changeTo, emit);
        break;
      }
      if (effect === 'change-order') changeOrder(shift, c, o.changeTo, emit);
      carryOn(shift, c, d.situation, emit);
      break;
    case 'serve-free': c.free = true; carryOn(shift, c, d.situation, emit); break;
    default: carryOn(shift, c, d.situation, emit);
  }
  emit({ type: 'dialogueClosed', customerId: c.id, situation: d.situation, optionId, line: o.line, money });
  return OK;
}
/** Nobody waits forever for an answer. This also stops an open question from keeping the cafe open all night. */
export function tickDialogue(shift: SimShift, dt: number, emit: Emit): void {
  const d = shift.dialogue;
  if (!d) return;
  shift.dialogueAge = (shift.dialogueAge ?? 0) + dt;
  if (shift.dialogueAge < TUNING.dialogueTimeout) return;
  shift.dialogue = null;
  const c = findCustomer(shift, d.customerId);
  if (!c) return;
  Object.assign(visitOf(shift, c), { angry: true, forcedCause: 'rude-reply' });
  walkAway(shift, c, d.situation, { line: '' }, emit);
  emit({ type: 'dialogueClosed', customerId: c.id, situation: d.situation, optionId: 'ignored', line: 'Hello? Forget it, I am leaving.', money: 0 });
}
