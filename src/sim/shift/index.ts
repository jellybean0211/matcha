import type { Emit, PlacedItem, ShiftSim } from '../../contract';
import { SHIFT } from '../../data';
import { FURNITURE, layoutProblem, seatsOf } from '../../floor';
import { fail } from '../../selectors';
import { planArrivals } from './arrivals';
import { tickBarista } from './barista';
import { admitArrivals, allServed, seatFromQueue, seatStrays, tickCustomers } from './customers';
import { tickDrinks, tickKettle } from './drinks';
import { buildResult, createShiftState } from './factory';
import type { SimShift } from './model';
import { actPlayer, tickPlayer } from './player';
import { tickChores, tickStaff } from './room';
import { leave, serveFinished } from './service';
import { openNextDialogue, tickDialogue } from './situations';

function closeUp(shift: SimShift, emit: Emit): void {
  for (const c of shift.customers) if (c.stage === 'seated') leave(shift, c, 'happy', emit);
  shift.customers = [];
  shift.status = 'done';
  shift.result = buildResult(shift);
  emit({ type: 'shiftDone' });
}

export const shiftSim: ShiftSim = {
  create(setup) {
    const shift = createShiftState(setup);
    shift.arrivals = planArrivals(shift);
    return shift;
  },
  act(shift, action, emit) {
    if (shift.status === 'done') return fail('The cafe is closed.');
    const result = actPlayer(shift, action, emit);
    serveFinished(shift, emit);
    openNextDialogue(shift, emit);
    return result;
  },
  relayout(shift, layout) {
    const now = shift.setup.layout, seating = (i: PlacedItem) => FURNITURE[i.kind].seats.length > 0;
    const busy = new Set(seatsOf(now).filter((x) => shift.tables[x.id]?.customerId != null || shift.tables[x.id]?.dirty).map((x) => x.itemId));
    const kept = now.items.flatMap((i) => {
      const next = layout.items.find((x) => x.id === i.id);
      if (!next) return seating(i) ? [i] : [];
      return [busy.has(i.id) ? i : { ...next }];
    });
    const items = [...kept, ...layout.items.filter((i) => !now.items.some((x) => x.id === i.id)).map((i) => ({ ...i }))];
    const next = { ...layout, items };
    if (layoutProblem(next)) return;
    // A new setup object also drops the cached chairs.
    shift.setup = { ...shift.setup, layout: next };
    for (const { id } of seatsOf(next).slice(shift.tables.length)) shift.tables.push({ id, customerId: null, dirty: false });
  },
  tick(shift: SimShift, dt, emit) {
    if (shift.status === 'done') return;
    shift.time += dt;
    shift.hour = Math.min(SHIFT.closeHour, SHIFT.openHour + (shift.time / SHIFT.seconds) * (SHIFT.closeHour - SHIFT.openHour));
    if (shift.status === 'running' && shift.time >= SHIFT.seconds) {
      shift.status = 'closing';
      emit({ type: 'shiftClosing' });
    }
    seatStrays(shift);
    seatFromQueue(shift, emit);
    if (shift.status === 'running') admitArrivals(shift, emit);
    if (!shift.setup.overrides.manualBar) tickBarista(shift, dt, emit);
    tickPlayer(shift, dt, emit);
    tickKettle(shift, dt, emit);
    tickDrinks(shift, dt, emit);
    serveFinished(shift, emit);
    tickCustomers(shift, dt, emit);
    tickStaff(shift, dt, emit);
    tickChores(shift, dt, emit);
    tickDialogue(shift, dt, emit);
    openNextDialogue(shift, emit);
    shift.customers = shift.customers.filter((c) => c.stage !== 'gone');
    if (shift.status === 'closing' && allServed(shift)) closeUp(shift, emit);
  },
};
