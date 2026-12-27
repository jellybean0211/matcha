/** The one thing worth saving for next. Shown with its price, so there is always something to fill. */
import type { Action, BusinessState } from '../../contract';
import { COURSES, DISTRICTS, DRINK_IDS, EMPIRE, MONEY, RECIPES, UPGRADES, UPGRADE_IDS } from '../../data';
import { FURNITURE, seatsOf } from '../../floor';
import { branchCost, branchesIn, canBuySite } from '../../selectors';
import { courseArt, districtArt, furnitureArt, upgradeArt } from './art';
import type { Html } from './html';
import { bestSite } from './model';
import { drinkArt } from './parts';
import type { Tab, UiCommand } from './uiState';

export interface Step { id: string; name: string; why: string; art: Html; cost: number; command: Action | UiCommand; tab: Tab; wait?: { have: number; need: number; why: string } }

function course(b: BusinessState): Step | null {
  const c = COURSES[b.courses];
  return c ? { id: `course-${b.courses + 1}`, name: c.name, why: 'Better drinks', art: courseArt(b.courses), cost: c.cost, command: { type: 'office/buyCourse' }, tab: 'staff' } : null;
}
function table(b: BusinessState): Step {
  return { id: `table-${seatsOf(b.layout).length}`, name: FURNITURE['table-two'].name, why: 'More guests', art: furnitureArt('table-two'), cost: FURNITURE['table-two'].cost, command: { type: 'ui/buyPiece', kind: 'table-two' }, tab: 'equipment' };
}
function drink(b: BusinessState): Step | null {
  const id = DRINK_IDS.find((d) => !b.recipes.includes(d) && RECIPES[d].unlockWeek <= b.week && RECIPES[d].unlockCost > 0);
  return id ? { id: `drink-${id}`, name: RECIPES[id].name, why: 'New on the menu', art: drinkArt(id), cost: RECIPES[id].unlockCost, command: { type: 'office/buyRecipe', drink: id }, tab: 'supply' } : null;
}
function tool(b: BusinessState): Step | null {
  const id = [...UPGRADE_IDS].sort((x, y) => UPGRADES[x].cost - UPGRADES[y].cost || (x === 'sieve' ? -1 : 1)).find((u) => !b.upgrades.includes(u));
  return id ? { id: `tool-${id}`, name: UPGRADES[id].name, why: UPGRADES[id].effect, art: upgradeArt(id), cost: UPGRADES[id].cost, command: { type: 'office/buyUpgrade', upgrade: id }, tab: 'equipment' } : null;
}
function cafe(b: BusinessState): Step | null {
  const n = b.branches.length, site = bestSite(b), cost = branchCost(site.district), check = canBuySite(b, site.district, site.site);
  if (n >= EMPIRE.goal) return null;
  const proof = n === 1 && b.profitableWeeks < MONEY.profitableWeeksForSecondBranch;
  if (!proof && !check.ok && b.cash >= cost) return null;
  return {
    id: `cafe-${n + 1}`, name: `Cafe ${n + 1}`, why: `${DISTRICTS[site.district - 1].name} ${site.site + 1}`, art: districtArt(site.district, 3, Math.min(3, branchesIn(b, site.district).length)), cost, tab: 'city',
    command: { type: 'office/buyBranch', ...site }, wait: proof ? { have: b.profitableWeeks, need: MONEY.profitableWeeksForSecondBranch, why: 'The landlord wants two weeks with a profit' } : undefined,
  };
}
export function nextStep(b: BusinessState): Step | null {
  const n = b.branches.length;
  if (n === 1) {
    if (b.courses < 1) return course(b);
    if (seatsOf(b.layout).length < 8) return table(b);
    if (!b.upgrades.includes('sieve')) return tool(b);
    if (!b.recipes.includes('hojicha-latte')) return drink(b);
    return cafe(b) ?? tool(b);
  }
  const extra = n > b.courses * 3 ? course(b) : n >= 3 && b.recipes.length < n ? drink(b) : n >= 5 && b.upgrades.length < n / 2 ? tool(b) : null;
  return extra ?? cafe(b) ?? course(b) ?? drink(b) ?? tool(b);
}
