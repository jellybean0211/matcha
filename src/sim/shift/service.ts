/** Handing over drinks, getting paid and leaving. */
import type { Emit, GameEvent, Tray } from '../../contract';
import { CUSTOMER_TYPES, QUALITY, SHIFT } from '../../data';
import { nextRandom } from '../../rng';
import { clamp } from '../../selectors';
import { drinkFlaws, finalQuality } from './drinks';
import { addCause, findCustomer, isServed, recordVisit, type SimCustomer, type SimShift, TUNING, visitOf } from './model';

type LeaveReason = Extract<GameEvent, { type: 'customerLeft' }>['reason'];
const cents = (v: number) => Math.round(v * 100) / 100;

export function leave(shift: SimShift, c: SimCustomer, reason: LeaveReason, emit: Emit): void {
  const table = c.tableId !== null ? shift.tables[c.tableId] : null;
  if (table) { table.customerId = null; table.dirty ||= isServed(c); }
  Object.assign(c, { stage: 'leaving', resumeStage: null, stageTime: 0, stageLength: SHIFT.walkOutSeconds, slot: null, tableId: null, talk: null, settled: true });
  c.expression = reason === 'happy' ? 'happy' : reason === 'refunded' ? 'neutral' : 'angry';
  emit({ type: 'customerLeft', customerId: c.id, reason });
}
/** Leaves without a drink. */
export function walkOut(shift: SimShift, c: SimCustomer, angry: boolean, emit: Emit): void {
  shift.totals.walkedOut++;
  const visit = recordVisit(shift, c);
  visit.outcome = angry ? 'left-angry' : 'walked-out';
  visit.angry ||= angry;
  leave(shift, c, angry ? 'angry' : 'impatient', emit);
}
export function runOutOfPatience(shift: SimShift, c: SimCustomer, emit: Emit): void {
  addCause(shift, c, c.stage === 'queueing' ? 'no-seat' : 'long-wait');
  if (c.stage === 'ordering' && shift.setup.missingRoles.includes('till')) addCause(shift, c, 'short-staffed');
  visitOf(shift, c).angry = true;
  walkOut(shift, c, false, emit);
}

function payFor(shift: SimShift, c: SimCustomer, quality: number, tips: boolean): void {
  if (c.free || c.paid > 0) return;
  const price = shift.setup.prices[c.order];
  c.paid = price;
  c.tip = tips ? cents(price * QUALITY.tipRate * quality * clamp(c.patience / c.patienceMax) * CUSTOMER_TYPES[c.type].tip) : 0;
  shift.totals.sales += c.paid;
  shift.totals.tips += c.tip;
}
/** The guest keeps this drink. `content` is false when they were talked into a drink they had sent back. */
export function acceptDrink(shift: SimShift, c: SimCustomer, quality: number, content: boolean, emit: Emit): void {
  payFor(shift, c, quality, content);
  shift.totals.served++;
  c.servedQuality = quality;
  c.expression = content ? (quality >= 0.75 ? 'happy' : 'neutral') : 'angry';
  if (visitOf(shift, c).patienceLeft < TUNING.longWaitBelow) addCause(shift, c, 'long-wait');
  const visit = recordVisit(shift, c);
  visit.outcome = 'served';
  visit.angry ||= !content;
  if (content) emit({ type: 'drinkServed', customerId: c.id, quality, paid: c.paid, tip: c.tip });
}
/** The guest stays in their seat with the drink. */
export function settleIn(shift: SimShift, c: SimCustomer): void {
  const camping = !c.settled && c.situation === 'camps-table';
  const stay = SHIFT.seatedSeconds * (0.7 + nextRandom(shift) * 0.6) * (c.type === 'commuter' && c.settled ? TUNING.commuterStay : 1);
  Object.assign(c, { stage: 'seated', resumeStage: null, stageTime: 0, stageLength: camping ? 0 : stay });
}
/** Takes the drink back, so the order is open again. Money already paid stays paid. */
export function reopenOrder(shift: SimShift, c: SimCustomer): void {
  if (shift.experiences.some((e) => e.customerId === c.id)) {
    const visit = visitOf(shift, c);
    shift.experiences = shift.experiences.filter((e) => e !== visit);
    c.visit = visit;
    shift.totals.served--;
  }
  Object.assign(visitOf(shift, c), { quality: null, flaws: [], outcome: 'walked-out' });
  visitOf(shift, c).starsDelta += TUNING.remakeStars;
  c.servedQuality = null;
  c.remakes++;
}

/** A finished drink goes to its guest by itself. Somebody in the middle of a talk gets it afterwards. */
export function serveFinished(shift: SimShift, emit: Emit): void {
  for (const tray of shift.trays) {
    const drink = tray.drink, c = drink && findCustomer(shift, drink.customerId);
    if (drink && c && drink.stepIndex >= drink.steps.length && c.stage === 'waiting' && !c.talk) serve(shift, c, tray, emit);
  }
}
function serve(shift: SimShift, c: SimCustomer, tray: Tray, emit: Emit): void {
  const drink = tray.drink!;
  tray.drink = null;
  const quality = finalQuality(shift, drink), flaws = drinkFlaws(drink);
  shift.drinks.push({ drink: drink.drink, quality, flaws, customerId: c.id });
  Object.assign(visitOf(shift, c), { quality, flaws, patienceLeft: clamp(c.patience / c.patienceMax) });
  if (quality < (c.type === 'tea-master' ? QUALITY.teaMasterSendBackBelow : QUALITY.sendBackBelow)) {
    shift.totals.sentBack++;
    c.servedQuality = quality;
    c.talk = 'sent-back';
    c.settled = true;
    emit({ type: 'drinkSentBack', customerId: c.id, quality });
    return;
  }
  acceptDrink(shift, c, quality, true, emit);
  if (!c.settled && (c.situation === 'not-my-order' || c.situation === 'threatens-review')) c.talk = c.situation;
  else if (c.situation !== 'camps-table' && c.situation !== 'demands-refund') c.settled = true;
  settleIn(shift, c);
}
