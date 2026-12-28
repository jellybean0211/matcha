import type { BusinessState, GameState } from './contract';
import { AUTO, PAY, SAVE_KEY, SAVE_VERSION } from './data';
import { SKINS } from './looks';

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
