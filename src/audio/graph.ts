/** Shared graph and small synth voices. Works on a live or an offline context. */
export interface Graph {
  ctx: BaseAudioContext;
  master: GainNode; sfx: GainNode; ambience: GainNode; music: GainNode;
  /** Muffles the street while the camera is behind the counter. */
  outside: BiquadFilterNode;
  white: AudioBuffer; brown: AudioBuffer;
}
export function createGraph(ctx: BaseAudioContext): Graph {
  const master = ctx.createGain(), limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12; limiter.ratio.value = 8; limiter.attack.value = 0.004; limiter.release.value = 0.2;
  master.connect(limiter).connect(ctx.destination);
  const bus = (level: number, to: AudioNode = master) => { const g = ctx.createGain(); g.gain.value = level; g.connect(to); return g; };
  const outside = ctx.createBiquadFilter();
  outside.type = 'lowpass';
  outside.frequency.value = 9000;
  outside.connect(master);
  return { ctx, master, sfx: bus(2), ambience: bus(0.22, outside), music: bus(0.2), outside, white: noise(ctx, false), brown: noise(ctx, true) };
}
function noise(ctx: BaseAudioContext, brown: boolean): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.02 * w) / 1.02;
    data[i] = brown ? last * 3.5 : w;
  }
  if (brown) {
    // Fade the end into the start, or every loop would click.
    const n = Math.floor(ctx.sampleRate * 0.05), base = data.slice(0, n);
    for (let i = 0; i < n; i++) data[data.length - n + i] = data[data.length - n + i] * (1 - i / n) + base[0] * (i / n);
  }
  return buffer;
}
export const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);

export interface ToneOptions { at?: number; freq: number; to?: number; length: number; level: number; type?: OscillatorType; attack?: number; pan?: number; out?: AudioNode; lowpass?: number }
export function tone(g: Graph, o: ToneOptions): void {
  const at = o.at ?? g.ctx.currentTime, osc = g.ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + o.length);
  let node: AudioNode = osc;
  if (o.lowpass) { const f = g.ctx.createBiquadFilter(); f.frequency.value = o.lowpass; node = node.connect(f); }
  shape(g, node, at, o.length, o.level, o.attack ?? 0.004, o.pan, o.out);
  osc.start(at);
  osc.stop(at + o.length + 0.05);
}
export interface NoiseOptions { at?: number; length: number; level: number; filter: BiquadFilterType; freq: number; to?: number; q?: number; attack?: number; pan?: number; out?: AudioNode; brown?: boolean }
export function burst(g: Graph, o: NoiseOptions): void {
  const at = o.at ?? g.ctx.currentTime, src = g.ctx.createBufferSource(), f = g.ctx.createBiquadFilter();
  src.buffer = o.brown ? g.brown : g.white;
  src.loop = true;
  f.type = o.filter;
  f.Q.value = o.q ?? 0.8;
  f.frequency.setValueAtTime(o.freq, at);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + o.length);
  src.connect(f);
  shape(g, f, at, o.length, o.level, o.attack ?? 0.005, o.pan, o.out);
  src.start(at, Math.random() * 2);
  src.stop(at + o.length + 0.05);
}
function shape(g: Graph, from: AudioNode, at: number, length: number, level: number, attack: number, pan = 0, out: AudioNode = g.sfx): void {
  const amp = g.ctx.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + Math.min(attack, length * 0.5));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  let node: AudioNode = from.connect(amp);
  if (pan) { const p = g.ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
  node.connect(out);
}
/** Struck ceramic, glass or metal: a few inharmonic partials. */
export function struck(g: Graph, freq: number, partials: number[], length: number, level: number, at?: number, pan?: number, out?: AudioNode): void {
  partials.forEach((p, i) => tone(g, { at, freq: freq * p, length: length / (1 + i * 0.7), level: level / (1 + i * 1.3), pan, out }));
}
/** A looping noise bed with a gain you steer. */
export function bed(g: Graph, o: { brown?: boolean; filter: BiquadFilterType; freq: number; q?: number; out: AudioNode }): { gain: AudioParam; freq: AudioParam } {
  const src = g.ctx.createBufferSource(), f = g.ctx.createBiquadFilter(), amp = g.ctx.createGain();
  src.buffer = o.brown ? g.brown : g.white;
  src.loop = true;
  f.type = o.filter;
  f.frequency.value = o.freq;
  f.Q.value = o.q ?? 0.7;
  amp.gain.value = 0;
  src.connect(f).connect(amp).connect(o.out);
  src.start();
  return { gain: amp.gain, freq: f.frequency };
}
