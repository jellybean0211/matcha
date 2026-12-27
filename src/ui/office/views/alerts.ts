import type { Branch, BusinessState } from '../../../contract';
import { COURSES, DISTRICTS, EMPIRE, MONEY, QUIT_MORALE, STOCK } from '../../../data';
import { canBuySite, hasSystem, homeBranch } from '../../../selectors';
import type { Html } from '../html';
import { bestSite, byDistrict, count, inTrouble, money, nextBranchCost } from '../model';
import { button } from '../parts';

export interface Alert { text: string; detail: string; level: 'red' | 'amber' | 'info'; action?: Html }
export function alertsFor(b: BusinessState): Alert[] {
  const list: Alert[] = [];
  const home = homeBranch(b);
  if (b.cash < 0) {
    const last = b.negativeWeeks >= MONEY.negativeWeeksAllowed - 1;
    list.push({
      level: 'red', text: `Cash is ${money(b.cash)}`,
      detail: `${last ? 'If this week closes below zero' : 'If two weeks in a row close below zero'}, ${b.branches.length > 1 ? 'your newest branch is sold at half its cost' : 'the business closes'}.`,
      action: b.loan ? button('Open the books', { type: 'ui/tab', tab: 'books' }, { small: true }) : button(`Borrow ${money(MONEY.loanMax)}`, { type: 'office/takeLoan', amount: MONEY.loanMax }, { small: true }),
    });
  }
  const course = COURSES[b.courses], pending = b.branches.find((x) => x.status === 'pending');
  if (pending && course && b.reports.at(-1)?.grandOpening === 'failed') list.push({ level: 'red', text: `${pending.name} failed its grand opening`, detail: `Drinks need ${EMPIRE.grandOpeningQuality * 100}% quality. A course for your barista is the surest way.`, action: button(`Course ${money(course.cost)}`, { type: 'office/buyCourse' }, { small: true, disabled: b.cash < course.cost }) });
  const unhappy = hasSystem(b, 'hiring') ? home.staff.filter((s) => s.morale < QUIT_MORALE) : [];
  if (unhappy.length) list.push({ level: 'amber', text: `${unhappy.map((s) => s.name).join(', ')} may quit`, detail: 'More pay, a fuller roster or training lifts morale.', action: button('Staff', { type: 'ui/tab', tab: 'staff', branchId: home.id }, { small: true }) });
  const late = b.orders.filter((o) => o.late && o.branchId === home.id);
  if (late.length) list.push({ level: 'amber', text: `Late: ${late.map((o) => STOCK[o.item].name.toLowerCase()).join(', ')}`, detail: `Now due in week ${Math.max(...late.map((o) => o.arrivesWeek))}.`, action: button('Supply', { type: 'ui/tab', tab: 'supply', branchId: home.id }, { small: true }) });
  const past = b.reports.at(-1)?.shift.totals.turnedAway ?? 0;
  if (past) list.push({ level: 'info', text: `${count(past, 'guest')} found no seat and walked past`, detail: 'More tables let more guests order at once.', action: button('Add seats', { type: 'ui/tab', tab: 'decorate' }, { small: true }) });
  return list;
}
export function troubleByDistrict(b: BusinessState): Alert[] {
  const others = b.branches.filter((x) => x.id !== b.homeBranchId && inTrouble(x) && x.status !== 'pending');
  return byDistrict(others, (x) => x.district, () => true).slice(0, 4).map(({ district, rows }) => {
    const reasons = new Map<string, number>();
    for (const x of rows) reasons.set(reason(x), (reasons.get(reason(x)) ?? 0) + 1);
    const text = [...reasons].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([why, n]) => (rows.length > 1 ? `${n}× ${why}` : why)).join(' ');
    return {
      level: rows.some((x) => x.health === 'red') ? 'red' : 'amber', text: rows.length === 1 ? rows[0].name : `${DISTRICTS[district - 1].name}: ${count(rows.length, 'branch', 'branches')} need help`, detail: text,
      action: button('Look', { type: 'ui/site', district, site: rows[0].site }, { small: true }),
    };
  });
}
const reason = (x: Branch) => (x.status === 'closed' ? x.closedReason ?? 'Closed this week.' : x.healthReason);
/** What the money could do next, besides another cafe. */
export function worthBuying(b: BusinessState): Alert[] {
  const course = COURSES[b.courses];
  return course ? [{ level: 'info', text: `Barista course: ${course.name}`, detail: `${course.detail}. Lifts drinks at every branch.`, action: button(money(course.cost), { type: 'office/buyCourse' }, { small: true, id: 'desk-course', disabled: b.cash < course.cost }) }] : [];
}
export function nextStep(b: BusinessState): Alert | null {
  if (b.branches.length >= EMPIRE.goal) return null;
  const site = bestSite(b), cost = nextBranchCost(b), check = canBuySite(b, site.district, site.site);
  const go = (label: string) => button(label, { type: 'ui/tab', tab: 'city' }, { small: true });
  if (b.branches.length === 1 && b.profitableWeeks < MONEY.profitableWeeksForSecondBranch) {
    return { level: 'info', text: `Second cafe: ${b.profitableWeeks} of ${MONEY.profitableWeeksForSecondBranch} profitable weeks`, detail: `Landlords want proof first. A site then costs ${money(cost)}.` };
  }
  if (check.ok) return { level: 'info', text: `You can afford ${count(Math.floor(b.cash / cost), 'new branch', 'new branches')}`, detail: `${money(cost)} each in ${DISTRICTS[site.district - 1].name}. Keep a few weeks of costs in reserve.`, action: go('See the map') };
  return { level: 'info', text: `Next branch: ${money(cost)}`, detail: check.ok ? '' : b.cash < cost ? `${money(cost - b.cash)} to go.` : check.reason, action: go('See the map') };
}
