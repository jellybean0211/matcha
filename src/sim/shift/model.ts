/** Private additions to the shared shift state. All optional, so prepared states without them still run. */
import type {
  Customer, CustomerExperience, DrinkId, DrinkInProgress, ReviewCause, ShiftSetup, ShiftState, SituationId, StaffRole, StockId, Tray, VesselId, FinishItemId,
} from '../../contract';
import { DRINK_STOCK, RECIPES } from '../../data';
import { type Seat, seatsOf } from '../../floor';

export interface SimDrink extends DrinkInProgress {
  /** Ticks of water poured so far, for the running mean temperature. */
  waterTicks?: number;
  whiskDir?: -1 | 0 | 1;
  /** Credit already given for the current direction. */
  whiskCredit?: number;
  whiskAllowance?: number;
  whiskIdle?: number;
  /** Credit since the settle timer last restarted. Keeps a trembling hand from blocking the commit. */
  whiskRecent?: number;
}
export interface SimCustomer extends Customer {
  /** The planned situation has happened or can no longer happen. */
  settled?: boolean;
  /** Wants to speak as soon as no other dialogue is open. Patience is frozen until then. */
  talk?: SituationId | null;
  /** When they came in. Staff take the lowest first. */
  queuedAt?: number;
  revealIn?: number;
  revealEvery?: number;
  free?: boolean;
  lowWarned?: boolean;
  /** What will become the experience once the visit counts. */
  visit?: CustomerExperience;
}
export interface SimShift extends ShiftState {
  moraleDelta?: number;
  crew?: Partial<Record<StaffRole, { subject: number; progress: number }>>;
  dialogueAge?: number;
  itemsOut?: StockId[];
  /** The player asked to stand somewhere, so they do not go back to the drink until the next input for it. */
  parked?: boolean;
  /** Inputs given while the player is still on another errand. They run right after it, so a quick hand is never punished for the walk. */
  nextTicket?: number | null;
  nextItem?: VesselId | FinishItemId | null;
  /** Whisking done while parked elsewhere. A clear sweep calls the player back. */
  calledBack?: number;
  /** What the barista is doing: the step in hand, where this pour will really stop, and the breather before the next order. */
  hand?: { step: string; target: number; stroke: number; dir: -1 | 1; rest: number };
}

export const TUNING = {
  /** Below this step score the drink gets a named flaw that reviews can quote. */
  flawBelow: 0.75,
  /** An unfinished foam waits longer before it commits, so a short pause does not end the step. */
  unfinishedSettleSeconds: 1.8, barelyStartedSettleSeconds: 2.5,
  whiskBurst: 1.5, whiskActiveSeconds: 0.15,
  lastArrivalAt: 0.88,
  regularReturnQuality: 0.6, regularReturnChance: 0.7,
  slowOrderFactor: 1.6, touristRevealSeconds: 1.6, phoneRevealSeconds: 3.5,
  threatenAfter: 8, changeMindAfter: 14, demandRefundAfter: 9, campSeconds: 80,
  dialogueTimeout: 60,
  queuePatience: 0.5,
  /** With only dirty seats left, a guest at the door gives the staff this long before sitting down anyway. */
  dirtySeatAfter: 6,
  commuterStay: 0.4,
  longWaitBelow: 0.25, remakeStars: -0.25,
  dirtyTablePerSecond: 0.003, dirtyVesselPerSecond: 0.002, floorCarePerSecond: 0.0006, clearedTable: 0.015,
  brokenKettleFactor: 2, brokenDishwasherFactor: 2,
} as const;

const CAUSE_ORDER: ReviewCause[] = [
  'allergy-scare', 'wrong-order', 'refused-refund', 'rude-reply', 'out-of-stock', 'queue-jumping', 'no-seat', 'short-staffed', 'long-wait', 'queue-full', 'dirty-table',
];
const rank = (cause: ReviewCause) => { const i = CAUSE_ORDER.indexOf(cause); return i < 0 ? CAUSE_ORDER.length : i; };

export const findCustomer = (shift: ShiftState, id: number | null): SimCustomer | undefined => shift.customers.find((c) => c.id === id);
export const trayOf = (shift: ShiftState, customerId: number): Tray | undefined => shift.trays.find((t) => t.drink?.customerId === customerId);
export const isServed = (c: Customer): boolean => c.servedQuality !== null;
/** At a table and still owed a drink. */
export const hasOpenOrder = (c: Customer): boolean => !isServed(c) && (c.stage === 'ordering' || c.stage === 'waiting' || c.stage === 'dialogue');

const seatCache = new WeakMap<ShiftSetup, Seat[]>();
export function seats(shift: ShiftState): Seat[] {
  let list = seatCache.get(shift.setup);
  if (!list) seatCache.set(shift.setup, (list = seatsOf(shift.setup.layout)));
  return list;
}

export function visitOf(shift: ShiftState, c: SimCustomer): CustomerExperience {
  const recorded = shift.experiences.find((e) => e.customerId === c.id);
  if (recorded) return recorded;
  c.visit ??= {
    customerId: c.id, name: c.name, type: c.type, regularId: c.regularId, look: c.look, drink: c.order, outcome: 'walked-out',
    quality: null, flaws: [], patienceLeft: 0, angry: false, causes: [], starsDelta: 0, reviewReach: 1, forcedCause: null, invitesRepeat: null,
  };
  return c.visit;
}
export function addCause(shift: ShiftState, c: SimCustomer, cause: ReviewCause): void {
  const visit = visitOf(shift, c);
  if (visit.causes.includes(cause)) return;
  visit.causes.push(cause);
  visit.causes.sort((a, b) => rank(a) - rank(b));
}
export function recordVisit(shift: ShiftState, c: SimCustomer): CustomerExperience {
  const visit = visitOf(shift, c);
  visit.drink = c.order;
  if (!shift.experiences.includes(visit)) shift.experiences.push(visit);
  delete c.visit;
  return visit;
}

export const ingredients = (drink: DrinkId, setup: ShiftSetup): StockId[] => DRINK_STOCK[drink].map((id) => (id === 'matcha' ? setup.matchaStock : id));
export const missingItem = (shift: ShiftState, drink: DrinkId): StockId | undefined => ingredients(drink, shift.setup).find((id) => shift.stock[id] < 1 - 1e-6);
/** Drinks that can still be promised after every other open ticket has its portion. */
export function sellable(shift: ShiftState, except?: Customer): DrinkId[] {
  const left = { ...shift.stock };
  for (const c of shift.customers) {
    if (c !== except && hasOpenOrder(c) && !trayOf(shift, c.id)) for (const id of ingredients(c.order, shift.setup)) left[id] -= 1;
  }
  return shift.setup.menu.filter((d) => ingredients(d, shift.setup).every((id) => left[id] >= 1 - 1e-6));
}
export const stepCount = (drink: DrinkId): number => RECIPES[drink].steps.length;
