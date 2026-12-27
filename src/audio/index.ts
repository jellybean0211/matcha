import type { AudioModule, GameEvent, GameState, WorldView } from '../contract';
import { createAmbience } from './ambience';
import { createGraph, type Graph } from './graph';
import { createMoves } from './moves';
import { createMusic } from './music';
import { type SoundId, SOUNDS } from './sounds';

/** Shortest gap between two plays of one sound. Many reviews can post at the same moment. */
const GAP_SECONDS: Partial<Record<SoundId, number>> = { whisk: 0.05, pop: 0.12, nope: 0.4, brick: 0.12, chair: 0.15, footstep: 0.12, angry: 0.5, stamp: 0.1, lose: 0.6, win: 0.6 };
const ANGRY_SITUATIONS = new Set(['shouts-at-staff', 'threatens-review', 'demands-refund', 'sent-back', 'not-my-order', 'cuts-queue']);

function soundFor(event: GameEvent, whiskSide: () => number): [SoundId, number?] | null {
  switch (event.type) {
    case 'shiftStarted': case 'shiftClosing': return ['bell'];
    case 'customerArrived': return ['bell'];
    case 'orderTaken': return ['paper'];
    case 'ticketStarted': return ['stamp'];
    case 'whiskStroke': return ['whisk', whiskSide()];
    case 'stepFinished':
      if (event.step.kind === 'vessel' || event.step.kind === 'finish') return event.score > 0 ? [event.step.item] : ['poor'];
      return [event.score >= 0.95 ? 'perfect' : event.score >= 0.6 ? 'fine' : 'poor'];
    case 'drinkFinished': return ['ready'];
    case 'drinkBinned': return ['bin'];
    case 'kettleReady': return ['whistle'];
    case 'drinkServed': return ['coins', Math.min(1, event.tip / Math.max(0.01, event.paid * 0.3))];
    case 'drinkSentBack': return ['angry', 0.4];
    case 'patienceLow': return ['impatient'];
    case 'customerLeft': return event.reason === 'angry' ? ['angry', 1] : event.reason === 'impatient' ? ['angry', 0.5] : ['door'];
    case 'dialogueOpened': return ANGRY_SITUATIONS.has(event.situation) ? ['angry', 0.7] : ['chat'];
    case 'choreAdded': return ['job'];
    case 'choreDone': return [event.kind === 'wash-up' ? 'wash' : event.kind === 'clear-table' ? 'cup' : 'paper'];
    case 'itemOut': case 'staffQuit': case 'stockLate': case 'branchSold': case 'gameOver': return ['lose'];
    case 'shiftDone': return ['close'];
    case 'purchase': return event.what === 'branch' ? null : ['coins', 0.2];
    case 'branchOpened': return ['brick'];
    case 'grandOpening': return [event.passed ? 'win' : 'lose'];
    case 'tipJar': case 'costsCovered': return ['win'];
    case 'chanceTaken': return ['coins', 0.5];
    case 'guestRated': return event.stars >= 4 ? ['pop'] : null;
    case 'branchTill': return ['coins', 0.1];
    case 'milestone': case 'districtUnlocked': return ['win'];
    case 'systemUnlocked': return ['ready'];
    case 'staffHired': return ['fine'];
    case 'reviewPosted': return ['pop'];
    case 'reviewReplied': return [event.good ? 'fine' : 'poor'];
    case 'ending': return ['finale'];
    case 'actionRejected': return event.action === 'shift/whisk' ? null : ['nope'];
    default: return null;
  }
}

export function createAudio(): AudioModule {
  let live: { ctx: AudioContext; graph: Graph; music: ReturnType<typeof createMusic>; ambience: ReturnType<typeof createAmbience> } | null = null;
  let silent = false, side = 0, level = -1;
  const last = new Map<SoundId, number>();
  const moves = createMoves(play);
  function play(id: SoundId, amount?: number): void {
    if (!live || silent || live.ctx.state !== 'running') return;
    const now = live.ctx.currentTime;
    if (now - (last.get(id) ?? -1) < (GAP_SECONDS[id] ?? 0.03)) return;
    last.set(id, now);
    (SOUNDS[id] as (g: Graph, amount?: number) => void)(live.graph, amount);
  }
  const onClick = (e: Event) => { if ((e.target as Element | null)?.closest?.('button:not(:disabled)')) play('tap'); };
  // Escape and some other keys are not a gesture to the browser, so keep asking until the context runs.
  const resume = () => {
    if (!live || live.ctx.state === 'running') stopAsking();
    else void live.ctx.resume().catch(() => {});
  };
  function stopAsking(): void {
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
  }
  return {
    unlock() {
      if (live) return;
      try {
        const ctx = new AudioContext({ latencyHint: 'interactive' }), graph = createGraph(ctx);
        graph.master.gain.value = 0;
        live = { ctx, graph, music: createMusic(graph), ambience: createAmbience(graph) };
      } catch {
        return;
      }
      window.addEventListener('pointerdown', resume);
      window.addEventListener('keydown', resume);
      document.addEventListener('click', onClick);
      resume();
    },
    update(state: Readonly<GameState>, view: WorldView, dt: number) {
      silent = state.settings.muted || state.clock.paused;
      moves.update(state.phase === 'shift' ? state.shift : null);
      if (!live || live.ctx.state !== 'running') return;
      const { ctx, graph, music, ambience } = live;
      const want = silent ? 0 : 1;
      if (want !== level) { level = want; graph.master.gain.setTargetAtTime(want, ctx.currentTime, 0.08); }
      if (silent) return;
      music.update(view.season, view.night);
      ambience.update(state, view, dt);
    },
    onEvent(event) {
      if (event.type === 'stateReplaced' || event.type === 'phaseChanged') moves.reset();
      if (event.type === 'drinkServed') play('setDown');
      const sound = soundFor(event, () => (side = 1 - side));
      if (sound) play(...sound);
    },
    dispose() {
      stopAsking();
      document.removeEventListener('click', onClick);
      void live?.ctx.close().catch(() => {});
      live = null;
    },
  };
}
