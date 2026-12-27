/** One place that turns GameState into light, season and camera facts. */
import type { GameState, WorldView } from './contract';
import { SHIFT } from './data';
import { clamp, homeBranch, seasonOf } from './selectors';

const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export function hourFor(state: Readonly<GameState>): number {
  if (state.shift) return state.shift.hour;
  return state.phase === 'report' ? 20.5 : state.phase === 'ending' || state.phase === 'gameover' ? 22 : state.phase === 'title' ? 17.2 : 9.5;
}
export function nightAt(hour: number): number {
  return hour < 12 ? 1 - smooth(5.5, 7, hour) : smooth(SHIFT.sunsetHour - 0.6, SHIFT.sunsetHour + 1.1, hour);
}
export function makeView(state: Readonly<GameState>, time: number, lowDetail: boolean): WorldView {
  const hour = hourFor(state);
  return {
    camera: state.view.camera, hour, night: nightAt(hour), sun: clamp((hour - 6) / (18.5 - 6)),
    season: seasonOf(state.business.week), weather: state.shift?.setup.weather ?? state.business.weather,
    district: homeBranch(state.business)?.district ?? 1, time, lowDetail,
  };
}
