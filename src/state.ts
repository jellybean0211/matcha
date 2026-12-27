import type { BusinessState, GameState } from './contract';
import { AUTO, SAVE_VERSION } from './data';

export function createGameState(seed: number, business: BusinessState): GameState {
  return {
    version: SAVE_VERSION, seed, phase: 'office', clock: { tick: 0, paused: false, speed: 1 }, settings: { muted: false, speed: 2 }, auto: { left: AUTO.officeSeconds, held: true },
    boot: { hasSave: false, canSave: true, notice: null },
    view: { camera: 'street', selectedSite: null, ghost: null }, shift: null, business,
  };
}
