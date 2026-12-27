import type { BrickBatch } from './batch';
import type { Finish } from './materials';

/** 5 × 7 brick font, rows top to bottom, 5 bits each. */
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31], '3': [30, 1, 1, 14, 1, 1, 30], '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [14, 16, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 4, 4, 4], '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 1, 14],
  '&': [12, 18, 20, 8, 21, 18, 13], "'": [4, 4, 8, 0, 0, 0, 0], '-': [0, 0, 0, 14, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12],
  '!': [4, 4, 4, 4, 4, 0, 4], $: [4, 15, 20, 14, 5, 30, 4], '%': [25, 25, 2, 4, 8, 19, 19], '+': [0, 4, 4, 31, 4, 4, 0], '/': [1, 1, 2, 4, 8, 16, 16],
};
const columns = (ch: string) => (ch === ' ' ? 3 : 5);
export function signWidth(text: string, height: number): number {
  const unit = height / 7;
  return ([...text.toUpperCase()].reduce((s, ch) => s + columns(ch) + 1, 0) - 1) * unit;
}
export interface SignOptions {
  height: number; color: number; finish?: Finish; depth?: number;
  /** Backing board behind the letters. */
  board?: { color: number; pad?: number; finish?: Finish; depth?: number };
  /** Bolts posts below the sign, for rooftops. */
  legs?: { height: number; color: number };
}
/** Raised letters centred on x, bottom at y, facing +z, back at z. Unknown characters are blank. */
export function brickSign(b: BrickBatch, text: string, x: number, y: number, z: number, o: SignOptions): void {
  const unit = o.height / 7;
  const depth = o.depth ?? unit * 1.4;
  const width = signWidth(text, o.height);
  const pad = o.board?.pad ?? unit * 1.5;
  const base = y + (o.legs?.height ?? 0) + (o.board ? pad : 0);
  const boardDepth = o.board?.depth ?? unit;
  b.at(x, base, z, 0, () => {
    let left = -width / 2;
    for (const ch of text.toUpperCase()) {
      const rows = FONT[ch];
      rows?.forEach((bits, row) => {
        for (let col = 0; col < 5;) {
          if (!(bits & (16 >> col))) { col++; continue; }
          let run = 1;
          while (col + run < 5 && bits & (16 >> (col + run))) run++;
          b.block(left + (col + run / 2) * unit, (6 - row) * unit, (o.board ? boardDepth : 0) + depth / 2, run * unit, unit, depth, { color: o.color, finish: o.finish, bevel: unit * 0.14 });
          col += run;
        }
      });
      left += (columns(ch) + 1) * unit;
    }
    if (o.board) b.block(0, -pad, boardDepth / 2, width + pad * 2, o.height + pad * 2, boardDepth, { color: o.board.color, finish: o.board.finish ?? 'matte' });
    if (o.legs) {
      const drop = (o.board ? pad : 0) + o.legs.height;
      const posts = Math.max(2, Math.round(width / 5));
      for (let i = 0; i < posts; i++) {
        const px = -width * 0.42 + (i * width * 0.84) / (posts - 1);
        b.block(px, -drop, boardDepth / 2, 0.3, o.legs.height + 0.05, 0.3, { color: o.legs.color, finish: 'metal' });
        b.block(px, -drop, -0.5, 0.2, o.legs.height * 1.2, 0.2, { color: o.legs.color, finish: 'metal', rot: [0.35, 0, 0] });
      }
    }
  });
}
