import type { Action, ActionResult, GameEvent, GameState, PickId, ScreenPoint, ShiftResult } from './contract';
import { TICK } from './data';
import { atWeek, type FixtureName, growTo, makeFixture, restock, sampleReview } from './fixtures';
import { type SyntheticPlay, synthesizeShift } from './sim/synthetic';

interface Host {
  getState(): GameState; dispatch(a: Action): ActionResult; tick(): void; present(): void; replaceState(s: GameState): void; newState(seed: number): GameState;
  save(): void; log: GameEvent[]; closeShift(r: ShiftResult): void; clickPoint(id: PickId): ScreenPoint | null; renderInfo(): { calls: number; triangles: number };
}
export interface GameHook {
  /** Deep copy. */
  state(): GameState;
  dispatch(action: Action): ActionResult;
  /** Runs game time at once, whatever ?speed is, then draws one frame. */
  step(seconds: number): void;
  /** Steps until `test` is true. Returns false after `maxSeconds`. */
  stepUntil(test: (s: Readonly<GameState>) => boolean, maxSeconds?: number): boolean;
  /** Replaces the whole state and saves it when it is not mid-shift. */
  load(state: GameState | FixtureName): void;
  newState(seed?: number): GameState;
  fixture(name: FixtureName, seed?: number): GameState;
  /** State editing helpers for prepared states. */
  edit: { atWeek: typeof atWeek; growTo: typeof growTo; restock: typeof restock; sampleReview: typeof sampleReview };
  /** Office only: starts the shift, skips playing it and closes the week with this outcome. */
  completeShift(play: SyntheticPlay): void;
  events(): GameEvent[];
  clearEvents(): void;
  clickPoint(id: PickId): ScreenPoint | null;
  renderInfo(): { calls: number; triangles: number };
}
declare global { interface Window { __game?: GameHook } }

export function installTestHook(host: Host): void {
  const load = (next: GameState | FixtureName) => {
    const copy = typeof next === 'string' ? makeFixture(next, host.getState().seed) : structuredClone(next);
    copy.clock = { ...copy.clock, paused: false, speed: host.getState().clock.speed };
    host.replaceState(copy);
    host.save();
    host.present();
  };
  window.__game = {
    state: () => structuredClone(host.getState()),
    dispatch: (action) => { const r = host.dispatch(action); host.present(); return r; },
    step(seconds) {
      for (let i = Math.round(seconds / TICK); i > 0; i--) host.tick();
      host.present();
    },
    stepUntil(test, maxSeconds = 120) {
      let ok = test(host.getState());
      for (let i = Math.round(maxSeconds / TICK); i > 0 && !ok; i--) { host.tick(); ok = test(host.getState()); }
      host.present();
      return ok;
    },
    load,
    newState: (seed = 1) => host.newState(seed),
    fixture: (name, seed = 1) => makeFixture(name, seed),
    edit: { atWeek, growTo, restock, sampleReview },
    completeShift(play) {
      const started = host.dispatch({ type: 'office/startShift' });
      if (!started.ok) throw new Error(started.reason);
      host.closeShift(synthesizeShift(host.getState().shift!.setup, play));
      host.tick();
      host.present();
    },
    events: () => structuredClone(host.log),
    clearEvents: () => { host.log.length = 0; },
    clickPoint: host.clickPoint,
    renderInfo: host.renderInfo,
  };
}
