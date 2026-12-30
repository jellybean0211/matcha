/** Every action the boss can take. Work already under way in the cafe keeps this morning's setup. */
import type { ActionResult, BusinessAction, BusinessState, Emit, GameState, Policies } from '../../contract';
import { BARISTA, COURSES, HELP, RECIPES, SUPPLIERS, TOOL_LIFT, UPGRADES } from '../../data';
import { DECOR } from '../../floor';
import { arrivalWeek, canBuyCourse, canBuyPerk, canBuyRecipe, canBuyUpgrade, canHelpBranch, clamp, districtMultiplier, fail, findBranch, formatMoney, hasSystem, helpCost, matchaStockId, OK, perkCost, policiesFor, stockOnHand, unitPrice, weeklyUse } from '../../selectors';
import { charge, spendCapital } from './books';
import { takeChance } from './chances';
import { resolveInbox } from './decisions';
import { buyBranch, goHome, fireManager, hireManager, sellBranch } from './empire';
import { repairEquipment, serviceEquipment } from './equipment';
import { buyBackShares, repayLoan, sellShares, takeLoan } from './finance';
import { moveItem, placeItem, returnItem, sellItem, setAvatar, setFloor, setWall, upgradeItem } from './room';
import { refreshHealth } from './health';
import { applyPay, fire, hire, promote, raise } from './labor';
import { replyReview } from './reviews';
import { gradeSwapCost, placeOrder, signContract, starterPack, swapGrade } from './supply';
import { fillJar, openJar } from './till';
import { TUNING } from './tuning';

type OfficeAction = Exclude<BusinessAction, { type: 'office/startShift' }>;

const HIRING_FIELDS: readonly (keyof Policies)[] = ['pay', 'training', 'roster'];
function setPolicy(b: BusinessState, district: number | null, patch: Partial<Policies> | null): ActionResult {
  const target = district === null ? null : b.districts[district - 1];
  if (target === undefined || (patch === null && district === null)) return fail('There is no such district.');
  if (district !== null && !hasSystem(b, 'policies')) return fail('District rules need 2 branches.');
  for (const key of Object.keys(patch ?? {}) as (keyof Policies)[]) {
    if (HIRING_FIELDS.includes(key) && !hasSystem(b, 'hiring')) return fail('You can change this from week 3.');
    if (key === 'supplier' && !hasSystem(b, 'suppliers')) return fail('You can choose suppliers from week 5.');
    if (key === 'reviewReply' && !hasSystem(b, 'review-replies')) return fail('You can change this from week 2.');
  }
  const before = b.districts.map((d) => policiesFor(b, d.id));
  const oldCompany = b.policies, oldOverride = target?.policyOverride ?? null;
  if (target) target.policyOverride = patch === null ? null : { ...target.policyOverride, ...patch };
  else b.policies = { ...b.policies, ...patch };

  // Without a swap, a new matcha grade would empty the menu for two weeks.
  const swaps = b.branches.filter((x) => {
    const grade = matchaStockId(policiesFor(b, x.district));
    return grade !== matchaStockId(before[x.district - 1]) && stockOnHand(x, grade, b.week) < weeklyUse(b, x, grade);
  });
  const cost = swaps.reduce((s, x) => s + gradeSwapCost(b, x, matchaStockId(policiesFor(b, x.district))), 0);
  if (cost > 0 && cost > b.cash) {
    b.policies = oldCompany;
    if (target) target.policyOverride = oldOverride;
    return fail(`Swapping the tins costs ${formatMoney(Math.ceil(cost))}.`);
  }
  for (const x of swaps) swapGrade(b, x, matchaStockId(policiesFor(b, x.district)));
  applyPay(b, before);
  return OK;
}
/** What was bought shows at once. The next shifts confirm it. */
function liftQuality(b: BusinessState, by: number): void {
  b.qualityHistory = b.qualityHistory.map((q) => Math.min(1, q + by));
  b.houseStandard = Math.min(1, b.houseStandard + by);
}
function orderStock(b: BusinessState, a: Extract<OfficeAction, { type: 'office/orderStock' }>, emit: Emit): ActionResult {
  const branch = findBranch(b, a.branchId);
  if (!branch) return fail('You do not own this branch.');
  if (!Number.isInteger(a.qty) || a.qty <= 0) return fail('Order at least one serving.');
  if (a.supplier !== b.policies.supplier && !hasSystem(b, 'suppliers')) return fail(`Only ${SUPPLIERS[b.policies.supplier].name} delivers here until week 5.`);
  const cost = a.qty * unitPrice(b, branch, a.item, a.supplier, a.emergency);
  if (b.cash < cost) return fail('Not enough cash.');
  placeOrder(b, branch, a.item, a.qty, a.supplier, a.emergency, emit);
  emit({ type: 'purchase', what: 'stock', id: `${branch.id}:${a.item}:${arrivalWeek(b.week, a.item, a.emergency)}`, cost });
  return OK;
}

export function act(state: GameState, action: OfficeAction, emit: Emit): ActionResult {
  const b = state.business;
  if (action.type === 'office/closeReport') {
    if (state.phase !== 'report') return fail('There is no report open.');
    state.phase = 'office';
    return OK;
  }
  if (action.type === 'office/continueAfterEnding') {
    if (state.phase !== 'ending') return fail('The ending is not showing.');
    b.endingSeen = true;
    state.phase = 'office';
    return OK;
  }
  if (state.phase !== 'office' && state.phase !== 'shift' && state.phase !== 'report') return fail('You cannot do that now.');
  const result = apply(state, action, emit);
  if (result.ok) refreshHealth(b);
  return result;
}
function apply(state: GameState, action: Exclude<OfficeAction, { type: 'office/closeReport' | 'office/continueAfterEnding' }>, emit: Emit): ActionResult {
  const b = state.business;
  const branch = 'branchId' in action ? findBranch(b, action.branchId) : undefined;
  if ('branchId' in action && !branch) return fail('You do not own this branch.');
  switch (action.type) {
    case 'office/placeItem': return placeItem(b, action, emit);
    case 'office/moveItem': return moveItem(b, action);
    case 'office/sellItem': return sellItem(b, action.itemId, emit);
    case 'office/upgradeItem': return upgradeItem(b, action.itemId, emit);
    case 'office/returnItem': return returnItem(b, action.itemId, emit);
    case 'office/setFloor': return setFloor(b, action.floor, emit);
    case 'office/setWall': return setWall(b, action.wall, emit);
    case 'office/setAvatar': return setAvatar(b, action.look);
    case 'office/chooseBranch':
      if (branch!.status === 'closed') return fail('This branch is closed this week.');
      if (state.phase === 'shift') {
        if (action.branchId === b.homeBranchId) delete b.nextHomeId;
        else b.nextHomeId = action.branchId;
      } else goHome(b, action.branchId);
      return OK;
    case 'office/buyUpgrade': {
      const allowed = canBuyUpgrade(b, action.upgrade);
      if (!allowed.ok) return allowed;
      spendCapital(b, 'equipment', UPGRADES[action.upgrade].cost);
      b.upgrades.push(action.upgrade);
      liftQuality(b, TOOL_LIFT[action.upgrade] ?? 0);
      emit({ type: 'purchase', what: 'upgrade', id: action.upgrade, cost: UPGRADES[action.upgrade].cost });
      return OK;
    }
    case 'office/sellUpgrade':
      if (!b.upgrades.includes(action.upgrade)) return fail('You do not own this.');
      b.upgrades = b.upgrades.filter((u) => u !== action.upgrade);
      spendCapital(b, 'equipment', -UPGRADES[action.upgrade].cost * DECOR.resale);
      return OK;
    case 'office/buyRecipe': {
      const allowed = canBuyRecipe(b, action.drink);
      if (!allowed.ok) return allowed;
      spendCapital(b, 'menu', RECIPES[action.drink].unlockCost);
      b.recipes.push(action.drink);
      starterPack(b, action.drink);
      emit({ type: 'purchase', what: 'recipe', id: action.drink, cost: RECIPES[action.drink].unlockCost });
      return OK;
    }
    case 'office/buyCourse': {
      const allowed = canBuyCourse(b);
      if (!allowed.ok) return allowed;
      const { cost } = COURSES[b.courses];
      spendCapital(b, 'menu', cost);
      b.courses++;
      liftQuality(b, BARISTA.lift);
      emit({ type: 'purchase', what: 'course', id: `course-${b.courses}`, cost });
      return OK;
    }
    case 'office/buyBranch': return buyBranch(state, action.district, action.site, emit);
    case 'office/greet': {
      const { till } = b;
      if (!till || !state.shift?.customers.some((c) => c.id === action.customerId && c.stage !== 'gone')) return fail('They already left.');
      if (till.greeted.includes(action.customerId)) return fail('You already said hi.');
      till.greeted.push(action.customerId);
      emit({ type: 'greeted', customerId: action.customerId });
      fillJar(b, 1, emit);
      return OK;
    }
    case 'office/openJar': return openJar(b, emit);
    case 'office/buyPerk': {
      const allowed = canBuyPerk(b, action.district), d = b.districts[action.district - 1], cost = perkCost(b, action.district);
      if (!allowed.ok) return allowed;
      spendCapital(b, 'equipment', cost);
      d.perks = (d.perks ?? 0) + 1;
      emit({ type: 'purchase', what: 'perk', id: `${d.id}:${d.perks}`, cost });
      return OK;
    }
    case 'office/takeChance': return takeChance(b, action.choice, emit);
    case 'office/helpBranch': {
      const allowed = canHelpBranch(b, branch!);
      if (!allowed.ok) return allowed;
      charge(b, 'training', helpCost(branch!), branch!.id);
      for (const s of branch!.staff) Object.assign(s, { absent: false, skill: Math.min(TUNING.skill.cap, s.skill + HELP.skill), morale: clamp(s.morale + HELP.morale) });
      branch!.cleanliness = Math.max(branch!.cleanliness, 0.95);
      branch!.rating = Math.min(5, branch!.rating + HELP.stars);
      branch!.helpedWeek = b.week;
      emit({ type: 'purchase', what: 'help', id: branch!.id, cost: helpCost(branch!) });
      return OK;
    }
    case 'office/sellBranch':
      if (state.shift?.setup.branchId === action.branchId) return fail('It is open right now. Sell it after closing.');
      return sellBranch(b, action.branchId, emit);
    case 'office/takeLoan': return takeLoan(b, action.amount);
    case 'office/repayLoan': return repayLoan(b);
    case 'office/sellShares': return sellShares(b);
    case 'office/buyBackShares': return buyBackShares(b);
    case 'office/hire': return hire(b, action.applicantId, action.branchId, action.role, emit);
    case 'office/fire': return fire(b, action.branchId, action.staffId);
    case 'office/promote': return promote(b, action.branchId, action.staffId, emit);
    case 'office/raise': return raise(b, action.branchId, action.staffId, emit);
    case 'office/setPolicy': return setPolicy(b, action.district, action.patch);
    case 'office/hireManager': return hireManager(b, action.district, emit);
    case 'office/fireManager': return fireManager(b, action.district);
    case 'office/orderStock': return orderStock(b, action, emit);
    case 'office/signContract': return signContract(b, action.supplier, action.item, action.bulk);
    case 'office/serviceEquipment': return serviceEquipment(b, branch!, action.kind, emit);
    case 'office/repairEquipment': return repairEquipment(b, branch!, action.kind, emit);
    case 'office/replyReview': return replyReview(b, action.reviewId, action.reply, emit);
    case 'office/resolveInbox': return resolveInbox(b, action.itemId, action.choiceId, emit);
  }
}
