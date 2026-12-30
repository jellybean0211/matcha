/** The one thing worth saving for next. Shown with its price, so there is always something to fill. */
import type { Action, BusinessState, FloorId, WallId } from '../../contract';
import { COURSES, DISTRICTS, DRINK_IDS, EMPIRE, MONEY, PERK, PERKS, RECIPES, UPGRADES, UPGRADE_IDS } from '../../data';
import { ambienceOf, DECOR, FLOORS, FURNITURE, FURNITURE_KINDS, seatsOf, WALLS } from '../../floor';
import { branchCost, branchesIn, canBuySite, perkCost } from '../../selectors';
import { courseArt, districtArt, furnitureArt, perkArt, surfaceArt, upgradeArt } from './art';
import type { Html } from './html';
import { bestSite, money } from './model';
import { drinkArt } from './parts';
import type { Tab, UiCommand } from './uiState';

export interface Step { id: string; /** On the button, before the price. */ verb: string; name: string; why: string; art: Html; cost: number; command: Action | UiCommand; tab: Tab; seats?: boolean; wait?: { have: number; need: number; why: string; label: string } }

function course(b: BusinessState): Step | null {
  const c = COURSES[b.courses];
  return c ? { id: `course-${b.courses + 1}`, verb: 'Learn', name: c.name, why: 'Better drinks', art: courseArt(b.courses), cost: c.cost, command: { type: 'office/buyCourse' }, tab: 'staff' } : null;
}
function table(b: BusinessState): Step {
  return { id: `table-${seatsOf(b.layout).length}`, verb: 'Buy', name: FURNITURE['table-two'].name, why: 'More guests', art: furnitureArt('table-two'), cost: FURNITURE['table-two'].cost, command: { type: 'ui/buyPiece', kind: 'table-two' }, tab: 'shop' };
}
function drink(b: BusinessState): Step | null {
  const id = DRINK_IDS.find((d) => !b.recipes.includes(d) && RECIPES[d].unlockWeek <= b.week && RECIPES[d].unlockCost > 0);
  return id ? { id: `drink-${id}`, verb: 'Learn', name: RECIPES[id].name, why: `${money(RECIPES[id].price)} a cup`, art: drinkArt(id), cost: RECIPES[id].unlockCost, command: { type: 'office/buyRecipe', drink: id }, tab: 'menu' } : null;
}
function tool(b: BusinessState): Step | null {
  const id = [...UPGRADE_IDS].sort((x, y) => UPGRADES[x].cost - UPGRADES[y].cost || (x === 'sieve' ? -1 : 1)).find((u) => !b.upgrades.includes(u));
  return id ? { id: `tool-${id}`, verb: 'Buy', name: UPGRADES[id].name, why: UPGRADES[id].effect, art: upgradeArt(id), cost: UPGRADES[id].cost, command: { type: 'office/buyUpgrade', upgrade: id }, tab: 'shop' } : null;
}
function cafe(b: BusinessState): Step | null {
  const n = b.branches.length, site = bestSite(b), cost = branchCost(site.district), check = canBuySite(b, site.district, site.site);
  if (n >= EMPIRE.goal) return null;
  const proof = n === 1 && b.profitableWeeks < MONEY.profitableWeeksForSecondBranch;
  const opening = !check.ok && b.cash >= cost && b.districts.some((d) => d.status === 'pending');
  if (!proof && !opening && !check.ok && b.cash >= cost) return null;
  return {
    id: `cafe-${n + 1}`, verb: 'Open', name: `Cafe ${n + 1}`, why: `${DISTRICTS[site.district - 1].name} ${site.site + 1}`, art: districtArt(site.district, 3, Math.min(3, branchesIn(b, site.district).length)), cost, tab: 'city',
    command: { type: 'office/buyBranch', ...site }, wait: opening ? { have: 0, need: 1, why: 'The other sites open after a good grand opening', label: 'Grand opening first' } : proof ? { have: b.profitableWeeks, need: MONEY.profitableWeeksForSecondBranch, why: 'The landlord wants two weeks with a profit', label: `${MONEY.profitableWeeksForSecondBranch} weeks with a profit` } : undefined,
  };
}
/** Costs at most this share of the big step, so it never sets the plan back by much. It stays the same until it is bought. */
const TREAT_SHARE = 0.45, MOST_SEATS = 14;
export function smallStep(b: BusinessState, step: Step): Step | null {
  // While the goal waits for something else than money, all of it may go into the cafe.
  const limit = step.wait ? b.cash : step.cost * TREAT_SHARE, has = (k: string) => b.layout.items.some((i) => i.kind === k), seats = seatsOf(b.layout).length;
  const pieces = FURNITURE_KINDS.filter((k) => (FURNITURE[k].seats.length ? k !== 'table-one' && seats < MOST_SEATS : !has(k))).map((kind): Step => ({ id: `piece-${kind}`, verb: 'Buy', name: FURNITURE[kind].name, why: FURNITURE[kind].seats.length ? `+${FURNITURE[kind].seats.length} seats` : 'A nicer room', art: furnitureArt(kind), cost: FURNITURE[kind].cost, command: { type: 'ui/buyPiece', kind }, tab: 'shop', seats: FURNITURE[kind].seats.length > 0 }));
  const floors = (Object.keys(FLOORS) as FloorId[]).filter((id) => FLOORS[id].ambience > FLOORS[b.layout.floor].ambience).map((id): Step => ({ id, verb: 'Buy', name: FLOORS[id].name, why: 'New floor', art: surfaceArt(id), cost: FLOORS[id].cost, command: { type: 'office/setFloor', floor: id }, tab: 'shop' }));
  const walls = (Object.keys(WALLS) as WallId[]).filter((id) => WALLS[id].ambience > WALLS[b.layout.wall].ambience).map((id): Step => ({ id, verb: 'Buy', name: WALLS[id].name, why: 'New walls', art: surfaceArt(id), cost: WALLS[id].cost, command: { type: 'office/setWall', wall: id }, tab: 'shop' }));
  // The barista asks for speed after guests gave up waiting, so speed is what the card offers.
  const lost = b.reports.at(-1)?.shift.totals, slow = lost && lost.walkedOut > 0 ? UPGRADE_IDS.filter((u) => !b.upgrades.includes(u) && ['whisk', 'insulated', 'second-tray'].includes(u)).sort((x, y) => UPGRADES[x].cost - UPGRADES[y].cost)[0] : undefined;
  if (slow && step.id !== `tool-${slow}`) return { id: `tool-${slow}`, verb: 'Buy', name: UPGRADES[slow].name, why: 'Shorter waits', art: upgradeArt(slow), cost: UPGRADES[slow].cost, command: { type: 'office/buyUpgrade', upgrade: slow }, tab: 'shop' };
  const all = ambienceOf(b.layout) >= DECOR.maxAmbience ? pieces.filter((s) => s.seats) : [...pieces, ...floors, ...walls];
  // Seats earn the most, so they come first.
  return all.filter((s) => s.cost <= limit).sort((x, y) => Number(!!y.seats) - Number(!!x.seats) || x.cost - y.cost)[0] ?? null;
}
/** The other way to grow: more guests for the cafes you have. */
export function perkStep(b: BusinessState): Step | null {
  const options = b.districts.filter((d) => (d.perks ?? 0) < PERKS.length && branchesIn(b, d.id).length >= PERK.minCafes).sort((x, y) => perkCost(b, x.id) / branchesIn(b, x.id).length - perkCost(b, y.id) / branchesIn(b, y.id).length);
  const d = options[0];
  return d ? { id: `perk-${d.id}-${(d.perks ?? 0) + 1}`, verb: 'Buy', name: PERKS[d.perks ?? 0].name, why: `+${Math.round(PERK.guests * 100)}% guests, ${DISTRICTS[d.id - 1].name}`, art: perkArt(d.perks ?? 0), cost: perkCost(b, d.id), command: { type: 'office/buyPerk', district: d.id }, tab: 'city' } : null;
}
/** Every extra cafe can have a bad week, so the card only lights up with something left in the till. */
export const reserve = (b: BusinessState, step: Step): number => (b.branches.length > 1 ? 400 * b.branches.length : step.tab === 'city' ? 1500 : 0);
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
