import type { ActionResult, Branch, BusinessState, Emit, Equipment, EquipmentKind } from '../../contract';
import { EQUIPMENT } from '../../data';
import { districtMultiplier, fail, hasSystem, OK, policiesFor } from '../../selectors';
import { charge } from './books';
import { accident, roll } from './dice';
import { spoilChilled } from './supply';
import { TUNING } from './tuning';

const T = TUNING.equipment;
export const equipmentCost = (branch: Branch, kind: EquipmentKind, job: 'service' | 'repair'): number => Math.round(EQUIPMENT[kind][job] * districtMultiplier(branch.district));
export const isBroken = (branch: Branch, kind: EquipmentKind): boolean => branch.equipment.some((e) => e.kind === kind && e.broken);
const find = (branch: Branch, kind: EquipmentKind): Equipment => branch.equipment.find((e) => e.kind === kind)!;

export function serviceEquipment(b: BusinessState, branch: Branch, kind: EquipmentKind, emit: Emit): ActionResult {
  const e = find(branch, kind);
  const cost = equipmentCost(branch, kind, 'service');
  if (e.broken) return fail('It is broken. It needs a repair.');
  if (e.condition >= T.serviceTo) return fail('It does not need a service yet.');
  if (b.cash < cost) return fail('Not enough cash.');
  charge(b, 'equipment', cost, branch.id);
  Object.assign(e, { condition: T.serviceTo, lastServiceWeek: b.week });
  emit({ type: 'purchase', what: 'service', id: `${branch.id}:${kind}`, cost });
  return OK;
}
export function repairEquipment(b: BusinessState, branch: Branch, kind: EquipmentKind, emit: Emit): ActionResult {
  const e = find(branch, kind);
  const cost = equipmentCost(branch, kind, 'repair');
  if (!e.broken) return fail('It is not broken.');
  if (b.cash < cost) return fail('Not enough cash.');
  charge(b, 'equipment', cost, branch.id);
  Object.assign(e, { condition: T.repairTo, broken: false, lastServiceWeek: b.week });
  emit({ type: 'purchase', what: 'service', id: `${branch.id}:${kind}`, cost });
  return OK;
}
export function patchEquipment(b: BusinessState, branch: Branch, kind: EquipmentKind, cost: number): void {
  charge(b, 'equipment', cost, branch.id);
  Object.assign(find(branch, kind), { condition: T.patchTo, broken: false });
}
/** Wear for the past week, then services by policy or by the district manager, then breakdowns. */
export function ageEquipment(b: BusinessState, emit: Emit): { branch: Branch; kind: EquipmentKind }[] {
  const failures: { branch: Branch; kind: EquipmentKind }[] = [];
  if (!hasSystem(b, 'equipment')) return failures;
  for (const branch of b.branches) {
    const managed = b.districts[branch.district - 1].manager !== null;
    const service = managed || policiesFor(b, branch.district).autoService;
    for (const e of branch.equipment) {
      if (e.broken) {
        if (e.kind === 'fridge') spoilChilled(b, branch, T.spoilWeekly);
        continue;
      }
      e.condition = Math.max(0, e.condition - T.wear * (0.6 + roll(b) * 0.8) - (e.kind === 'fridge' && b.weather === 'heatwave' ? T.heatwaveFridge : 0));
      if (service && e.condition < T.serviceAt) serviceEquipment(b, branch, e.kind, emit);
      if (e.condition < T.breakBelow && accident(b, (T.breakBelow - e.condition) * T.breakScale)) {
        e.broken = true;
        if (e.kind === 'fridge') spoilChilled(b, branch, T.spoil);
        failures.push({ branch, kind: e.kind });
      }
    }
  }
  return failures;
}
