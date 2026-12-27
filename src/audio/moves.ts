/** Sounds that no event announces, read from how people move: the player's steps, and chairs as guests sit and rise. */
import type { CustomerStage, ShiftState } from '../contract';
import type { SoundId } from './sounds';

const STRIDE = 2.1, TELEPORT = 4;
const ON_CHAIR = new Set<CustomerStage>(['ordering', 'waiting', 'dialogue', 'seated']);

export function createMoves(play: (id: SoundId, amount?: number) => void) {
  let at: { x: number; z: number } | null = null, walked = 0, foot = 0;
  const seated = new Map<number, boolean>();
  return {
    reset() { at = null; walked = 0; seated.clear(); },
    update(s: ShiftState | null) {
      if (!s) return;
      const { x, z } = s.player, moved = at ? Math.hypot(x - at.x, z - at.z) : 0;
      at = { x, z };
      if (moved > 0 && moved < TELEPORT) {
        walked += moved;
        if (walked >= STRIDE) { walked = 0; play('footstep', (foot = 1 - foot)); }
      } else if (!moved) walked = STRIDE * 0.6;
      for (const c of s.customers) {
        const sits = c.tableId !== null && ON_CHAIR.has(c.stage), before = seated.get(c.id);
        if (before !== undefined && before !== sits) play('chair');
        seated.set(c.id, sits);
      }
      for (const id of seated.keys()) if (!s.customers.some((c) => c.id === id)) seated.delete(id);
    },
  };
}
