/** The player's own figure: walking, errands, and going back to the drink that needs them. */
import type { ActionResult, Emit, FinishItemId, GridCell, PlayerErrand, ShiftAction, VesselId } from '../../contract';
import { blockedCells, cellAt, cellCenter, findPath, GRID, sameCell, stationCell, STATIONS, WALK_SPEED } from '../../floor';
import { fail, OK } from '../../selectors';
import { activeTray, binDrink, endHold, hold, itemProblem, pouring, reheat, selectItem, selectTray, startHold, startTicket, whisk, workStation } from './drinks';
import { findCustomer, seats, type SimShift, trayOf } from './model';
import { startChore } from './room';
import { reply } from './situations';

type Point = { x: number; z: number };
type Job = Exclude<PlayerErrand, { kind: 'floor' }>;
const BODY = 0.7;
const CALL_BACK_STROKES = 1.5;

const choreActive = (shift: SimShift): boolean => shift.chores.some((c) => c.active);
const jobOf = (shift: SimShift): ShiftAction | null => { const e = shift.player.errand; return e && e.kind !== 'floor' ? e.then : null; };
/** On the way to a guest, the bin, the kettle or a chore, or busy with one. Work on a drink follows it instead of cancelling it. */
const committed = (shift: SimShift): boolean => { const job = jobOf(shift); return choreActive(shift) || (job !== null && job.type !== 'shift/selectItem'); };

function clearLine(blocked: Set<number>, from: Point, to: Point): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.25);
  for (let i = 0; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / (steps || 1), z = from.z + ((to.z - from.z) * i) / (steps || 1);
    for (const dx of [-BODY, BODY]) for (const dz of [-BODY, BODY]) {
      const { col, row } = cellAt(x + dx, z + dz);
      if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows || blocked.has(row * GRID.cols + col)) return false;
    }
  }
  return true;
}
/** The grid path with needless corners cut. Null when there is no way. */
function route(shift: SimShift, to: GridCell): Point[] | null {
  const { layout } = shift.setup;
  const points = findPath(layout, cellAt(shift.player.x, shift.player.z), to).map(cellCenter);
  if (!points.length) return null;
  const blocked = blockedCells(layout), path: Point[] = [];
  let at: Point = { x: shift.player.x, z: shift.player.z };
  for (let i = 0; i < points.length; i++) {
    for (let j = points.length - 1; j > i; j--) if (clearLine(blocked, at, points[j])) { i = j; break; }
    if (Math.hypot(points[i].x - at.x, points[i].z - at.z) > 1e-6) path.push(points[i]);
    at = points[i];
  }
  return path;
}
const destination = (shift: SimShift, errand: Job): GridCell | null => (errand.kind === 'station' ? stationCell(errand.station) : seats(shift)[errand.tableId]?.stand ?? null);

function halt(shift: SimShift): void {
  shift.player.errand = null;
  shift.player.path = [];
}
/** Back to the drink, also from a stroll that has not ended yet. */
function unpark(shift: SimShift): void {
  if (!workStation(shift)) return;
  shift.parked = false;
  if (shift.player.errand?.kind === 'floor') halt(shift);
}
function setOff(shift: SimShift, errand: Job, emit: Emit): boolean {
  const cell = destination(shift, errand), path = cell && route(shift, cell);
  if (!path) return false;
  endHold(shift, emit);
  Object.assign(shift.player, { errand, path });
  return true;
}
/** Sends the player on a job. It happens at once when they already stand there. */
function send(shift: SimShift, errand: Job, emit: Emit): ActionResult {
  if (!setOff(shift, errand, emit)) return fail('You cannot get there.');
  shift.parked = false;
  return !shift.player.path.length && !choreActive(shift) ? arrive(shift, emit) : OK;
}
function sendAnew(shift: SimShift, errand: Job, emit: Emit): ActionResult {
  shift.nextTicket = shift.nextItem = null;
  return send(shift, errand, emit);
}

function execute(shift: SimShift, action: ShiftAction, emit: Emit): ActionResult {
  switch (action.type) {
    case 'shift/selectItem': return selectItem(shift, action.item, emit);
    case 'shift/reheat': return reheat(shift, emit);
    case 'shift/bin': return binDrink(shift, shift.trays[action.tray ?? shift.activeTray], emit);
    case 'shift/chore': return startChore(shift, action.choreId);
    default: return OK;
  }
}
function arrive(shift: SimShift, emit: Emit): ActionResult {
  const { player } = shift, { errand } = player;
  const cell = cellAt(player.x, player.z);
  player.station = (Object.keys(STATIONS) as (keyof typeof STATIONS)[]).find((id) => sameCell(stationCell(id), cell)) ?? null;
  if (player.station) player.heading = Math.PI;
  if (errand?.kind === 'seat') {
    const seat = seats(shift)[errand.tableId];
    player.heading = Math.atan2(seat.x - player.x, seat.z - player.z);
  }
  const job = jobOf(shift);
  player.errand = null;
  return job ? execute(shift, job, emit) : OK;
}

function goForItem(shift: SimShift, item: VesselId | FinishItemId, emit: Emit): ActionResult {
  const problem = itemProblem(shift, item);
  return problem ? fail(problem) : send(shift, { kind: 'station', station: workStation(shift)!, then: { type: 'shift/selectItem', item } }, emit);
}
function goToChore(shift: SimShift, choreId: number, emit: Emit): ActionResult {
  const chore = shift.chores.find((c) => c.id === choreId);
  if (!chore) return fail('That is already done.');
  if (chore.active) return OK;
  const then: ShiftAction = { type: 'shift/chore', choreId };
  if (chore.kind === 'wash-up') return sendAnew(shift, { kind: 'station', station: 'sink', then }, emit);
  const tableId = chore.tableId ?? findCustomer(shift, chore.customerId)?.tableId;
  return sendAnew(shift, { kind: 'seat', tableId: tableId ?? -1, then }, emit);
}
function changeTray(shift: SimShift, index: number, emit: Emit): ActionResult {
  const changes = index !== shift.activeTray, result = selectTray(shift, index, emit);
  if (!result.ok) return result;
  unpark(shift);
  if (changes) shift.nextItem = null;
  if (changes && !committed(shift)) halt(shift);
  return OK;
}
function goForTicket(shift: SimShift, customerId: number, tray: number | undefined, emit: Emit): ActionResult {
  const existing = trayOf(shift, customerId), job = jobOf(shift);
  if (existing) return changeTray(shift, existing.index, emit);
  const emptying = job?.type === 'shift/bin' ? job.tray : undefined;
  const free = tray === undefined ? shift.trays.some((t) => !t.drink) : !shift.trays[tray]?.drink;
  // A click on the next ticket while the last drink is still on its way to the bin waits for the tray.
  if (emptying !== undefined && !free && (tray === undefined || tray === emptying) && findCustomer(shift, customerId)?.stage === 'waiting') {
    Object.assign(shift, { nextTicket: customerId, nextItem: null });
    return OK;
  }
  const result = startTicket(shift, customerId, tray, emit);
  if (!result.ok) return result;
  Object.assign(shift, { nextTicket: null, nextItem: null, parked: false });
  if (!committed(shift)) halt(shift);
  return OK;
}
function walkTo(shift: SimShift, cell: GridCell, emit: Emit): ActionResult {
  if (shift.dialogue) return fail('Answer them first.');
  const path = route(shift, cell);
  if (!path || blockedCells(shift.setup.layout).has(cell.row * GRID.cols + cell.col)) return fail('You cannot walk there.');
  endHold(shift, emit);
  const work = workStation(shift);
  Object.assign(shift, { nextTicket: null, nextItem: null, calledBack: 0, parked: !(work && sameCell(stationCell(work), cell)) });
  Object.assign(shift.player, { path, errand: path.length ? { kind: 'floor' } : null });
  return OK;
}

function request(shift: SimShift, action: ShiftAction, emit: Emit): ActionResult {
  const leavesPour = action.type === 'shift/walkTo' || action.type === 'shift/reheat' || action.type === 'shift/chore';
  if (leavesPour && pouring(shift)) return fail('Finish pouring first.');
  switch (action.type) {
    case 'shift/walkTo': return walkTo(shift, action.cell, emit);
    case 'shift/startTicket': return goForTicket(shift, action.customerId, action.tray, emit);
    case 'shift/selectTray': return changeTray(shift, action.tray, emit);
    case 'shift/switchTray': return shift.trays.length > 1 ? changeTray(shift, 1 - shift.activeTray, emit) : fail('You have one tray.');
    case 'shift/selectItem': {
      const problem = shift.nextTicket == null ? itemProblem(shift, action.item) : null;
      if (problem) return fail(problem);
      if (shift.nextTicket == null && !committed(shift)) return goForItem(shift, action.item, emit);
      shift.nextItem = action.item;
      return OK;
    }
    case 'shift/hold':
      if (action.down) unpark(shift);
      return hold(shift, action.down, emit);
    case 'shift/whisk':
      if (shift.parked && workStation(shift) === 'whisk') {
        shift.calledBack = (shift.calledBack ?? 0) + Math.abs(action.amount);
        if (shift.calledBack >= CALL_BACK_STROKES) unpark(shift);
      }
      return whisk(shift, action.dir, action.amount, emit);
    case 'shift/reheat': return shift.kettle.heating ? fail('The kettle is already heating.') : sendAnew(shift, { kind: 'station', station: 'kettle', then: action }, emit);
    case 'shift/bin': {
      const tray = action.tray === undefined ? activeTray(shift) : shift.trays[action.tray];
      if (!tray?.drink) return fail(tray ? 'This tray is empty.' : 'You have one tray.');
      return sendAnew(shift, { kind: 'station', station: 'bin', then: { type: 'shift/bin', tray: tray.index } }, emit);
    }
    case 'shift/reply': return reply(shift, action.dialogueId, action.optionId, emit);
    case 'shift/chore': return goToChore(shift, action.choreId, emit);
  }
}

function report(action: ShiftAction, result: ActionResult, emit: Emit): void {
  if (!result.ok) emit({ type: 'actionRejected', action: action.type, reason: result.reason });
}
/** Drops errands that lost their point while walking: the guest left, someone else cleared the table, the order changed. */
function dropStale(shift: SimShift, emit: Emit): void {
  const { errand } = shift.player;
  if (!errand || errand.kind === 'floor') return;
  const job = errand.then;
  if (!job) {
    if (errand.kind === 'station' && errand.station !== workStation(shift)) halt(shift);
  } else if (job.type === 'shift/chore') { if (!shift.chores.some((c) => c.id === job.choreId)) halt(shift); }
  else if (job.type === 'shift/selectItem') { if (itemProblem(shift, job.item)) halt(shift); }
  else if (job.type === 'shift/bin') { if (!shift.trays[job.tray ?? shift.activeTray]?.drink) halt(shift); }
}
function followUp(shift: SimShift, emit: Emit): void {
  dropStale(shift, emit);
  if (!committed(shift)) {
    if (shift.nextTicket != null) {
      const customerId = shift.nextTicket, item = shift.nextItem;
      shift.nextTicket = null;
      const result = goForTicket(shift, customerId, undefined, emit);
      shift.nextItem = result.ok ? item : null;
      report({ type: 'shift/startTicket', customerId }, result, emit);
    }
    if (shift.nextItem != null) {
      const item = shift.nextItem;
      shift.nextItem = null;
      report({ type: 'shift/selectItem', item }, goForItem(shift, item, emit), emit);
    }
    const { player } = shift, work = workStation(shift);
    if (!player.errand && !shift.parked && work && (player.path.length || player.station !== work)) setOff(shift, { kind: 'station', station: work, then: null }, emit);
  }
  startHold(shift, emit);
  const job = jobOf(shift);
  const tray = job?.type === 'shift/bin' ? job.tray ?? shift.activeTray : shift.activeTray;
  shift.player.carrying = !choreActive(shift) && job?.type !== 'shift/chore' && shift.trays[tray]?.drink?.vessel ? tray : null;
}

export function actPlayer(shift: SimShift, action: ShiftAction, emit: Emit): ActionResult {
  const result = request(shift, action, emit);
  followUp(shift, emit);
  return result;
}
export function tickPlayer(shift: SimShift, dt: number, emit: Emit): void {
  const { player } = shift;
  dropStale(shift, emit);
  if (!choreActive(shift)) {
    let reach = WALK_SPEED * dt;
    while (reach > 1e-9 && player.path.length) {
      const [next] = player.path, dx = next.x - player.x, dz = next.z - player.z, far = Math.hypot(dx, dz);
      player.station = null;
      if (far > 1e-6) player.heading = Math.atan2(dx, dz);
      const part = far > reach ? reach / far : 1;
      player.x = part < 1 ? player.x + dx * part : next.x;
      player.z = part < 1 ? player.z + dz * part : next.z;
      if (part === 1) player.path.shift();
      reach -= far * part;
    }
    if (!player.path.length && player.errand) {
      const job = jobOf(shift), result = arrive(shift, emit);
      if (job) report(job, result, emit);
    }
  }
  followUp(shift, emit);
}
