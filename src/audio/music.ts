/** A slow lo-fi loop, scheduled a little ahead from update(). The harmony changes with the season and the drums thin out at night. */
import type { Season } from '../contract';
import { bed, burst, type Graph, midi, tone } from './graph';

const BEAT = 60 / 74, SWING = 0.58, LOOKAHEAD = 0.35;
/** Bass note, then the electric-piano voicing. */
const CHORDS: Record<Season, number[][]> = {
  spring: [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 57, 60, 65, 64], [43, 53, 59, 64, 69]],
  summer: [[43, 59, 62, 66, 69], [40, 59, 62, 67, 66], [45, 55, 60, 64, 71], [38, 54, 60, 64, 69]],
  autumn: [[45, 55, 60, 64, 67], [38, 53, 57, 60, 64], [43, 53, 59, 62, 64], [36, 52, 59, 62, 67]],
  winter: [[37, 56, 59, 64, 68], [42, 57, 61, 64, 68], [47, 57, 61, 66, 68], [40, 56, 59, 63, 66]],
};
const SCALE = [0, 2, 4, 7, 9];

export function createMusic(g: Graph) {
  const warm = g.ctx.createBiquadFilter();
  warm.frequency.value = 2300;
  warm.connect(g.music);
  const hiss = bed(g, { filter: 'highpass', freq: 3800, out: g.music });
  hiss.gain.value = 0.012;
  let step = 0, at = 0;

  function keys(notes: number[], when: number, length: number, level: number): void {
    const { ctx } = g;
    notes.forEach((n, i) => {
      const f = midi(n), carrier = ctx.createOscillator(), bell = ctx.createOscillator(), depth = ctx.createGain(), amp = ctx.createGain();
      const start = when + i * 0.012;
      carrier.frequency.value = f;
      carrier.detune.value = (Math.random() - 0.5) * 9;
      bell.frequency.value = f * 2;
      depth.gain.setValueAtTime(f * 0.9, start);
      depth.gain.exponentialRampToValueAtTime(f * 0.08, start + length * 0.6);
      bell.connect(depth).connect(carrier.frequency);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(level, start + 0.02);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
      carrier.connect(amp).connect(warm);
      for (const o of [carrier, bell]) { o.start(start); o.stop(start + length + 0.05); }
    });
  }
  /** One eighth note. */
  function play(i: number, when: number, season: Season, night: number): void {
    const eighth = i % 8, bar = Math.floor(i / 8), [bass, ...voicing] = CHORDS[season][bar % 4];
    if (eighth === 0) keys(voicing, when, BEAT * 3.4, 0.15);
    if (eighth === 5 && bar % 2) keys(voicing.slice(1), when, BEAT * 1.2, 0.08);
    if (eighth === 0 || eighth === 3 || eighth === 6) tone(g, { at: when, freq: midi(eighth === 6 ? bass + 7 : bass), length: BEAT * (eighth ? 0.8 : 1.3), level: 0.42, attack: 0.02, out: g.music });
    if (night < 0.7) {
      if (eighth === 0 || eighth === 5) tone(g, { at: when, freq: 105, to: 44, length: 0.2, level: 0.6, out: g.music });
      if (eighth === 2 || eighth === 6) burst(g, { at: when, length: 0.13, level: 0.2, filter: 'bandpass', freq: 1700, q: 0.7, out: warm });
    }
    burst(g, { at: when, length: 0.04, level: eighth % 2 ? 0.05 : 0.09, filter: 'highpass', freq: 7500, out: g.music });
    if (bar % 8 >= 4 && Math.random() < 0.28) keys([bass + 36 + SCALE[Math.floor(Math.random() * SCALE.length)]], when, BEAT * 1.6, 0.09);
    if (Math.random() < 0.3) burst(g, { at: when + Math.random() * 0.2, length: 0.012, level: 0.05, filter: 'highpass', freq: 2500, out: g.music });
  }
  return {
    update(season: Season, night: number) {
      const now = g.ctx.currentTime;
      if (at < now - 0.1) at = now + 0.05;
      while (at < now + LOOKAHEAD) {
        play(step, at, season, night);
        at += BEAT * (step % 2 ? 1 - SWING : SWING);
        step = (step + 1) % 64;
      }
    },
  };
}
