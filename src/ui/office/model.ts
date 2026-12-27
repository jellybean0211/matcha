/** Read-only facts the office screens show. Shared rules come from selectors.ts. */
import type { Action, Branch, BusinessState, Policies, StockId, StockLot } from '../../contract';
import { EMPIRE, MONEY, SHIFT, STOCK, UPGRADE_EFFECTS } from '../../data';
import {
  branchCost, branchId, canBuySite, clamp, districtMultiplier, findBranch, formatMoney, homeBranch, policiesFor,
  stockOnHand, weeklyUse,
} from '../../selectors';
import { expectedGuests } from '../../sim/business/demand';
import type { Site, UiState } from './uiState';

export const money = (v: number, cents = false): string => formatMoney(cents ? v : Math.round(v) || 0, cents);
export const signed = (v: number): string => (Math.round(v) > 0 ? `+${money(v)}` : money(v));
export const percent = (v: number): string => `${Math.round(v * 100)}%`;
export const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const shownBranch = (b: BusinessState, ui: UiState): Branch => (ui.branchId && findBranch(b, ui.branchId)) || homeBranch(b);

export const expectedCustomers = (b: BusinessState, branch: Branch): number =>
  clamp(Math.round(expectedGuests(b, branch)) + (b.upgrades.includes('neon') ? UPGRADE_EFFECTS.neonCustomers : 0), SHIFT.minCustomers, SHIFT.maxCustomers);

export interface Cover { use: number; onHand: number; shortNow: number; /** First week that cannot be served in full. null = beyond the horizon. */ runsOut: number | null; expiring: number }
const HORIZON = 12;
export function coverOf(b: BusinessState, branch: Branch, item: StockId): Cover {
  const use = weeklyUse(b, branch, item);
  const lots: Pick<StockLot, 'qty' | 'expiresWeek'>[] = branch.stock[item].map((l) => ({ qty: l.qty, expiresWeek: l.expiresWeek }));
  const incoming = b.orders.filter((o) => o.branchId === branch.id && o.item === item);
  const shelf = STOCK[item].shelfWeeks;
  let shortNow = 0, runsOut: number | null = null;
  const expiring = branch.stock[item].filter((l) => l.expiresWeek === b.week + 1).reduce((s, l) => s + l.qty, 0);
  for (let k = 0; use > 0 && k < HORIZON && runsOut === null; k++) {
    const week = b.week + k;
    for (const o of incoming) if (k === 0 ? o.arrivesWeek <= week : o.arrivesWeek === week) lots.push({ qty: o.qty, expiresWeek: shelf === null ? null : week + shelf });
    let need = weeklyUse(b, branch, item, week);
    const tolerance = need * 0.05;
    for (const lot of lots.sort((x, y) => (x.expiresWeek ?? 1e9) - (y.expiresWeek ?? 1e9))) {
      if (lot.expiresWeek !== null && lot.expiresWeek <= week) continue;
      const used = Math.min(lot.qty, need);
      lot.qty -= used;
      need -= used;
    }
    if (need > tolerance) {
      runsOut = week;
      if (k === 0) shortNow = Math.ceil(need / 50) * 50;
    }
  }
  return { use, onHand: stockOnHand(branch, item, b.week), shortNow, runsOut, expiring };
}
export const contractFor = (b: BusinessState, item: StockId) => b.contracts.find((c) => c.item === item && c.endWeek >= b.week);

export function nextFreeSites(b: BusinessState, district: number, from: number, amount: number): Site[] {
  const sites: Site[] = [];
  for (let i = 0; i < EMPIRE.sitesPerDistrict && sites.length < amount; i++) {
    const site = (from + i) % EMPIRE.sitesPerDistrict;
    if (!findBranch(b, branchId(district, site))) sites.push({ district, site });
  }
  return sites;
}
/** The site a new visitor to the map should look at first. */
export function bestSite(b: BusinessState): Site {
  const districts = b.districts.filter((d) => d.status === 'open' || d.status === 'available');
  const free = districts.map((d) => nextFreeSites(b, d.id, 0, 1)[0]).filter(Boolean);
  const home = homeBranch(b);
  return free.find((s) => canBuySite(b, s.district, s.site).ok) ?? free[0] ?? { district: home.district, site: home.site };
}
export function expectedSiteProfit(b: BusinessState, district: number): number {
  const known = b.branches.filter((x) => x.id !== b.homeBranchId && x.lastProfit !== 0).map((x) => x.lastProfit / districtMultiplier(x.district));
  const base = known.length ? known.reduce((s, v) => s + v, 0) / known.length : 1000;
  return base * districtMultiplier(district);
}

const HEALTH_RANK = { red: 0, amber: 1, green: 2 } as const;
export const problemsFirst = (x: Branch, y: Branch): number => HEALTH_RANK[x.health] - HEALTH_RANK[y.health] || x.lastProfit - y.lastProfit;
export const inTrouble = (x: Branch): boolean => x.health !== 'green' || x.status !== 'open';
export function byDistrict<T>(rows: T[], districtOf: (row: T) => number, bad: (row: T) => boolean): { district: number; rows: T[]; bad: number }[] {
  const groups = new Map<number, T[]>();
  for (const row of rows) groups.set(districtOf(row), [...(groups.get(districtOf(row)) ?? []), row]);
  return [...groups].map(([district, list]) => ({ district, rows: list, bad: list.filter(bad).length })).sort((x, y) => y.bad - x.bad || x.district - y.district);
}
export const loanPayment = (amount: number): number => (amount * (1 + (MONEY.loanRate * MONEY.loanWeeks) / 52)) / MONEY.loanWeeks;
export const nextBranchCost = (b: BusinessState): number => branchCost(bestSite(b).district);
export const scopedPolicies = (b: BusinessState, scope: number | null): Policies => (scope === null ? b.policies : policiesFor(b, scope));
/** Sends the whole override, so it does not matter whether the sim merges or replaces. */
export const policyAction = (b: BusinessState, scope: number | null, patch: Partial<Policies>): Action =>
  ({ type: 'office/setPolicy', district: scope, patch: scope === null ? patch : { ...b.districts[scope - 1].policyOverride, ...patch } });
/** The sim swaps tins and open orders on a change of grade and charges only an upgrade. */
export function gradeSwapCost(b: BusinessState, scope: number | null, to: Policies['matchaGrade']): number {
  const target = to === 'premium' ? 'matcha-premium' : 'matcha-daily', from = to === 'premium' ? 'matcha-daily' : 'matcha-premium';
  const step = Math.max(0, STOCK[target].cost - STOCK[from].cost);
  return b.branches.filter((x) => (scope === null || x.district === scope) && policiesFor(b, x.district).matchaGrade !== to).reduce((sum, x) => {
    const qty = x.stock[from].reduce((s, l) => s + l.qty, 0) + b.orders.filter((o) => o.branchId === x.id && o.item === from).reduce((s, o) => s + o.qty, 0);
    return sum + qty * step * districtMultiplier(x.district);
  }, 0);
}
