import type { DrinkId, Emit, Expression, Table } from '../../contract';
import { SHIFT } from '../../data';
import { nextRandom, pick, pickWeighted } from '../../rng';
import { addCause, hasOpenOrder, missingItem, recordVisit, seats, sellable, type SimCustomer, type SimShift, stepCount, trayOf, TUNING, visitOf } from './model';
import { leave, runOutOfPatience, walkOut } from './service';

const queue = (shift: SimShift): SimCustomer[] => shift.customers.filter((c) => c.stage === 'queueing').sort((a, b) => a.slot! - b.slot!);

/** Guests spread out: an empty table first, then any chair. */
function freeSeat(shift: SimShift, dirtyToo: boolean): Table | null {
  const all = seats(shift);
  const usable = (dirty: boolean) => shift.tables.filter((t) => t.customerId === null && t.dirty === dirty && all[t.id]?.stand);
  const clean = usable(false), open = clean.length || !dirtyToo ? clean : usable(true);
  if (!open.length) return null;
  const company = (t: Table) => shift.tables.filter((o) => o.customerId !== null && all[o.id]?.itemId === all[t.id].itemId).length;
  const least = Math.min(...open.map(company));
  return pick(open.filter((t) => company(t) === least), nextRandom(shift));
}
function sendToSeat(shift: SimShift, c: SimCustomer, table: Table): void {
  if (table.dirty) addCause(shift, c, 'dirty-table');
  table.customerId = c.id;
  Object.assign(c, { stage: 'arriving', stageTime: 0, stageLength: SHIFT.walkInSeconds, slot: null, tableId: table.id });
}
export function admitArrivals(shift: SimShift, emit: Emit): void {
  while (shift.arrivals.length && shift.arrivals[0].at <= shift.time) {
    const customer: SimCustomer = shift.arrivals.shift()!.customer;
    const outside = queue(shift).length;
    const table = outside ? null : freeSeat(shift, false);
    if (!table && outside >= SHIFT.queueSlots) {
      shift.totals.turnedAway++;
      addCause(shift, customer, 'queue-full');
      recordVisit(shift, customer).outcome = 'turned-away';
      emit({ type: 'customerTurnedAway', customerId: customer.id });
      continue;
    }
    customer.queuedAt = shift.time;
    if (table) sendToSeat(shift, customer, table);
    else Object.assign(customer, { stage: 'queueing', stageTime: 0, stageLength: 0, slot: outside });
    shift.customers.push(customer);
    emit({ type: 'customerArrived', customerId: customer.id });
  }
}
export function seatFromQueue(shift: SimShift, emit: Emit): void {
  const line = queue(shift);
  while (line.length) {
    const table = freeSeat(shift, line[0].stageTime >= TUNING.dirtySeatAfter);
    if (!table) break;
    sendToSeat(shift, line.shift()!, table);
  }
  line.forEach((c, i) => { c.slot = i; });
  if (!line.length || shift.customers.some((c) => c.stage === 'leaving')) return;
  const done = (shift.customers as SimCustomer[]).filter((c) => c.stage === 'seated' && !c.talk && c.stageLength > 0 && c.stageTime > SHIFT.politeSeconds).sort((x, y) => y.stageTime - x.stageTime)[0];
  if (done) leave(shift, done, visitOf(shift, done).angry ? 'angry' : 'happy', emit);
}
/** Prepared states may leave out who sits where. */
export function seatStrays(shift: SimShift): void {
  for (const c of shift.customers) {
    if (c.tableId !== null || c.stage === 'queueing' || c.stage === 'leaving' || c.stage === 'gone') continue;
    const table = freeSeat(shift, true);
    c.slot = null;
    if (!table) { c.stage = 'gone'; continue; }
    table.customerId = c.id;
    c.tableId = table.id;
  }
}
/** Settles for another drink when theirs has run out, or gives up when nothing is left. */
function settleForStock(shift: SimShift, c: SimCustomer, emit: Emit): boolean {
  addCause(shift, c, 'out-of-stock');
  const options = c.type === 'tea-master' ? [] : sellable(shift, c).filter((d) => d !== c.order);
  const next = pickWeighted<DrinkId>(Object.fromEntries(options.map((d) => [d, shift.setup.orderWeights[d] ?? 1])), nextRandom(shift));
  if (!next) {
    visitOf(shift, c).angry = true;
    walkOut(shift, c, false, emit);
    return false;
  }
  c.order = next;
  c.revealedSteps = stepCount(next);
  return true;
}
function moodOf(c: SimCustomer): Expression {
  const left = c.patience / c.patienceMax;
  return left > 0.75 ? 'happy' : left > 0.5 ? 'neutral' : left > 0.2 ? 'worried' : 'angry';
}
function losePatience(shift: SimShift, c: SimCustomer, dt: number, emit: Emit): void {
  c.patience = Math.max(0, c.patience - dt);
  c.expression = moodOf(c);
  if (!c.lowWarned && c.patience / c.patienceMax < SHIFT.patienceLowAt) {
    c.lowWarned = true;
    emit({ type: 'patienceLow', customerId: c.id });
  }
  if (c.patience <= 0) runOutOfPatience(shift, c, emit);
}
export function tickCustomers(shift: SimShift, dt: number, emit: Emit): void {
  for (const c of shift.customers as SimCustomer[]) {
    c.stageTime += dt;
    if (c.talk) continue;
    switch (c.stage) {
      case 'queueing': losePatience(shift, c, dt * TUNING.queuePatience, emit); break;
      case 'arriving':
        if (c.stageTime < c.stageLength) break;
        // Check stock before the order is open, so it is not counted twice.
        if (!sellable(shift).includes(c.order) && !settleForStock(shift, c, emit)) break;
        Object.assign(c, { stage: 'ordering', stageTime: 0, stageLength: 0 });
        break;
      case 'ordering': losePatience(shift, c, dt, emit); break;
      case 'waiting':
        if (c.revealedSteps < stepCount(c.order)) {
          c.revealIn = (c.revealIn ?? 0) - dt;
          if (c.revealIn <= 0) { c.revealedSteps++; c.revealIn = c.revealEvery ?? 0; }
        }
        if (!trayOf(shift, c.id) && missingItem(shift, c.order) && !settleForStock(shift, c, emit)) break;
        losePatience(shift, c, dt, emit);
        break;
      case 'seated':
        if (c.stageLength > 0 && c.stageTime >= c.stageLength) leave(shift, c, visitOf(shift, c).angry ? 'angry' : 'happy', emit);
        break;
      case 'leaving': if (c.stageTime >= c.stageLength) c.stage = 'gone'; break;
    }
  }
}
/** Closing time: once everybody has been served, guests with a drink finish up and go. */
export const allServed = (shift: SimShift): boolean =>
  !shift.dialogue && !shift.customers.some((c) => c.stage === 'queueing' || c.stage === 'arriving' || hasOpenOrder(c) || (c as SimCustomer).talk);
