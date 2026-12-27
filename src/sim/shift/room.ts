/** Tables, vessels, staff and the chores that appear when a role is empty. */
import type { ActionResult, Chore, Emit, ShiftStaff, ShiftState, StaffRole, Table } from '../../contract';
import { SHIFT } from '../../data';
import { clamp, fail, OK } from '../../selectors';
import { findCustomer, isServed, type SimCustomer, type SimShift, TUNING } from './model';

/** Vessels that are neither clean, on a tray, with a guest nor left on a table are waiting at the sink. */
export function vesselsAtSink(shift: ShiftState): number {
  const withGuests = shift.customers.filter((c) => c.tableId !== null && isServed(c)).length;
  const out = shift.cleanVessels + shift.trays.filter((t) => t.drink).length + withGuests + shift.tables.filter((t) => t.dirty).length;
  return Math.max(0, SHIFT.vessels - out);
}
const washNeeded = (shift: ShiftState) => { const n = vesselsAtSink(shift); return n >= 3 || (n > 0 && shift.cleanVessels <= 2); };
const clearable = (t: Table) => t.dirty && t.customerId === null;
/** Someone about to make a scene does not place a normal order first. */
export const readyToOrder = (c: SimCustomer): boolean =>
  c.stage === 'ordering' && !c.talk && (c.settled || (c.situation !== 'cuts-queue' && c.situation !== 'shouts-at-staff'));

export function finishOrderTaking(shift: SimShift, c: SimCustomer, emit: Emit): void {
  c.stage = 'waiting';
  c.stageTime = 0;
  c.stageLength = 0;
  if (c.type === 'tourist') {
    c.revealedSteps = Math.min(2, c.revealedSteps);
    c.revealEvery = c.revealIn = TUNING.touristRevealSeconds;
  }
  emit({ type: 'orderTaken', customerId: c.id });
}
function clearTable(shift: ShiftState, table: Table): void {
  table.dirty = false;
  shift.cleanliness = clamp(shift.cleanliness + TUNING.clearedTable);
}
function washAll(shift: ShiftState): void {
  shift.cleanVessels = Math.min(SHIFT.vessels, shift.cleanVessels + vesselsAtSink(shift));
}
const slowGuest = (c: SimCustomer | undefined) => (c?.type === 'tourist' ? TUNING.slowOrderFactor : 1);
const sinkFactor = (shift: ShiftState) => (shift.setup.brokenEquipment.includes('dishwasher') ? TUNING.brokenDishwasherFactor : 1);
const pace = (s: ShiftStaff) => (0.6 + 0.8 * s.speed) * (0.8 + 0.3 * s.morale);

function nextSubject(shift: ShiftState, role: StaffRole): number | null {
  if (role === 'till') {
    const line = (shift.customers as SimCustomer[]).filter(readyToOrder).sort((a, b) => (a.queuedAt ?? 0) - (b.queuedAt ?? 0));
    return line[0]?.id ?? null;
  }
  if (role === 'floor') return shift.tables.find(clearable)?.id ?? null;
  return washNeeded(shift) || vesselsAtSink(shift) >= 2 ? 0 : null;
}
function stillValid(shift: ShiftState, role: StaffRole, subject: number): boolean {
  if (role === 'till') { const c = findCustomer(shift, subject); return Boolean(c && readyToOrder(c)); }
  if (role === 'floor') return Boolean(shift.tables[subject] && clearable(shift.tables[subject]));
  return vesselsAtSink(shift) > 0;
}
export function tickStaff(shift: SimShift, dt: number, emit: Emit): void {
  const crew = (shift.crew ??= {});
  for (const role of ['till', 'floor', 'wash'] as const) {
    const team = shift.setup.staff.filter((s) => s.role === role);
    if (!team.length || shift.setup.missingRoles.includes(role)) continue;
    let job = crew[role];
    if (job && !stillValid(shift, role, job.subject)) job = undefined;
    if (!job) {
      const subject = nextSubject(shift, role);
      if (subject !== null) job = { subject, progress: 0 };
    }
    crew[role] = job;
    if (!job) continue;
    const customer = role === 'till' ? findCustomer(shift, job.subject) : undefined;
    const seconds = SHIFT.staffTaskSeconds * slowGuest(customer) * (role === 'wash' ? sinkFactor(shift) : 1);
    job.progress += (dt * team.reduce((sum, s) => sum + pace(s), 0)) / seconds;
    if (job.progress < 1) continue;
    crew[role] = undefined;
    if (customer) finishOrderTaking(shift, customer, emit);
    else if (role === 'floor') clearTable(shift, shift.tables[job.subject]);
    else washAll(shift);
  }
  const careful = shift.setup.staff.filter((s) => s.role === 'floor').reduce((sum, s) => sum + s.skill, 0);
  const mess = shift.tables.filter(clearable).length * TUNING.dirtyTablePerSecond + Math.max(0, vesselsAtSink(shift) - 2) * TUNING.dirtyVesselPerSecond;
  shift.cleanliness = clamp(shift.cleanliness + (careful * TUNING.floorCarePerSecond - mess) * dt);
}

function addChore(shift: ShiftState, kind: Chore['kind'], customerId: number | null, tableId: number | null, duration: number, emit: Emit): void {
  if (shift.chores.some((c) => c.kind === kind && c.customerId === customerId && c.tableId === tableId)) return;
  const chore: Chore = { id: shift.nextId++, kind, customerId, tableId, progress: 0, duration, active: false };
  shift.chores.push(chore);
  emit({ type: 'choreAdded', choreId: chore.id, kind });
}
export function tickChores(shift: SimShift, dt: number, emit: Emit): void {
  shift.chores = shift.chores.filter((chore) => {
    if (chore.kind === 'take-order') return findCustomer(shift, chore.customerId)?.stage === 'ordering';
    if (chore.kind === 'clear-table') return shift.tables[chore.tableId ?? -1] && clearable(shift.tables[chore.tableId!]);
    return chore.active || vesselsAtSink(shift) > 0;
  });
  const { missingRoles } = shift.setup;
  if (missingRoles.includes('till')) for (const c of shift.customers) if (readyToOrder(c)) addChore(shift, 'take-order', c.id, null, SHIFT.choreSeconds * slowGuest(c), emit);
  if (missingRoles.includes('floor')) for (const t of shift.tables) if (clearable(t)) addChore(shift, 'clear-table', null, t.id, SHIFT.choreSeconds, emit);
  if (missingRoles.includes('wash') && washNeeded(shift)) addChore(shift, 'wash-up', null, null, SHIFT.choreSeconds * sinkFactor(shift), emit);

  const chore = shift.chores.find((c) => c.active);
  if (!chore) return;
  chore.progress = Math.min(1, chore.progress + dt / chore.duration);
  if (chore.progress < 1 - 1e-9) return;
  shift.chores = shift.chores.filter((c) => c !== chore);
  if (chore.kind === 'take-order') finishOrderTaking(shift, findCustomer(shift, chore.customerId)!, emit);
  else if (chore.kind === 'clear-table') clearTable(shift, shift.tables[chore.tableId!]);
  else washAll(shift);
  emit({ type: 'choreDone', choreId: chore.id, kind: chore.kind });
}
/** The player is standing at the job. */
export function startChore(shift: ShiftState, choreId: number): ActionResult {
  const chore = shift.chores.find((c) => c.id === choreId);
  if (!chore) return fail('That is already done.');
  chore.active = true;
  return OK;
}
