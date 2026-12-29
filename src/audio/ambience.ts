/** Street and room noise by hour, season and weather, plus the work loops that follow the current step. */
import type { GameState, WorldView } from '../contract';
import { bed, burst, type Graph, tone } from './graph';

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

export function createAmbience(g: Graph) {
  const out = g.ambience;
  const traffic = bed(g, { brown: true, filter: 'lowpass', freq: 380, out });
  const rain = bed(g, { filter: 'highpass', freq: 2300, out });
  const wind = bed(g, { brown: true, filter: 'bandpass', freq: 520, q: 1.4, out });
  const cicada = bed(g, { filter: 'bandpass', freq: 5200, q: 14, out });
  const room = bed(g, { brown: true, filter: 'bandpass', freq: 480, q: 0.9, out: g.sfx });
  const sift = bed(g, { filter: 'bandpass', freq: 4200, q: 1.2, out: g.sfx });
  const pour = bed(g, { filter: 'bandpass', freq: 700, q: 3.5, out: g.sfx });
  const splash = bed(g, { filter: 'highpass', freq: 3000, out: g.sfx });
  const boil = bed(g, { brown: true, filter: 'lowpass', freq: 520, out: g.sfx });
  let clock = 0;
  const due = { bird: 1, car: 2, drop: 0, cricket: 1, leaves: 3 };
  const every = (key: keyof typeof due, lo: number, hi: number): boolean => {
    if (clock < due[key]) return false;
    due[key] = clock + rand(lo, hi);
    return true;
  };
  function chirp(): void {
    const at = g.ctx.currentTime, base = rand(2500, 4100), pan = rand(-0.8, 0.8);
    for (let i = 0, n = 2 + Math.floor(rand(0, 4)); i < n; i++) tone(g, { at: at + i * 0.11, freq: base * rand(0.95, 1.1), to: base * rand(1.1, 1.35), length: 0.075, level: 0.06, pan, out });
  }
  function cricket(): void {
    const at = g.ctx.currentTime, pan = rand(-0.7, 0.7), freq = rand(4100, 4600);
    for (let i = 0; i < 4; i++) tone(g, { at: at + i * 0.045, freq, length: 0.032, level: 0.035, pan, out });
  }
  return {
    update(state: Readonly<GameState>, view: WorldView, dt: number) {
      const now = g.ctx.currentTime, { night, season, weather } = view;
      clock += dt;
      const ease = (p: AudioParam, v: number, t = 0.6) => p.setTargetAtTime(v, now, t);
      const s = state.phase === 'shift' ? state.shift : null, day = 1 - night, storm = weather === 'storm', wet = storm || weather === 'rain';
      ease(g.outside.frequency, view.camera === 'counter' ? 1700 : 9000);
      ease(traffic.gain, 0.3 + day * 0.25);
      ease(rain.gain, storm ? 0.2 : wet ? 0.13 : 0);
      ease(wind.gain, storm ? 0.7 + Math.sin(clock * 0.5) * 0.2 : season === 'monsoon' ? 0.25 + Math.sin(clock * 0.5) * 0.1 : season === 'rainy' ? 0.2 + Math.sin(clock * 0.4) * 0.12 : 0.03);
      ease(wind.freq, 520 + Math.sin(clock * 0.37) * 190);
      ease(cicada.gain, season === 'dry' && !wet ? day * 0.2 * (0.6 + 0.4 * Math.sin(clock * 1.7)) : 0, 0.15);

      if ((season === 'bloom' || season === 'dry') && day > 0.4 && !wet && every('bird', 1.5, 6)) chirp();
      if (night > 0.6 && !wet && every('cricket', 0.7, 1.6)) cricket();
      if (every('car', 5, 13)) burst(g, { length: 3.4, level: 0.4, filter: 'lowpass', freq: 260, to: 720, attack: 1.6, pan: rand(-0.7, 0.7), brown: true, out });
      if (wet && every('drop', 0.06, 0.3)) tone(g, { freq: rand(900, 2100), to: 700, length: 0.035, level: 0.035, pan: rand(-0.8, 0.8), out });
      if (season === 'rainy' && every('leaves', 3, 8)) burst(g, { length: 0.9, level: 0.05, filter: 'highpass', freq: 3500, attack: 0.35, pan: rand(-0.6, 0.6), out });

      const guests = s?.customers.filter((c) => c.stage !== 'gone' && c.stage !== 'arriving').length ?? 0;
      ease(room.gain, s ? Math.min(0.1, 0.015 + guests * 0.011) * (0.85 + 0.15 * Math.sin(clock * 3.1)) : 0, 0.3);

      const meter = s?.trays[s.activeTray]?.drink?.meter ?? null, holding = Boolean(s?.holding && meter && !state.clock.paused), value = meter?.value ?? 0;
      const pouring = holding && (meter?.kind === 'water' || meter?.kind === 'pour');
      ease(sift.gain, holding && meter?.kind === 'sift' ? 0.07 + 0.045 * Math.sin(clock * 26) : 0, 0.02);
      ease(pour.gain, pouring ? 0.26 : 0, 0.03);
      // A filling vessel rings higher, so the pour can be judged by ear.
      ease(pour.freq, 480 + value * 1150, 0.03);
      ease(splash.gain, pouring ? 0.012 : 0, 0.03);
      const kettle = s?.kettle;
      ease(boil.gain, kettle?.heating ? 0.2 : 0, 0.25);
      ease(boil.freq, 340 + Math.max(0, (kettle?.temp ?? 20) - 20) * 6, 0.2);
    },
  };
}
