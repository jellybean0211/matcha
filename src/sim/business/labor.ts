import type { ActionResult, Applicant, Branch, BusinessState, Emit, Policies, Staff, StaffRole } from '../../contract';
import { MONEY, PAY, PROMOTION, QUIT_MORALE, RAISE, ROLES, ROSTER, SETTLE_WEEKS, STAFF_LEVELS } from '../../data';
import { randomName, newColleague } from '../../looks';
import { pick } from '../../rng';
import { clamp, districtMultiplier, fail, findBranch, hasSystem, homeBranch, OK, policiesFor, wageFor } from '../../selectors';
import { charge } from './books';
import { accident, roll, spread } from './dice';
import { createStaff, newId } from './factory';
import { TUNING } from './tuning';

const T = TUNING.morale;
export const mult = (branch: Branch): number => districtMultiplier(branch.district);

/** Skill that reaches the cup: tired, unhappy and new people make worse drinks. An empty role counts as a clumsy helper. */
export function effectiveSkill(branch: Branch, week: number): number {
  const parts = ROLES.map((role) => {
    const s = branch.staff.find((x) => x.role === role && !x.absent);
    if (!s) return TUNING.missing.skill;
    return s.skill * (0.7 + 0.3 * Math.min(1, s.morale / T.comfortable)) * (s.settledWeek > week ? TUNING.skill.unsettled : 1);
  });
  return parts.reduce((a, v) => a + v, 0) / parts.length;
}
const mean = (values: number[], empty: number) => (values.length ? values.reduce((a, v) => a + v, 0) / values.length : empty);
export const averageMorale = (branch: Branch): number => mean(branch.staff.map((s) => s.morale), 0.5);
export const averageSpeed = (branch: Branch): number => mean(branch.staff.filter((s) => !s.absent).map((s) => s.speed), 0.4);
export const wageBill = (branch: Branch, p: Policies): number => branch.staff.reduce((s, x) => s + x.wage, 0) * ROSTER[p.roster].wageFactor;
export const trainingBill = (branch: Branch, p: Policies): number => (p.training ? MONEY.trainingPerPerson * mult(branch) * branch.staff.length : 0);
export const lift = (s: Staff, by: number): void => { s.morale = clamp(s.morale + by); };
export const liftAll = (branch: Branch, by: number): void => branch.staff.forEach((s) => lift(s, by));

function moraleTarget(b: BusinessState, branch: Branch, p: Policies): number {
  return T.base + (p.pay === 'below' ? T.below : p.pay === 'above' ? T.above : 0) + (p.roster === 'lean' ? T.lean : p.roster === 'full' ? T.full : 0)
    + (b.districts[branch.district - 1].manager ? T.manager : 0) + (p.training ? T.training : 0) - (branch.staff.length < ROLES.length ? 0.05 : 0);
}
const quitReason = (p: Policies): string => (p.pay === 'below' ? 'The pay was below market.' : p.roster === 'lean' ? 'The shifts were too thin.' : 'They were unhappy.');

export interface Quit { staff: Staff; branch: Branch; why: string }
/** One week of morale, learning, sick days and resignations. Returns who left. */
export function closeStaffWeek(b: BusinessState, homeMorale: number, emit: Emit): Quit[] {
  const quits: Quit[] = [];
  const canQuit = hasSystem(b, 'hiring');
  for (const branch of b.branches) {
    if (branch.status === 'pending' && branch.id !== b.homeBranchId) continue;
    const p = policiesFor(b, branch.district);
    const target = moraleTarget(b, branch, p);
    if (branch.id === b.homeBranchId) liftAll(branch, homeMorale);
    for (const s of [...branch.staff]) {
      s.morale = clamp(s.morale + (target - s.morale) * T.speed + spread(b, T.noise));
      if (s.skill < TUNING.skill.practiceCap) s.skill += TUNING.skill.practice;
      if (p.training) s.skill = Math.min(TUNING.skill.cap, s.skill + TUNING.skill.training * (1 - s.skill) * 2);
      s.absent = false;
      if (canQuit && s.morale < QUIT_MORALE && roll(b) < (b.overrides.quitChance ?? TUNING.quitChance)) {
        const why = quitReason(p);
        branch.staff = branch.staff.filter((x) => x.id !== s.id);
        quits.push({ staff: s, branch, why });
        emit({ type: 'staffQuit', staffId: s.id, name: s.name, branchId: branch.id, why });
      } else if (canQuit && accident(b, TUNING.sickBase + Math.max(0, 0.6 - s.morale) * TUNING.sickPerLowMorale)) s.absent = true;
    }
  }
  return quits;
}

const NOTES = {
  high: ['Whisked for a tea school. Folds towels at parties.', 'Ran a noodle bar alone for a year. Nothing scares them.', 'Has opinions about water. Good ones.'],
  middle: ['Worked at a bakery. Up at four anyway.', 'Calm with angry customers. Has three younger brothers.', 'Quick, a bit clumsy, says sorry to cups.', 'Remembers names, forgets umbrellas.', 'Left a call centre. Will never leave a person on hold again.'],
  low: ['No experience, very good shoes.', 'Thinks matcha is a type of match. Willing to learn.', 'Wrote "fast learner" twice.', 'Their mother called to recommend them.'],
};
/** Three people on one desk never share a haircut. */
const HAIR_TURNS: Applicant['look']['hair'][] = ['side-part', 'curly', 'short', 'ponytail', 'long', 'bun'];
function createApplicant(b: BusinessState): Applicant {
  const home = homeBranch(b);
  const p = policiesFor(b, home.district);
  const rand = () => roll(b);
  const skill = clamp(0.36 + rand() * 0.36 + (p.pay === 'above' ? 0.08 : p.pay === 'below' ? -0.06 : 0));
  return {
    id: newId(b, 'a'), ...newColleague(rand), skill, speed: 0.4 + rand() * 0.45,
    wage: Math.round(wageFor(home.district, p) * (0.9 + skill * 0.2)), note: pick(NOTES[skill > 0.62 ? 'high' : skill > 0.47 ? 'middle' : 'low'], rand()), expiresWeek: b.week + 2,
  };
}
export function refreshApplicants(b: BusinessState): void {
  if (!hasSystem(b, 'hiring')) return;
  b.applicants = b.applicants.filter((a) => a.expiresWeek > b.week);
  const vacancies = b.branches.reduce((n, x) => n + ROLES.length - x.staff.length, 0);
  const wanted = Math.min(8, (b.policies.pay === 'below' ? 1 : b.policies.pay === 'above' ? 4 : 3) + Math.min(3, vacancies));
  while (b.applicants.length < wanted) {
    const made = createApplicant(b), seen = b.applicants.map((a) => `${a.look.hair}${a.look.hat}`), next = seen.includes(`${made.look.hair}${made.look.hat}`) ? { ...made, look: { ...made.look, hair: HAIR_TURNS.find((x) => !seen.includes(`${x}${made.look.hat}`)) ?? made.look.hair } } : made, said = b.applicants.map((a) => a.note), fresh = Object.values(NOTES).flat().filter((n) => !said.includes(n));
    // Two people with the same line look like one person twice.
    b.applicants.push(said.includes(next.note) ? { ...next, note: fresh[next.id.length % fresh.length] } : next);
  }
}
const vacantRoles = (branch: Branch): StaffRole[] => ROLES.filter((r) => !branch.staff.some((s) => s.role === r));

export function hire(b: BusinessState, applicantId: string, branchId: string, role: StaffRole, emit: Emit): ActionResult {
  const branch = findBranch(b, branchId);
  const a = b.applicants.find((x) => x.id === applicantId);
  if (!hasSystem(b, 'hiring')) return fail('You can hire from week 3.');
  if (!branch || !a) return fail('This applicant has gone.');
  if (!vacantRoles(branch).includes(role)) return fail('Somebody already has this role.');
  const cost = hireFee(branch);
  if (b.cash < cost) return fail('Not enough cash.');
  charge(b, 'training', cost, branch.id);
  branch.staff.push({
    id: newId(b, 's'), name: a.name, look: a.look, role, skill: a.skill, speed: a.speed, morale: 0.72, wage: Math.round(a.wage * (mult(branch) / mult(homeBranch(b)))),
    hiredWeek: b.week, settledWeek: b.week + SETTLE_WEEKS, absent: false,
  });
  b.applicants = b.applicants.filter((x) => x.id !== a.id);
  emit({ type: 'staffHired', staffId: branch.staff.at(-1)!.id, branchId });
  return OK;
}
export function fire(b: BusinessState, branchId: string, staffId: string): ActionResult {
  const branch = findBranch(b, branchId);
  const s = branch?.staff.find((x) => x.id === staffId);
  if (!hasSystem(b, 'hiring')) return fail('You can change the team from week 3.');
  if (!branch || !s) return fail('This person does not work here.');
  charge(b, 'wages', s.wage, branch.id);
  branch.staff = branch.staff.filter((x) => x.id !== staffId);
  liftAll(branch, -0.06);
  return OK;
}
export const hireFee = (branch: Branch): number => Math.round(TUNING.hireCost * mult(branch));
export const levelOf = (s: Staff): number => s.level ?? 1;
export const promotionFee = (branch: Branch, s: Staff): number => Math.round(PROMOTION.fee * levelOf(s) * mult(branch));
export function canPromote(b: BusinessState, branch: Branch, s: Staff): ActionResult {
  if (!hasSystem(b, 'hiring')) return fail('You can change the team from week 3.');
  if (levelOf(s) >= STAFF_LEVELS.length) return fail('Already at the top.');
  if (s.settledWeek > b.week) return fail('Still settling in.');
  return b.cash < promotionFee(branch, s) ? fail('Not enough cash.') : OK;
}
export function canRaise(b: BusinessState, s: Staff): ActionResult {
  if (!hasSystem(b, 'hiring')) return fail('You can change the team from week 3.');
  return s.morale >= RAISE.enough ? fail('Could not be happier.') : OK;
}
const memberOf = (b: BusinessState, branchId: string, staffId: string) => {
  const branch = findBranch(b, branchId), s = branch?.staff.find((x) => x.id === staffId);
  return branch && s ? { branch, s } : null;
};
export function promote(b: BusinessState, branchId: string, staffId: string, emit: Emit): ActionResult {
  const found = memberOf(b, branchId, staffId);
  if (!found) return fail('This person does not work here.');
  const { branch, s } = found, allowed = canPromote(b, branch, s);
  if (!allowed.ok) return allowed;
  charge(b, 'training', promotionFee(branch, s), branch.id);
  s.level = levelOf(s) + 1;
  s.wage = Math.round(s.wage * PROMOTION.wage);
  s.skill = clamp(s.skill + PROMOTION.skill);
  s.speed = clamp(s.speed + PROMOTION.speed);
  lift(s, PROMOTION.morale);
  emit({ type: 'staffCheered', branchId, role: s.role, big: true });
  return OK;
}
export function raise(b: BusinessState, branchId: string, staffId: string, emit: Emit): ActionResult {
  const s = memberOf(b, branchId, staffId)?.s;
  if (!s) return fail('This person does not work here.');
  const allowed = canRaise(b, s);
  if (!allowed.ok) return allowed;
  s.wage = Math.round(s.wage * RAISE.wage);
  lift(s, RAISE.morale);
  emit({ type: 'staffCheered', branchId, role: s.role, big: false });
  emit({ type: 'purchase', what: 'raise', id: s.name, cost: 0 });
  return OK;
}
/** Fills empty roles by policy. Nobody hand-picks these people, so they start at lower skill. */
export function runAutoHire(b: BusinessState, emit: Emit): void {
  if (!hasSystem(b, 'hiring')) return;
  for (const branch of b.branches) {
    const p = policiesFor(b, branch.district);
    if (!p.autoHire) continue;
    for (const role of vacantRoles(branch)) {
      const s = createStaff(b, branch.district, role, b.week, 0.4 + roll(b) * 0.2 + (p.pay === 'above' ? 0.06 : p.pay === 'below' ? -0.05 : 0));
      Object.assign(s, { wage: wageFor(branch.district, p), settledWeek: b.week + SETTLE_WEEKS });
      branch.staff.push(s);
      charge(b, 'training', hireFee(branch), branch.id);
      emit({ type: 'staffHired', staffId: s.id, branchId: branch.id });
    }
  }
}
/** A pay change moves everybody's wage by the same share, so personal raises survive it. */
export function applyPay(b: BusinessState, before: Policies[]): void {
  for (const branch of b.branches) {
    const from = PAY[before[branch.district - 1].pay].factor, to = PAY[policiesFor(b, branch.district).pay].factor;
    if (from !== to) for (const s of branch.staff) s.wage = Math.round((s.wage * to) / from);
  }
}
