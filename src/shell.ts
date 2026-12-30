import type { Action, GameState } from './contract';
import '@fontsource-variable/fredoka';
import '@fontsource/lilita-one/latin.css';
import './ui/theme.css';

export interface Shell { layer: HTMLElement; update(state: Readonly<GameState>): void }
/** Chrome that belongs to no module: mute, pause overlay, save warnings. */
export function createShell(dispatch: (a: Action) => void): Shell {
  const layer = document.createElement('div');
  layer.className = 'layer shell-layer';
  layer.innerHTML = `
    <button class="btn btn-ghost shell-mute" data-testid="mute" aria-pressed="false"></button>
    <div class="panel shell-notice" data-testid="notice" role="status" hidden><span></span><button class="btn btn-ghost" data-testid="notice-close">Dismiss</button></div>
    <div class="shell-banner" data-testid="storage-warning" role="status" hidden>Storage is blocked. This game will not be saved.</div>
    <div class="overlay" data-testid="pause-overlay" hidden><div class="panel pause-card"><h2>Paused</h2><button class="btn btn-primary" data-testid="resume">Resume</button></div></div>`;
  document.body.append(layer);
  const get = <T extends HTMLElement>(id: string) => layer.querySelector<T>(`[data-testid="${id}"]`)!;
  const mute = get<HTMLButtonElement>('mute'), notice = get('notice'), warning = get('storage-warning'), pause = get('pause-overlay');
  let muted = false, dismissed = '';
  mute.onclick = () => dispatch({ type: 'shell/setMuted', muted: !muted });
  // A click on a round button behind the pause goes on time and opens its menu.
  pause.onclick = (e) => {
    dispatch({ type: 'shell/setPaused', paused: false });
    pause.hidden = true;
    document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>('.o-nav button')?.click();
  };
  get('notice-close').onclick = () => { dismissed = notice.firstElementChild!.textContent ?? ''; notice.hidden = true; };
  return {
    layer,
    update(state) {
      muted = state.settings.muted;
      const label = muted ? 'Sound off' : 'Sound on';
      if (mute.getAttribute('aria-label') !== label) {
        mute.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 h4 l5 -4 v14 l-5 -4 h-4 Z"/>${muted ? '<path d="M16.500 9.500 l5 5 M21.500 9.500 l-5 5"/>' : '<path d="M16.500 9 q2 3 0 6 M19 6.500 q4 5.500 0 11"/>'}</svg>`;
        mute.setAttribute('aria-label', label);
        mute.title = label;
        mute.setAttribute('aria-pressed', String(muted));
      }
      const text = state.boot.notice ?? '';
      if (notice.firstElementChild!.textContent !== text) notice.firstElementChild!.textContent = text;
      notice.hidden = !text || text === dismissed;
      warning.hidden = state.boot.canSave;
      pause.hidden = !state.clock.paused;
    },
  };
}
export function showNoWebgl(): void {
  document.body.innerHTML = '<div class="overlay" data-testid="webgl-message"><div class="panel pause-card"><h2>This game needs WebGL</h2><p>Your browser has it turned off or does not support it. Turn on hardware acceleration, or try a recent desktop browser.</p></div></div>';
}
