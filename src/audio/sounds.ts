/** One-shot sounds. Each takes the graph and an optional 0..1 amount. */
import { burst, type Graph, midi, struck, tone } from './graph';

const CERAMIC = [1, 2.71, 4.3], GLASS = [1, 2.32, 4.25, 6.6], METAL = [1, 1.51, 2.74, 4.07];
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const chord = (g: Graph, notes: number[], gap: number, length: number, level: number, type: OscillatorType = 'triangle') => {
  const now = g.ctx.currentTime;
  notes.forEach((n, i) => tone(g, { at: now + i * gap, freq: midi(n), length, level, type, lowpass: 3200 }));
};
/** A voice without words: a buzzing throat through two moving vowel filters. */
function mutter(g: Graph, syllables: number, pitch: number, level: number, fall: number): void {
  const { ctx } = g;
  let at = ctx.currentTime;
  for (let i = 0; i < syllables; i++) {
    const length = rand(0.11, 0.2), osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch * rand(0.92, 1.15), at);
    osc.frequency.exponentialRampToValueAtTime(pitch * fall, at + length);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(level, at + 0.025);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
    for (const [from, to] of [[rand(420, 700), rand(320, 520)], [rand(900, 1700), rand(800, 1200)]]) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 6;
      f.frequency.setValueAtTime(from, at);
      f.frequency.linearRampToValueAtTime(to, at + length);
      osc.connect(f).connect(amp);
    }
    amp.connect(g.sfx);
    osc.start(at);
    osc.stop(at + length + 0.05);
    at += length * rand(0.75, 1);
  }
}

export const SOUNDS = {
  tap: (g: Graph) => burst(g, { length: 0.03, level: 0.3, filter: 'bandpass', freq: 2100, q: 2 }),
  bell: (g: Graph) => { for (const [i, f] of [2350, 2790, 2350].entries()) struck(g, f, METAL, 0.7, 0.07 / (1 + i * 0.5), g.ctx.currentTime + i * 0.11); },
  door: (g: Graph) => { tone(g, { freq: 110, to: 55, length: 0.16, level: 0.35 }); burst(g, { length: 0.1, level: 0.12, filter: 'lowpass', freq: 700 }); },
  /** `amount` picks the foot, 0 or 1. */
  footstep: (g: Graph, amount = 0) => { tone(g, { freq: 150 + amount * 22 + rand(-8, 8), to: 72, length: 0.055, level: 0.17, pan: amount ? 0.12 : -0.12 }); burst(g, { length: 0.028, level: 0.075, filter: 'bandpass', freq: rand(1300, 1900), q: 1.6 }); },
  /** Wood legs on tile: a stuttering scrape, then the seat. */
  chair: (g: Graph) => { const t = g.ctx.currentTime, base = rand(300, 380); for (let i = 0; i < 6; i++) tone(g, { at: t + i * 0.028, freq: base * rand(0.94, 1.1), to: base * 1.15, length: 0.034, level: 0.035, type: 'sawtooth', lowpass: 1300 }); tone(g, { at: t + 0.2, freq: 135, to: 80, length: 0.09, level: 0.13 }); },
  setDown: (g: Graph) => { struck(g, 740, CERAMIC, 0.16, 0.13); tone(g, { freq: 190, to: 110, length: 0.07, level: 0.2 }); },
  paper: (g: Graph) => { const t = g.ctx.currentTime; burst(g, { at: t, length: 0.09, level: 0.12, filter: 'highpass', freq: 3200 }); burst(g, { at: t + 0.1, length: 0.07, level: 0.09, filter: 'highpass', freq: 4500 }); },
  bowl: (g: Graph) => struck(g, 620, CERAMIC, 0.32, 0.2),
  cup: (g: Graph) => struck(g, 880, CERAMIC, 0.24, 0.19),
  glass: (g: Graph) => struck(g, 1480, GLASS, 0.5, 0.13),
  ice: (g: Graph) => { const t = g.ctx.currentTime; for (let i = 0; i < 5; i++) struck(g, rand(1900, 3300), GLASS, 0.16, 0.13, t + i * rand(0.05, 0.08), rand(-0.4, 0.4)); },
  sesame: (g: Graph) => { const t = g.ctx.currentTime; for (let i = 0; i < 16; i++) burst(g, { at: t + i * 0.024 + rand(0, 0.015), length: 0.02, level: 0.22, filter: 'bandpass', freq: rand(3200, 6400), q: 4 }); },
  /** `amount` is the sweep direction, 0 or 1. */
  whisk: (g: Graph, amount = 0) => burst(g, { length: 0.1, level: 1, filter: 'bandpass', freq: amount ? 1500 : 1900, to: amount ? 2600 : 1100, q: 1.3, attack: 0.03, pan: amount ? 0.25 : -0.25 }),
  perfect: (g: Graph) => chord(g, [76, 83], 0.07, 0.4, 0.13),
  fine: (g: Graph) => chord(g, [76], 0, 0.25, 0.18),
  poor: (g: Graph) => chord(g, [57, 54], 0.09, 0.22, 0.17),
  ready: (g: Graph) => chord(g, [71, 76, 80, 83], 0.055, 0.55, 0.1),
  /** `amount` is the size of the tip. */
  coins: (g: Graph, amount = 0.5) => {
    const t = g.ctx.currentTime;
    for (let i = 0; i < 3 + Math.round(amount * 6); i++) struck(g, rand(2700, 4300), METAL, 0.22, 0.085, t + i * rand(0.045, 0.075), rand(-0.3, 0.3));
    struck(g, 1760, [1, 2.01, 3], 0.7, 0.1, t + 0.2);
  },
  nope: (g: Graph) => { const t = g.ctx.currentTime; for (const at of [0, 0.13]) tone(g, { at: t + at, freq: 175, to: 150, length: 0.1, level: 0.16, type: 'square', lowpass: 750 }); },
  /** `amount` is how angry. */
  angry: (g: Graph, amount = 1) => mutter(g, 3 + Math.round(amount * 3), 125 + amount * 45, 0.5, 0.72),
  impatient: (g: Graph) => { const t = g.ctx.currentTime; for (const at of [0, 0.16, 0.32]) tone(g, { at: t + at, freq: 210, to: 130, length: 0.07, level: 0.28 }); mutter(g, 1, 150, 0.3, 0.7); },
  chat: (g: Graph) => mutter(g, 3, 190, 0.28, 1.05),
  bin: (g: Graph) => { tone(g, { freq: 150, to: 60, length: 0.18, level: 0.35 }); burst(g, { length: 0.25, level: 0.16, filter: 'lowpass', freq: 1500, to: 300 }); },
  wash: (g: Graph) => { const t = g.ctx.currentTime; burst(g, { length: 0.5, level: 0.13, filter: 'bandpass', freq: 900, to: 2400, attack: 0.15 }); struck(g, 760, CERAMIC, 0.2, 0.12, t + 0.3); struck(g, 930, CERAMIC, 0.2, 0.1, t + 0.45); },
  job: (g: Graph) => struck(g, 520, CERAMIC, 0.18, 0.14),
  whistle: (g: Graph) => { const t = g.ctx.currentTime; tone(g, { at: t, freq: 1250, to: 1650, length: 0.5, level: 0.07, attack: 0.15 }); burst(g, { at: t, length: 0.45, level: 0.05, filter: 'bandpass', freq: 3000, q: 2, attack: 0.1 }); },
  brick: (g: Graph) => { const t = g.ctx.currentTime; for (const [i, at] of [0, 0.1, 0.17].entries()) { tone(g, { at: t + at, freq: 260 - i * 40, to: 120, length: 0.07, level: 0.3 / (1 + i) }); burst(g, { at: t + at, length: 0.03, level: 0.2 / (1 + i), filter: 'bandpass', freq: 2500, q: 1.5 }); } },
  stamp: (g: Graph) => { tone(g, { freq: 180, to: 80, length: 0.1, level: 0.35 }); burst(g, { length: 0.05, level: 0.18, filter: 'lowpass', freq: 1800 }); },
  pop: (g: Graph) => tone(g, { freq: 420, to: 860, length: 0.09, level: 0.22 }),
  win: (g: Graph) => chord(g, [64, 68, 71, 76, 80, 83], 0.09, 0.8, 0.12),
  lose: (g: Graph) => chord(g, [64, 60, 57, 52], 0.17, 0.6, 0.14),
  close: (g: Graph) => chord(g, [76, 71, 68, 64], 0.13, 0.8, 0.11),
  finale: (g: Graph) => { const t = g.ctx.currentTime; [[52, 64, 68, 71], [57, 64, 69, 73], [59, 66, 71, 75], [52, 64, 71, 76, 80, 88]].forEach((notes, bar) => notes.forEach((n, i) => tone(g, { at: t + bar * 0.62 + i * 0.03, freq: midi(n), length: bar === 3 ? 3.2 : 0.8, level: 0.09, type: 'triangle', lowpass: 3600 }))); },
} satisfies Record<string, (g: Graph, amount?: number) => void>;
export type SoundId = keyof typeof SOUNDS;
