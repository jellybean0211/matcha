import type { BusinessState, GameState } from './contract';
import { AUTO, CURRENCY, DISTRICTS, PAY, SAVE_KEY, SAVE_VERSION } from './data';
import { SKINS } from './looks';
import { branchCost, districtMultiplier, emptyCapex, emptyPnL, marketWage, ownedCapex } from './selectors';

export type LoadResult = { kind: 'none' } | { kind: 'ok'; state: GameState } | { kind: 'bad' } | { kind: 'blocked' };

/** People in saves from before the chibi figures have toy-yellow skin. */
const TOY_YELLOW = 0xf5c931;

/** District rules and managers have no screen any more. Their branches go back to the company's rules, with their stock and fair wages. */
function foldDistrictRules(b: BusinessState): void {
  for (const d of b.districts) {
    const own = d.policyOverride, grade = own?.matchaGrade;
    for (const x of own ? b.branches.filter((y) => y.district === d.id) : []) {
      if (own?.pay) for (const s of x.staff) s.wage = Math.round((s.wage * PAY[b.policies.pay].factor) / PAY[own.pay].factor);
      if (grade && grade !== b.policies.matchaGrade) {
        const from = `matcha-${grade}` as const, to = `matcha-${b.policies.matchaGrade}` as const;
        x.stock[to] = [...x.stock[to], ...x.stock[from]];
        x.stock[from] = [];
        for (const o of b.orders) if (o.branchId === x.id && o.item === from) o.item = to;
      }
    }
    d.policyOverride = null;
    d.manager = null;
  }
}
/** The dollar game, before it moved to Kuala Lumpur. */
const OLD = {
  places: ['Maple Row', 'Canal Steps', 'Lantern Lane', 'Campus Hill', 'Market Cross', 'Harbour Side', 'Theatre Mile', 'Garden Terrace', 'Station Quarter', 'Skyline Point'],
  wage: 2200 / 3, prices: 12 / 7,
  multiplier: (district: number) => 1 + 0.5 * (district - 1),
  branchCost: (district: number) => Math.round(4000 * 1.55 ** (district - 1)),
};
/** The four-season year with snow, by id. */
const OLD_IDS = { spring: 'bloom', summer: 'dry', autumn: 'rainy', winter: 'monsoon', snow: 'storm', 'snow-delay': 'flood-delay' };
const LEDGER_KEYS = new Set([...Object.keys(emptyPnL()), 'compensation', 'profit', 'cash', 'cashBefore', 'cashAfter', 'loanPayment', 'capitalSpend', 'amount']);
function scaleLedger(node: unknown, by: number): void {
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(o)) {
    if (typeof value === 'number') { if (LEDGER_KEYS.has(key)) o[key] = value * by; } else scaleLedger(value, by);
  }
}
/** Later districts became much cheaper, so cash keeps what it can buy there and not its face value. */
function convertToRinggit(b: BusinessState): void {
  const frontier = Math.max(1, ...b.districts.filter((d) => d.status !== 'locked').map((d) => d.id));
  const worth = branchCost(frontier) / OLD.branchCost(frontier);
  const local = (district: number) => (OLD.prices * districtMultiplier(district)) / OLD.multiplier(district);
  const pay = (district: number) => marketWage(district) / (OLD.wage * OLD.multiplier(district));
  const districtOf = (id: string) => b.branches.find((x) => x.id === id)?.district ?? 1;
  b.cash = Math.round(b.cash * worth);
  if (b.loan) for (const key of ['principal', 'balance', 'weeklyPayment'] as const) b.loan[key] *= worth;
  for (const x of b.branches) {
    x.cost = branchCost(x.district);
    x.lastProfit *= local(x.district);
    for (const s of x.staff) s.wage = Math.round(s.wage * pay(x.district));
    for (const lot of Object.values(x.stock).flat()) lot.unitCost *= local(x.district);
  }
  for (const a of b.applicants) a.wage = Math.round(a.wage * pay(districtOf(b.homeBranchId)));
  for (const o of b.orders) o.unitCost *= local(districtOf(o.branchId));
  for (const c of b.contracts) c.unitPrice *= OLD.prices;
  scaleLedger(b.reports, worth);
  scaleLedger(b.history, worth);
  // Open requests quote dollar amounts in their text.
  b.inbox = [];
  b.currency = CURRENCY;
}
export function readSave(): LoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    return { kind: 'blocked' };
  }
  if (raw === null) return { kind: 'none' };
  try {
    let people = 1;
    OLD.places.forEach((name, i) => { raw = raw!.replaceAll(name, DISTRICTS[i].name); });
    for (const [from, to] of Object.entries(OLD_IDS)) raw = raw.replaceAll(`"${from}"`, `"${to}"`);
    const state = JSON.parse(raw, (key, value) => (key === 'skin' && value === TOY_YELLOW ? SKINS[people++ % SKINS.length] : value)) as GameState;
    const b = state?.business;
    const valid = state?.version === SAVE_VERSION && Number.isInteger(b?.week) && Number.isFinite(b?.cash)
      && Array.isArray(b?.branches) && b.branches.length > 0 && b.branches.every((x) => x?.id && x.stock && Array.isArray(x.staff))
      && Array.isArray(b?.districts) && Array.isArray(b?.reviews) && Array.isArray(b?.inbox) && !!b?.policies
      && !!state.settings && !!state.boot && !!state.view && !!state.clock && ['office', 'report', 'ending', 'gameover'].includes(state.phase);
    if (valid) {
      // Saves from when the player made the drinks: their own quality becomes the barista's training.
      b.courses ??= b.houseStandard >= 0.9 ? 4 : b.houseStandard >= 0.8 ? 3 : b.houseStandard >= 0.72 ? 2 : 1;
      b.policies = { ...b.policies, autoOrder: true, autoHire: true, autoService: true };
      foldDistrictRules(b);
      if (!b.currency) convertToRinggit(b);
      if (!b.capex) {
        b.capex = { total: ownedCapex(b), week: emptyCapex() };
        for (const w of b.history) w.capex = b.reports.find((r) => r.week === w.week)?.capitalSpend;
      }
      b.jar ??= { have: 0, filled: 0 };
      b.till = null;
      state.settings.speed ??= 2;
      state.auto = { left: AUTO.officeSeconds, held: false };
    }
    return valid ? { kind: 'ok', state: { ...state, shift: null } } : { kind: 'bad' };
  } catch {
    return { kind: 'bad' };
  }
}
/** Quitting while the cafe is open restarts that week. Everything bought during it is kept. */
export function writeSave(state: GameState): boolean {
  try {
    const b = state.business, business = { ...b, cash: b.cash - (b.till?.paid ?? 0), till: null, chance: null };
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, business, phase: state.phase === 'shift' ? 'office' : state.phase, shift: null, clock: { ...state.clock, paused: false } }));
    return true;
  } catch {
    return false;
  }
}
export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch { /* storage blocked: nothing to clear */ }
}
