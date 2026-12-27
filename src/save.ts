import type { GameState } from './contract';
import { AUTO, SAVE_KEY, SAVE_VERSION } from './data';
import { SKINS } from './looks';

export type LoadResult = { kind: 'none' } | { kind: 'ok'; state: GameState } | { kind: 'bad' } | { kind: 'blocked' };

/** People in saves from before the chibi figures have toy-yellow skin. */
const TOY_YELLOW = 0xf5c931;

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
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, phase: state.phase === 'shift' ? 'office' : state.phase, shift: null, clock: { ...state.clock, paused: false } }));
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
