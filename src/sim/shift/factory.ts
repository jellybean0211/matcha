import type { ShiftResult, ShiftSetup, ShiftState } from '../../contract';
import { KETTLE, SHIFT } from '../../data';
import { cellCenter, seatsOf, stationCell } from '../../floor';
import { clamp, zeroStock } from '../../selectors';
import type { SimShift } from './model';

/** An opened cafe with nobody in it yet. The shift sim adds arrivals. */
export function createShiftState(setup: ShiftSetup): ShiftState {
  return {
    player: { ...cellCenter(stationCell('shelf')), heading: Math.PI, path: [], errand: null, station: 'shelf', carrying: null },
    status: 'running', setup, rng: setup.seed, nextId: 1, time: 0, hour: SHIFT.openHour,
    arrivals: [], customers: [],
    tables: seatsOf(setup.layout).map(({ id }) => ({ id, customerId: null, dirty: false })),
    trays: Array.from({ length: setup.upgrades.includes('second-tray') ? 2 : 1 }, (_, index) => ({ index, drink: null })),
    activeTray: 0, holding: false,
    kettle: { temp: KETTLE.start, heating: false, heatLeft: 0, heatTarget: KETTLE.reheatTo },
    stock: { ...setup.stock }, cleanVessels: SHIFT.vessels, chores: [], dialogue: null, cleanliness: setup.startCleanliness,
    totals: { served: 0, walkedOut: 0, turnedAway: 0, sentBack: 0, binned: 0, sales: 0, tips: 0, refunds: 0, compensation: 0 },
    drinks: [], experiences: [], result: null,
  };
}
export function buildResult(shift: ShiftState): ShiftResult {
  const { setup, drinks, experiences } = shift;
  const served = experiences.filter((e) => e.quality !== null);
  const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
  const stockUsed = zeroStock();
  for (const id of Object.keys(stockUsed) as (keyof typeof stockUsed)[]) stockUsed[id] = setup.stock[id] - shift.stock[id];
  return {
    week: setup.week, branchId: setup.branchId, grandOpening: setup.grandOpening, totals: { ...shift.totals },
    averageQuality: mean(drinks.map((d) => d.quality)), averagePatience: mean(served.map((e) => e.patienceLeft)),
    cleanliness: shift.cleanliness, stockUsed, drinks, experiences,
    moraleDelta: clamp((shift as SimShift).moraleDelta ?? 0, -1, 1),
  };
}
