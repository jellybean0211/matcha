import type { ActionResult, Emit, FinishItemId, FlawId, Meter, RecipeStep, ShiftState, StationId, StepKind, Tray, VesselId } from '../../contract';
import { HOLD_MIN_COMMIT, KETTLE, METERS, RECIPES, UPGRADE_EFFECTS, VESSELS, WHISK } from '../../data';
import { clamp, fail, meterBand, OK } from '../../selectors';
import { findCustomer, ingredients, missingItem, type SimDrink, type SimShift, stepCount, TUNING, trayOf } from './model';

const drinkOf = (tray: Tray | undefined): SimDrink | null => tray?.drink ?? null;
export const activeTray = (shift: ShiftState): Tray => shift.trays[shift.activeTray] ?? shift.trays[0];

const STEP_STATION: Record<StepKind, StationId> = { vessel: 'shelf', sift: 'powder', water: 'kettle', whisk: 'whisk', pour: 'pour', finish: 'finish' };
/** Where the drink on the active tray has to go next. */
export function workStation(shift: ShiftState): StationId | null {
  const drink = drinkOf(activeTray(shift)), step = drink && currentStep(shift, drink);
  return step ? STEP_STATION[step.kind] : null;
}
/** Hands are free and the player stands where the next step happens. */
export const atWork = (shift: ShiftState): boolean =>
  !shift.player.path.length && shift.player.station !== null && shift.player.station === workStation(shift) && !shift.chores.some((c) => c.active);
export function pouring(shift: ShiftState): boolean {
  const meter = activeTray(shift).drink?.meter;
  return Boolean(meter?.active && meter.kind !== 'whisk');
}

/** Null while the customer has not said this part of the order yet. */
export function currentStep(shift: ShiftState, drink: SimDrink): RecipeStep | null {
  const owner = findCustomer(shift, drink.customerId);
  const told = owner && owner.order === drink.drink ? owner.revealedSteps : drink.steps.length;
  return drink.stepIndex < told ? drink.steps[drink.stepIndex] ?? null : null;
}
export function syncMeter(shift: ShiftState, tray: Tray): void {
  const drink = drinkOf(tray);
  if (!drink || drink.meter) return;
  const step = currentStep(shift, drink);
  if (!step || step.kind === 'vessel' || step.kind === 'finish') return;
  const { low, high } = meterBand(step.kind, shift.setup.upgrades);
  drink.meter = { kind: step.kind, value: 0, bandLow: low, bandHigh: high, active: false };
  if (step.kind === 'whisk') Object.assign(drink, { whiskDir: 0, whiskCredit: 0, whiskAllowance: TUNING.whiskBurst, whiskIdle: 0, whiskRecent: 0 });
}

const UNDER: Record<Meter['kind'], FlawId> = { sift: 'weak', water: 'too-little-water', whisk: 'thin-foam', pour: 'too-little-pour' };
const OVER: Record<Meter['kind'], FlawId> = { sift: 'lumpy', water: 'watery', whisk: 'over-whisked', pour: 'too-much-pour' };
export function scoreMeter(meter: Meter, waterTemp: number | null): { score: number; flaw: FlawId | null } {
  const off = Math.max(meter.bandLow - meter.value, meter.value - meter.bandHigh, 0);
  const fill = clamp(1 - off / METERS[meter.kind].falloff);
  let flaw: FlawId = meter.value < meter.bandLow ? UNDER[meter.kind] : OVER[meter.kind];
  let score = fill;
  if (meter.kind === 'water' && waterTemp !== null) {
    const heat = clamp(1 - Math.max(KETTLE.goodLow - waterTemp, waterTemp - KETTLE.goodHigh, 0) / KETTLE.tempFalloff);
    score *= heat;
    if (heat < 1 && heat <= fill) flaw = waterTemp < KETTLE.goodLow ? 'lukewarm' : 'scalded';
  }
  return { score, flaw: score < TUNING.flawBelow ? flaw : null };
}

function finishStep(shift: ShiftState, tray: Tray, score: number, flaw: FlawId | null, emit: Emit): void {
  const drink = drinkOf(tray)!;
  const step = drink.steps[drink.stepIndex];
  drink.results.push({ step, score, flaw });
  drink.stepIndex++;
  drink.meter = null;
  drink.quality = drink.results.reduce((s, r) => s + r.score, 0) / drink.results.length;
  emit({ type: 'stepFinished', tray: tray.index, step, score, flaw });
  if (drink.stepIndex === drink.steps.length) emit({ type: 'drinkFinished', tray: tray.index, quality: finalQuality(shift, drink) });
  syncMeter(shift, tray);
}
function commitMeter(shift: ShiftState, tray: Tray, emit: Emit): void {
  const drink = drinkOf(tray)!;
  const { score, flaw } = scoreMeter(drink.meter!, drink.waterTemp);
  finishStep(shift, tray, score, flaw, emit);
}
/** Skipped steps score 0, then premium leaf, harvest or a bad batch shifts the whole cup. */
export function finalQuality(shift: ShiftState, drink: SimDrink): number {
  return clamp(drink.results.reduce((s, r) => s + r.score, 0) / drink.steps.length + shift.setup.qualityBonus);
}
export function drinkFlaws(drink: SimDrink): FlawId[] {
  const skipped = drink.steps.slice(drink.stepIndex).map((s): FlawId => (s.kind === 'finish' ? 'missing-item' : s.kind === 'vessel' ? 'wrong-vessel' : UNDER[s.kind]));
  return [...new Set([...drink.results.flatMap((r) => (r.flaw ? [r.flaw] : [])), ...skipped])];
}

export function startTicket(shift: SimShift, customerId: number, wanted: number | undefined, emit: Emit): ActionResult {
  const customer = findCustomer(shift, customerId);
  if (!customer) return fail('They have left.');
  const existing = trayOf(shift, customerId);
  if (existing) return existing.index === shift.activeTray ? OK : selectTray(shift, existing.index, emit);
  if (customer.stage === 'ordering') return fail('They have not ordered yet.');
  if (customer.stage === 'dialogue' || customer.talk) return fail('Answer them first.');
  if (customer.stage !== 'waiting') return fail('They have no open order.');
  const tray = wanted !== undefined ? shift.trays[wanted] : [activeTray(shift), ...shift.trays].find((t) => !t.drink);
  if (!tray || tray.drink) return fail(shift.trays.length > 1 ? 'Both trays are busy.' : 'Your tray is busy.');
  if (shift.cleanVessels < 1) return fail('Nothing clean to serve in. Wash up first.');
  if (missingItem(shift, customer.order)) return fail('You are out of an ingredient for this.');
  for (const id of ingredients(customer.order, shift.setup)) {
    shift.stock[id] = Math.max(0, shift.stock[id] - 1);
    if (shift.stock[id] < 1 - 1e-6 && !shift.itemsOut?.includes(id)) {
      (shift.itemsOut ??= []).push(id);
      emit({ type: 'itemOut', item: id });
    }
  }
  shift.cleanVessels--;
  endHold(shift, emit);
  tray.drink = {
    customerId, drink: customer.order, steps: RECIPES[customer.order].steps, stepIndex: 0, results: [], vessel: null, added: [],
    meter: null, waterTemp: null, quality: 0,
  };
  shift.activeTray = tray.index;
  emit({ type: 'ticketStarted', customerId, tray: tray.index });
  return OK;
}
export function selectTray(shift: ShiftState, index: number, emit: Emit): ActionResult {
  if (!shift.trays[index]) return fail('You have one tray.');
  if (index !== shift.activeTray) endHold(shift, emit);
  shift.activeTray = index;
  return OK;
}
export function binDrink(shift: ShiftState, tray: Tray, emit: Emit): ActionResult {
  if (!tray.drink) return fail('This tray is empty.');
  if (tray.drink.meter?.active) emit({ type: 'holdEnded', kind: tray.drink.meter.kind, tray: tray.index });
  tray.drink = null;
  shift.totals.binned++;
  emit({ type: 'drinkBinned', tray: tray.index });
  return OK;
}
/** Why this item cannot go in now, or null. Checked before the walk and again at the shelf. */
export function itemProblem(shift: ShiftState, item: VesselId | FinishItemId): string | null {
  const drink = drinkOf(activeTray(shift));
  if (!drink) return 'Start a ticket first.';
  const step = currentStep(shift, drink);
  if (!step) return drink.stepIndex < drink.steps.length ? 'They are still ordering.' : 'This drink is ready.';
  const isVessel = (VESSELS as readonly string[]).includes(item);
  if (step.kind === 'vessel') return isVessel ? null : 'Pick a vessel first.';
  if (step.kind === 'finish') return isVessel ? 'This step needs a finishing item.' : null;
  return 'Finish this step first.';
}
export function selectItem(shift: ShiftState, item: VesselId | FinishItemId, emit: Emit): ActionResult {
  const problem = itemProblem(shift, item);
  if (problem) return fail(problem);
  const tray = activeTray(shift), drink = drinkOf(tray)!, step = currentStep(shift, drink) as Extract<RecipeStep, { kind: 'vessel' | 'finish' }>;
  const isVessel = step.kind === 'vessel';
  if (isVessel) drink.vessel = item as VesselId;
  else drink.added.push(item as FinishItemId);
  const right = step.item === item;
  finishStep(shift, tray, right ? 1 : 0, right ? null : isVessel ? 'wrong-vessel' : 'wrong-item', emit);
  return OK;
}

/** Pressing down during a walk or while the kettle heats is remembered. The pour starts when `startHold` finds the player ready. */
export function hold(shift: ShiftState, down: boolean, emit: Emit): ActionResult {
  if (!down) { release(shift, emit); return OK; }
  const drink = drinkOf(activeTray(shift));
  if (drink && !currentStep(shift, drink) && drink.stepIndex < drink.steps.length) return fail('They are still ordering.');
  shift.holding = true;
  return OK;
}
export function startHold(shift: ShiftState, emit: Emit): void {
  const tray = activeTray(shift), meter = tray.drink?.meter;
  if (!shift.holding || !meter || meter.active || meter.kind === 'whisk' || !atWork(shift)) return;
  if (meter.kind === 'water' && shift.kettle.heating) return;
  meter.active = true;
  emit({ type: 'holdStarted', kind: meter.kind, tray: tray.index });
}
/** Ends a pour that is running. A press that has not started pouring yet stays valid. */
export function endHold(shift: ShiftState, emit: Emit): void {
  if (pouring(shift)) release(shift, emit);
}
/** Lets go of the hold. The step is judged at whatever level it reached. */
export function release(shift: ShiftState, emit: Emit): void {
  shift.holding = false;
  const tray = activeTray(shift), meter = tray.drink?.meter;
  if (!meter?.active) return;
  meter.active = false;
  if (meter.kind === 'whisk') return;
  emit({ type: 'holdEnded', kind: meter.kind, tray: tray.index });
  if (meter.value > HOLD_MIN_COMMIT) commitMeter(shift, tray, emit);
}

export function whisk(shift: ShiftState, dir: -1 | 1, amount: number, emit: Emit): ActionResult {
  const tray = activeTray(shift), drink = drinkOf(tray);
  if (drink) syncMeter(shift, tray);
  // Mouse movement arrives all the time, so away from the whisking mat it is ignored rather than refused.
  if (!drink?.meter || drink.meter.kind !== 'whisk' || !(amount > 0) || !atWork(shift)) return OK;
  if (drink.whiskDir !== dir) { drink.whiskDir = dir; drink.whiskCredit = 0; }
  const before = drink.whiskCredit ?? 0;
  const credit = Math.min(amount, 1 - before, drink.whiskAllowance ?? TUNING.whiskBurst);
  if (credit <= 0) return OK;
  drink.whiskCredit = before + credit;
  drink.whiskAllowance = (drink.whiskAllowance ?? TUNING.whiskBurst) - credit;
  drink.whiskRecent = (drink.whiskRecent ?? 0) + credit;
  if (drink.whiskRecent >= 0.1) { drink.whiskIdle = 0; drink.whiskRecent = 0; }
  drink.meter.value = Math.min(1, drink.meter.value + credit * METERS.whisk.perStroke * (shift.setup.upgrades.includes('whisk') ? UPGRADE_EFFECTS.whiskSpeed : 1));
  drink.meter.active = true;
  if (before < 0.5 && drink.whiskCredit >= 0.5) emit({ type: 'whiskStroke', tray: tray.index, value: drink.meter.value });
  return OK;
}
export function reheat(shift: ShiftState, emit: Emit): ActionResult {
  const k = shift.kettle;
  if (k.heating) return fail('The kettle is already heating.');
  k.heatTarget = k.temp > KETTLE.boilsIfAbove ? KETTLE.boilTo : KETTLE.reheatTo;
  k.heating = true;
  k.heatLeft = KETTLE.reheatSeconds * (shift.setup.brokenEquipment.includes('kettle') ? TUNING.brokenKettleFactor : 1);
  emit({ type: 'kettleHeating' });
  return OK;
}
export function tickKettle(shift: ShiftState, dt: number, emit: Emit): void {
  const k = shift.kettle;
  if (!k.heating) {
    k.temp = Math.max(KETTLE.room, k.temp - KETTLE.coolPerSecond * (shift.setup.upgrades.includes('insulated') ? UPGRADE_EFFECTS.insulatedCooling : 1) * dt);
    return;
  }
  k.temp += (k.heatTarget - k.temp) * Math.min(1, dt / Math.max(dt, k.heatLeft));
  k.heatLeft = Math.max(0, k.heatLeft - dt);
  if (k.heatLeft > 1e-9) return;
  Object.assign(k, { heating: false, heatLeft: 0, temp: k.heatTarget });
  emit({ type: 'kettleReady' });
}
export function tickDrinks(shift: ShiftState, dt: number, emit: Emit): void {
  for (const tray of shift.trays) syncMeter(shift, tray);
  const tray = activeTray(shift), drink = drinkOf(tray), meter = drink?.meter;
  if (!drink || !meter) return;
  if (!atWork(shift) || (meter.kind !== 'whisk' && !shift.holding)) { meter.active = false; return; }
  if (meter.kind !== 'whisk') {
    startHold(shift, emit);
    if (!meter.active) return;
    if (meter.kind === 'water') {
      const n = (drink.waterTicks = (drink.waterTicks ?? 0) + 1);
      drink.waterTemp = (drink.waterTemp ?? shift.kettle.temp) + (shift.kettle.temp - (drink.waterTemp ?? shift.kettle.temp)) / n;
    }
    meter.value = Math.min(1, meter.value + METERS[meter.kind].perSecond * dt);
    return;
  }
  drink.whiskAllowance = Math.min(TUNING.whiskBurst, (drink.whiskAllowance ?? 0) + WHISK.maxStrokesPerSecond * dt);
  drink.whiskIdle = (drink.whiskIdle ?? 0) + dt;
  if (drink.whiskIdle > TUNING.whiskActiveSeconds) { meter.active = false; drink.whiskRecent = 0; }
  const settle = meter.value >= meter.bandLow ? WHISK.settleSeconds : meter.value >= meter.bandLow / 2 ? TUNING.unfinishedSettleSeconds : TUNING.barelyStartedSettleSeconds;
  if (meter.value > HOLD_MIN_COMMIT && drink.whiskIdle >= settle) commitMeter(shift, tray, emit);
}
export const halfMade = (tray: Tray | undefined): boolean => Boolean(tray?.drink && tray.drink.stepIndex >= Math.ceil(stepCount(tray.drink.drink) / 2));
