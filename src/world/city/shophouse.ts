/** The Straits shophouse of Kuala Lumpur: pastel plaster, louvred shutters under arched fanlights, and a covered five-foot way at street level. */
import { brickSign, PALETTE, shade, signWidth } from '../../bricks';
import { pick } from '../../rng';
import type { CityBatch } from './cityBatch';

/** Depth of the covered walkway. The building's core must start behind it. */
export const FIVE_FOOT_WAY = 3.6;
const SHUTTERS = [0x2f7a6b, 0x2b6b9c, 0x7a3b2e, 0x3f7f3f, 0xb5532f, 0x5a4a8a];
const NIGHT_LIGHT = [PALETTE.warmLight, 0xffd9a8, 0xffb878, 0xffe6c4];
export interface ShophouseSpec { w: number; floors: number; ground: number; storey: number; wall: number; trim: number; accent: number; awning: readonly [number, number]; name: string | null; neon: boolean; plain: boolean; seed: number; rand: () => number }

/** A pair of louvred shutters, half open on the light inside, under a round-headed fanlight. Origin: centre of the sill. */
function louvres(b: CityBatch, w: number, h: number, color: number, trim: number, plain: boolean, rand: () => number): void {
  const leaf = w / 2 - 0.3, open = rand() < 0.45;
  b.block(0, -0.35, 0.22, w + 0.9, 0.35, 0.7, { color: trim });
  b.block(0, 0, 0.02, w + 0.4, h, 0.24, { color: trim });
  b.block(0, 0.1, 0.12, w, h - 0.2, 0.12, { color: pick(NIGHT_LIGHT, rand()), finish: 'window', bevel: 0.001 });
  b.round(0, h, 0.02, w / 2 + 0.2, 0.26, { color: trim, rot: [Math.PI / 2, 0, 0], segments: 18 });
  b.round(0, h, 0.1, w / 2 - 0.1, 0.24, { color: pick(NIGHT_LIGHT, rand()), finish: 'window', rot: [Math.PI / 2, 0, 0], segments: 18 });
  for (const a of [-0.8, 0, 0.8]) b.block(Math.sin(a) * w * 0.16, h + 0.02, 0.36, 0.12, w * 0.42, 0.1, { color: trim, rot: [0, 0, -a] });
  b.block(0, h - 0.12, 0.3, w + 0.5, 0.26, 0.34, { color: trim });
  for (const side of [-1, 1]) {
    const turn = open ? side * 1.15 : 0, x = open ? side * (w / 2 + 0.12) : side * (w / 4), z = open ? 0.62 : 0.34;
    b.at(x, 0.12, z, turn, () => {
      b.block(0, 0, 0, leaf + 0.14, h - 0.36, 0.14, { color: shade(color, -0.06) });
      const slats = plain ? 5 : 8, step = (h - 0.7) / slats;
      for (let i = 0; i < slats; i++) b.block(0, 0.2 + i * step, 0.09, leaf - 0.16, step * 0.62, 0.14, { color: shade(color, i % 2 ? 0.05 : 0.02), rot: [-0.35, 0, 0] });
    });
  }
}
/** Front at z = 0 facing +z, centred on x. */
export function shophouseFront(b: CityBatch, s: ShophouseSpec): void {
  const { w, floors, ground, storey, wall, trim, plain, rand } = s, h = ground + (floors - 1) * storey, bays = Math.max(2, Math.round(w / 4.6)), gap = w / bays, shutter = SHUTTERS[s.seed % SHUTTERS.length], light = shade(wall, 0.09);
  const xs = Array.from({ length: bays }, (_, i) => (i - (bays - 1) / 2) * gap);
  // Upper wall in plaster panels, with a moulding on every floor.
  for (let f = 1; f < floors; f++) {
    const y = ground + (f - 1) * storey;
    b.block(0, y, -0.3, w, storey, 0.6, { color: shade(wall, f % 2 ? 0 : 0.015) });
    b.block(0, y, 0.14, w + 0.1, 0.5, 0.5, { color: trim });
    b.block(0, y + 0.5, 0.06, w, 0.22, 0.32, { color: light });
    for (const x of xs) {
      b.at(x, y + 1.7, 0, 0, () => louvres(b, plain ? 2.5 : 2.7, 3.3, shutter, trim, plain, rand));
      if (!plain) b.block(x, y + 0.86, 0.08, 2.4, 0.42, 0.14, { color: s.seed % 2 ? shutter : light });
    }
    if (!plain) for (let i = 0; i <= bays; i++) b.block(-w / 2 + i * gap, y + 0.7, 0.08, 0.6, storey - 0.9, 0.36, { color: light });
  }
  if (plain) {
    b.block(0, 0, -0.3, w, ground, 0.6, { color: shade(wall, -0.03) });
    b.block(0, 0, -0.05, w, 1.2, 0.5, { color: shade(trim, -0.12) });
    for (const x of xs) b.at(x, 2.2, 0, 0, () => louvres(b, 2.5, 3.9, shutter, trim, true, rand));
    return;
  }
  // The five-foot way: pillars in front, folding doors and warm light behind.
  const back = -FIVE_FOOT_WAY + 0.2;
  b.block(0, 0, back / 2, w, 0.12, FIVE_FOOT_WAY, { color: 0xb5613c });
  for (let i = 0; i < Math.round(w / 1.2); i++) for (let k = 0; k < 3; k++) b.block(-w / 2 + 0.6 + i * 1.2, 0.11, -0.7 - k * 1.2, 0.56, 0.03, 0.56, { color: (i + k) % 2 ? PALETTE.cream : 0x6fa79a, rot: [0, Math.PI / 4, 0] });
  b.block(0, 0, back - 0.1, w, ground, 0.4, { color: shade(wall, -0.06) });
  b.block(0, 0.4, back + 0.14, w - 2.2, 5.4, 0.12, { color: 0xffd29a, finish: 'window', bevel: 0.001 });
  const doors = Math.round((w - 2.2) / 1.3);
  for (let i = 0; i <= doors; i++) if (s.seed % 3 === 0 || i < doors * 0.3 || i > doors * 0.7) b.block(-(w - 2.2) / 2 + (i * (w - 2.2)) / doors, 0.2, back + 0.4, 0.9, 5.8, 0.16, { color: shade(shutter, (i % 2) * 0.05), rot: [0, i % 2 ? 0.5 : -0.5, 0] });
  b.block(0, ground - 1.9, -FIVE_FOOT_WAY / 2, w, 1.9, FIVE_FOOT_WAY, { color: wall });
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) {
    b.block(x, 0, -0.5, 1, ground - 1.6, 1, { color: light });
    b.block(x, 0, -0.5, 1.3, 0.9, 1.3, { color: shade(trim, -0.1) });
    b.block(x, ground - 2.3, -0.5, 1.4, 0.4, 1.4, { color: trim });
  }
  if (s.name) {
    const height = Math.min(1.05, (1.05 * (w - 2)) / signWidth(s.name, 1.05));
    b.block(0, ground - 1.75, 0.12, w - 0.8, 1.5, 0.26, { color: pick([0x24282a, 0x8f2f2a, 0x1f4f46, s.accent], rand()) });
    b.block(0, ground - 1.85, 0.16, w - 0.5, 0.14, 0.3, { color: PALETTE.gold });
    b.block(0, ground - 0.25, 0.16, w - 0.5, 0.14, 0.3, { color: PALETTE.gold });
    brickSign(b, s.name, 0, ground - 1.75 + (1.5 - height) / 2, 0.26, { height, color: s.neon ? 0xffe2b0 : PALETTE.cream, finish: s.neon ? 'neon' : 'gloss', depth: 0.14 });
  }
  // Two hanging lanterns, a canvas blind and pots by the pillars.
  for (const side of [-1, 1]) b.round(side * w * 0.2, ground - 3.2, -1.4, 0.4, 0.9, { color: s.accent, finish: 'lamp', segments: 12 });
  if (s.seed % 2) for (let i = 0; i < 6; i++) b.block(-w / 2 + 1.6 + ((i + 0.5) * (w - 3.2)) / 6, ground - 4.2, -0.35, (w - 3.2) / 6, 2.4, 0.08, { color: s.awning[i % 2], rot: [0.12, 0, 0] });
  for (const side of [-1, 1]) {
    b.round(side * (w / 2 - 1.7), 0.1, 0.5, 0.42, 0.7, { color: 0xb5613c, rTop: 0.55, segments: 12 });
    for (let i = 0; i < 9; i++) b.leaf(side * (w / 2 - 1.7) + Math.cos(i * 2.4) * 0.3, 0.95 + (i % 3) * 0.25, 0.5 + Math.sin(i * 2.4) * 0.3, 0.8, { color: pick(PALETTE.leafSpring, rand()), rot: [-0.7, Math.PI / 2 - i * 2.4, 0] });
  }
  b.mark('pool', 0, 0.05, 1.5, w, 7);
  if (h > 20 && s.seed % 4 === 0) b.block(w / 2 - 0.2, ground + 1.2, 1.1, 0.3, 5.4, 1.9, { color: s.accent });
}
/** Plastered end wall facing +z, `w` wide, with a faded advert, a few windows and air conditioners. */
export function shophouseSide(b: CityBatch, s: { w: number; h: number; ground: number; storey: number; floors: number; wall: number; trim: number; accent: number; plain: boolean; seed: number; rand: () => number }): void {
  const { w, h, rand } = s;
  for (let y = 0, i = 0; y < h - 0.01; y += 2.4, i++) b.block(0, y, -0.3, w, Math.min(2.4, h - y) - 0.03, 0.6, { color: shade(s.wall, ((i * 5 + s.seed) % 3) * 0.012 - 0.02) });
  b.block(0, 0, 0.05, w, 1.3, 0.2, { color: shade(s.trim, -0.14) });
  const advert = !s.plain && s.floors > 2;
  if (advert) {
    const [word, second] = pick([['TEH', 'TARIK'], ['KOPI', 'O'], ['MATCHA', 'AIS'], ['ROTI', 'BAKAR'], ['MILO', 'AIS']], rand()), panel = Math.min(12, w - 4);
    b.block(0, s.ground + 0.6, 0.04, panel, 8.4, 0.1, { color: s.accent });
    b.block(0, s.ground + 1, 0.08, panel - 0.8, 7.6, 0.1, { color: PALETTE.cream });
    const fit = (text: string, most: number) => Math.min(most, (most * (panel - 2)) / signWidth(text, most));
    brickSign(b, word, 0, s.ground + 5, 0.12, { height: fit(word, 2.8), color: s.accent, depth: 0.1 });
    brickSign(b, second, 0, s.ground + 1.7, 0.12, { height: fit(second, 2.4), color: 0x24282a, depth: 0.1 });
  }
  for (let f = 0; f < s.floors; f++) for (const x of [-w / 3, w / 3]) {
    if ((advert && f > 0) || rand() < 0.3) continue;
    const y = f ? s.ground + (f - 1) * s.storey + 1.8 : 2.6;
    b.at(x, y, 0, 0, () => louvres(b, 2.3, 2.8, SHUTTERS[s.seed % SHUTTERS.length], s.trim, true, rand));
    if (rand() < 0.45) { b.block(x + 2.6, y - 0.2, 0.7, 1.9, 1.4, 1.1, { color: 0xdfe3e4 }); b.round(x + 2.5, y + 0.5, 1.2, 0.5, 0.12, { color: 0x6b7278, rot: [Math.PI / 2, 0, 0], segments: 14 }); }
  }
  b.flat(-w / 2 + 1, 0, 0.2, 0.3, h, 0.3, { color: 0x6b7278 });
}
