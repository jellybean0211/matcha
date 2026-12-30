import type { ActionResult, Branch, BusinessState, DistrictState, Emit, GameState } from '../../contract';
import { DISTRICTS, EMPIRE, MONEY, RECIPES, SYSTEM_UNLOCKS, WAREHOUSE } from '../../data';
import { averageSkill, branchCapex, branchesIn, branchQuality, canBuySite, fail, findBranch, hasSystem, newestBranch, OK } from '../../selectors';
import { FLOORS, STYLES, WALLS } from '../../floor';
import { spendCapital } from './books';
import { createBranch } from './factory';
import { roll } from './dice';
import { refreshRating } from './reviews';
import { openingStock } from './supply';
import { randomName } from '../../looks';

/** Systems never lock again, even after a branch is sold. */
export function unlockSystems(b: BusinessState, emit: Emit): void {
  for (const s of SYSTEM_UNLOCKS) {
    if (hasSystem(b, s.system) || !((s.week && b.week >= s.week) || (s.branches && b.branches.length >= s.branches))) continue;
    b.systems.push(s.system);
    emit({ type: 'systemUnlocked', system: s.system });
  }
  if (b.branches.length >= WAREHOUSE.minBranches) b.warehouse = true;
  for (const r of Object.values(RECIPES)) if (r.unlockCost === 0 && b.week >= r.unlockWeek && !b.recipes.includes(r.id)) b.recipes.push(r.id);
}
function reachMilestones(b: BusinessState, emit: Emit): void {
  for (const m of EMPIRE.milestones) {
    if (b.branches.length < m || b.milestones.includes(m)) continue;
    b.milestones.push(m);
    emit({ type: 'milestone', branches: m });
  }
}
function refreshDistricts(b: BusinessState, emit: Emit): void {
  b.districts.forEach((d, i) => {
    const owned = branchesIn(b, d.id).length;
    const previousFull = i === 0 || branchesIn(b, d.id - 1).filter((x) => x.status !== 'pending').length === EMPIRE.sitesPerDistrict;
    if (d.status === 'locked' && previousFull) {
      d.status = 'available';
      emit({ type: 'districtUnlocked', district: d.id });
    } else if (d.status === 'available' && !previousFull && owned === 0) d.status = 'locked';
    else if (d.status === 'pending' && owned === 0) d.status = previousFull ? 'available' : 'locked';
  });
}
/** Every cafe keeps its own floor and walls. Finishes that cost money come along. */
export function goHome(b: BusinessState, id: string): void {
  const next = findBranch(b, id), old = findBranch(b, b.homeBranchId), { floor, wall } = b.layout;
  if (!next || id === b.homeBranchId) return;
  if (old) old.style = { floor, wall };
  const style = next.style ?? STYLES[(next.serial - 1) % STYLES.length];
  b.layout = { ...b.layout, floor: FLOORS[floor].cost ? floor : style.floor, wall: WALLS[wall].cost ? wall : style.wall };
  b.homeBranchId = id;
}
export function buyBranch(state: GameState, district: number, site: number, emit: Emit): ActionResult {
  const b = state.business;
  const allowed = canBuySite(b, district, site);
  if (!allowed.ok) return allowed;
  const d = b.districts[district - 1];
  const branch = createBranch(b, district, site, b.week, newestBranch(b).serial + 1);
  // Your name goes ahead of you.
  branch.rating = Math.max(branch.rating, b.rating);
  for (const [line, cost] of branchCapex(branch.cost)) spendCapital(b, line, cost);
  branch.drinkQuality = branchQuality(b.houseStandard, averageSkill(branch));
  b.branches.push(branch);
  if (d.status === 'available') {
    d.status = 'pending';
    branch.status = 'pending';
    branch.healthReason = 'Waiting for its grand opening.';
    branch.health = 'amber';
    // During a week the barista stays put. pickHome sends them to the pending cafe when it closes.
    if (state.phase !== 'shift') goHome(b, branch.id);
  }
  openingStock(b, branch);
  emit({ type: 'purchase', what: 'branch', id: branch.id, cost: branch.cost });
  emit({ type: 'branchOpened', branchId: branch.id, count: b.branches.length });
  unlockSystems(b, emit);
  reachMilestones(b, emit);
  refreshDistricts(b, emit);
  refreshRating(b);
  if (b.branches.length >= EMPIRE.goal && !b.endingSeen) {
    state.phase = 'ending';
    emit({ type: 'ending' });
  }
  return OK;
}
export function removeBranch(b: BusinessState, branch: Branch, forced: boolean, emit: Emit): void {
  const refund = branch.cost * MONEY.forcedSaleShare;
  for (const [line, cost] of branchCapex(refund)) spendCapital(b, line, -cost);
  b.branches = b.branches.filter((x) => x.id !== branch.id);
  b.orders = b.orders.filter((o) => o.branchId !== branch.id);
  b.inbox = b.inbox.filter((i) => i.branchId !== branch.id);
  b.events = b.events.filter((e) => e.branchId !== branch.id);
  if (b.rival) b.rival.cafes = b.rival.cafes.filter((c) => c.district !== branch.district || c.site !== branch.site);
  if (b.homeBranchId === branch.id) goHome(b, (b.branches.find((x) => x.status === 'open') ?? b.branches[0]).id);
  const d = b.districts[branch.district - 1];
  if (!branchesIn(b, d.id).length) d.manager = null;
  refreshDistricts(b, emit);
  refreshRating(b);
  emit({ type: 'branchSold', branchId: branch.id, forced, refund });
}
export function sellBranch(b: BusinessState, id: string, emit: Emit): ActionResult {
  const branch = findBranch(b, id);
  if (!branch) return fail('You do not own this branch.');
  if (b.branches.length === 1) return fail('This is your only cafe.');
  removeBranch(b, branch, false, emit);
  return OK;
}
export function judgeOpening(b: BusinessState, branch: Branch, quality: number, emit: Emit): 'passed' | 'failed' {
  const d: DistrictState = b.districts[branch.district - 1];
  const passed = quality >= EMPIRE.grandOpeningQuality;
  d.attempts++;
  if (passed) {
    d.status = 'open';
    branch.status = 'open';
    branch.openedWeek = b.week;
  }
  emit({ type: 'grandOpening', district: d.id, passed, quality });
  return passed ? 'passed' : 'failed';
}
export function hireManager(b: BusinessState, district: number, emit: Emit): ActionResult {
  const d = b.districts[district - 1];
  if (!hasSystem(b, 'district-managers')) return fail('District managers join from 5 branches.');
  if (!d || !branchesIn(b, district).length) return fail(`You have no branch in ${DISTRICTS[district - 1]?.name ?? 'this district'}.`);
  if (d.manager) return fail('This district already has a manager.');
  d.manager = randomName(() => roll(b));
  emit({ type: 'purchase', what: 'manager', id: `district-${district}`, cost: 0 });
  return OK;
}
export function fireManager(b: BusinessState, district: number): ActionResult {
  const d = b.districts[district - 1];
  if (!d?.manager) return fail('There is no manager here.');
  d.manager = null;
  return OK;
}
/** The camera and the best barista go where a grand opening is due, else they stay unless that cafe is shut. */
export function pickHome(b: BusinessState): void {
  if (b.nextHomeId && findBranch(b, b.nextHomeId)?.status !== 'closed') goHome(b, b.nextHomeId);
  delete b.nextHomeId;
  const pending = b.branches.find((x) => x.status === 'pending');
  const home = pending ?? (findBranch(b, b.homeBranchId)?.status === 'closed' ? b.branches.find((x) => x.status === 'open') : undefined);
  if (home) goHome(b, home.id);
}
