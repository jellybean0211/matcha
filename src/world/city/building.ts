import { awning, brickDoor, brickSign, brickWall, brickWindow, cornice, flowerBox, type Opening, PALETTE, railing, shade, signWidth, stoop } from '../../bricks';
import { makeRandom, pick } from '../../rng';
import type { CityBatch } from './cityBatch';
import { roof } from './roofs';
import { FIVE_FOOT_WAY, shophouseFront, shophouseSide } from './shophouse';
import type { BodyKind, RoofKind, Theme } from './themes';

export const GROUND_H = 8.8, FLOOR_H = 7.2;
export interface BuildingSpec {
  w: number; d: number; floors: number; body: BodyKind; roof: RoofKind; seed: number; sign: string | null;
  /** plain: coarser brick and less trim, for rows seen from far away. */
  plain: boolean;
  /** Which brick side walls can be seen. Local axes, looking from the street the right side is +x. */
  sides: 'left' | 'right' | 'both' | 'none';
  wall: number;
  /** Keeps tall roof furniture off. */
  low?: boolean;
}
interface Ctx { b: CityBatch; s: BuildingSpec; t: Theme; h: number; trim: number; rand: () => number }

/** Front wall at z = 0 facing +z, centred on x, body reaching to z = -d. */
export function building(b: CityBatch, t: Theme, s: BuildingSpec): number {
  const rand = makeRandom(s.seed * 97 + 13);
  const h = GROUND_H + (s.floors - 1) * FLOOR_H;
  const c: Ctx = { b, s, t, h, trim: pick(t.trims, rand()), rand };
  const local = s.body === 'house' || s.body === 'shop', way = local && !s.plain ? FIVE_FOOT_WAY : 0;
  // The core stands back behind the covered walkway on the ground floor.
  if (way) b.block(0, 0, -s.d / 2 - 0.4 - way / 2, s.w - 1.2, GROUND_H, s.d - 0.8 - way, { color: shade(s.wall, -0.1), finish: 'matte' });
  b.block(0, way ? GROUND_H : 0, -s.d / 2 - 0.4, s.w - 1.2, h - (way ? GROUND_H : 0), s.d - 0.8, { color: shade(s.wall, -0.1), finish: 'matte' });
  if (s.body === 'glass') glassFronts(c);
  else if (local) {
    const name = s.sign ? null : t.signs[(s.seed * 5 + 3) % t.signs.length];
    shophouseFront(b, { w: s.w, floors: s.floors, ground: GROUND_H, storey: FLOOR_H, wall: s.wall, trim: c.trim, accent: t.accent, awning: pick(t.awnings, rand()), name, neon: t.neonSigns, plain: s.plain, seed: s.seed, rand });
    sides(c);
  } else {
    front(c);
    sides(c);
  }
  if (!s.plain && !local && s.floors > 2 && s.body !== 'glass') b.block(0, GROUND_H - 0.5, 0.05, s.w + 0.1, 0.5, 0.5, { color: c.trim });
  roof(b, { kind: s.roof, w: s.w, d: s.d, y: h, wall: s.wall, trim: c.trim, color: pick(t.roofColors, rand()), accent: t.accent, plain: s.plain, low: s.low ?? false, sign: s.sign, neon: t.neonSigns, rand });
  return h;
}

function wallAccents(color: number): number[] {
  return [shade(color, 0.07), shade(color, -0.07)];
}
/** Brick spacing. Every wall uses whole studs, so all facings share a few sizes. */
const bond = (plain: boolean) => (plain ? { course: 1.6, brickLength: 4 } : { course: 0.8, brickLength: 2 });

function front({ b, s, t, h, trim, rand }: Ctx): void {
  const { w, plain } = s;
  const columns = Math.max(2, Math.floor((w - 0.5) / 4)), gap = w / columns;
  const xs = Array.from({ length: columns }, (_, i) => (i - (columns - 1) / 2) * gap);
  const openings: Opening[] = [];
  const shopLike = s.body === 'shop' || s.body === 'theatre';
  const doorX = shopLike ? (rand() < 0.5 ? xs[0] : xs[columns - 1]) : s.body === 'house' ? xs[Math.floor(rand() * columns)] : 0;
  const raised = s.body === 'house' && !plain ? 3 : 0;
  const lift = raised * 0.4;
  if (!plain) {
    if (s.body === 'warehouse') openings.push({ x: 0, y: 0, w: 6, h: 6.4 });
    else if (s.body === 'hall') openings.push({ x: 0, y: 0.8, w: 4, h: 6.4 });
    else openings.push({ x: doorX, y: lift, w: 2.5, h: 6.4 });
    if (shopLike) {
      const away = doorX < 0 ? 1 : -1, shopW = Math.round(w - gap - 1.5);
      openings.push({ x: (away * (w - shopW - 1.5)) / 2, y: 1.6, w: shopW, h: 4.8 });
    } else if (s.body === 'house') for (const x of xs) if (x !== doorX) openings.push({ x, y: 2.4, w: 2.5, h: 4 });
    if (s.body === 'warehouse' || s.body === 'hall') for (const x of xs) if (Math.abs(x) > 4.4) openings.push({ x, y: 2.4, w: 2.5, h: 4 });
  }
  const upper = openings.length;
  const winH = t.windows === 'tall' ? 4.8 : plain ? 4.8 : 4;
  for (let f = 1; f < s.floors; f++) for (const x of xs) openings.push({ x, y: GROUND_H + (f - 1) * FLOOR_H + 1.6, w: s.body === 'warehouse' ? 3 : 2.5, h: winH });
  if (plain) for (const x of xs) openings.push({ x, y: 1.6, w: 2.5, h: 4.8 });
  const fitted = brickWall(b, { w, h, color: s.wall, accents: wallAccents(s.wall), openings, seed: s.seed, ...bond(plain) });
  const windowLight = () => pick([PALETTE.warmLight, 0xffd9a8, 0xffb878, 0xffe6c4], rand());

  fitted.forEach((o, i) => {
    if (plain || i >= upper) {
      const shutters = !plain && t.shutters && gap > 4.4 && s.seed % 3 === 0 ? pick(t.shutters, (s.seed % 7) / 7) : null;
      brickWindow(b, { ...o, frame: trim, style: t.windows, light: windowLight(), sill: plain ? null : trim, lintel: plain ? null : shade(trim, -0.03), shutters, curtains: !plain && rand() < 0.35 ? pick([0xd8c8b0, 0xb5523a, 0x7f9fb8], rand()) : null });
      const floor = Math.floor((o.y - GROUND_H) / FLOOR_H) + 1;
      if (plain || i < upper) return;
      const balcony = floor === 1 && Math.abs(o.x) < gap * 0.6 && s.seed % 100 < t.balconies * 100;
      if (balcony) {
        b.block(o.x, o.y - 0.7, 0.9, 4, 0.4, 1.9, { color: trim });
        b.at(o.x, o.y - 0.3, 1.75, 0, () => railing(b, { length: 4, h: 1.5 }));
        for (const side of [-1, 1]) b.at(o.x + side * 1.95, o.y - 0.3, 0.9, Math.PI / 2, () => railing(b, { length: 1.7, h: 1.5 }));
        for (const side of [-1, 1]) b.block(o.x + side * 1.4, o.y - 1.5, 0.5, 0.3, 0.8, 0.9, { color: trim });
      } else if (rand() < t.flowers * 0.5) flowerBox(b, { x: o.x, y: o.y - 0.75, z: 0.85, w: 2.6, seed: Math.floor(rand() * 5) });
      return;
    }
    if (o.h > 6) {
      if (s.body === 'warehouse') {
        for (const side of [-1, 1]) {
          b.block(o.x + (side * o.w) / 4, 0, -0.45, o.w / 2 - 0.08, o.h, 0.3, { color: t.accent });
          for (const y of [0.6, 3, 5.4]) b.block(o.x + (side * o.w) / 4, y, -0.26, o.w / 2 - 0.4, 0.4, 0.12, { color: shade(t.accent, -0.08) });
        }
        b.block(o.x, o.h, 0.1, o.w + 1, 0.8, 0.6, { color: trim });
        b.block(o.x, h - 1.4, 1.2, 0.5, 0.5, 3.2, { color: PALETTE.blackEdge });
        b.flat(o.x, h - 5.4, 2.5, 0.08, 4, 0.08, { color: PALETTE.blackEdge });
        b.block(o.x, h - 5.9, 2.5, 0.5, 0.6, 0.5, { color: PALETTE.gold });
        return;
      }
      b.at(0, o.y, 0, 0, () => brickDoor(b, { x: o.x, w: o.w, h: o.h, color: s.body === 'hall' ? PALETTE.wood : pick([0x2f5a41, 0x8f2f2a, 0x27324a, 0xc78a2c, 0x3f7a74], rand()), frame: trim, transom: true, glazed: shopLike }));
      if (raised) b.at(o.x, 0, 0, 0, () => stoop(b, { w: 3.6, steps: raised, color: 0xa39a8c }));
      if (s.body === 'hall') b.at(0, 0, 0, 0, () => stoop(b, { w: w * 0.7, steps: 2, color: trim, rail: null }));
      if (s.body === 'house') {
        b.block(o.x, o.y + o.h + 0.2, 0.8, 3.8, 0.35, 1.8, { color: trim });
      }
      return;
    }
    brickWindow(b, { ...o, frame: trim, style: shopLike ? 'shop' : t.windows, light: shopLike ? 0xffd29a : windowLight(), sill: trim });
    if (shopLike) display(b, o, rand);
  });
  if (plain) return;
  if (shopLike) shopFront({ b, s, t, h, trim, rand }, doorX);
  if (s.body === 'hall') columnsAndPediment(b, w, h, trim);
  for (const side of [-1, 1]) for (let y = 0; y < h - 0.8; y += 1.6) if (s.seed % 2) b.block(side * (w / 2 - 0.5), y, 0.02, 1, 0.8, 0.25, { color: trim });
}
/** Goods seen through a shop window. */
function display(b: CityBatch, o: Opening, rand: () => number): void {
  const colors = [0xe0483a, 0xf2c230, 0x4f9a3e, 0x3f88a5, 0xd96ba0, 0xe9dfc6, 0x8a5a3c];
  for (let i = 0; i < Math.floor(o.w / 1.2); i++) {
    const x = o.x - o.w / 2 + 0.7 + i * 1.2, tall = 0.6 + Math.floor(rand() * 3) * 0.4;
    b.block(x, o.y + 0.2, -0.32, 0.7, tall, 0.3, { color: pick(colors, rand()) });
  }
}
function shopFront({ b, s, t, h, rand }: Ctx, doorX: number): void {
  const { w } = s;
  if (s.body === 'theatre') {
    b.block(0, 7, 1.9, w - 1, 2.6, 4, { color: 0x1f1b26 });
    b.block(0, 7.4, 3.94, w - 1.8, 1.8, 0.12, { color: 0xfff2d6, finish: 'neon' });
    const text = pick(['TONIGHT', 'SOLD OUT', 'ACT TWO', 'ENCORE'], rand());
    brickSign(b, text, 0, 7.65, 4, { height: Math.min(1.3, (1.3 * (w - 3)) / signWidth(text, 1.3)), color: 0x1f1b26, depth: 0.14 });
    for (let i = 0; i <= (w - 1) / 1.1; i++) for (const y of [7, 9.5]) b.sphere(-w / 2 + 0.6 + i * 1.1, y, 4, 0.2, { color: 0xffd27a, finish: 'neon' });
    b.mark('pool', 0, 0.05, 4, w, 7);
    if (s.floors > 2) {
      const word = t.signs[s.seed % t.signs.length].replace(/ .*/, '').slice(0, 6), unit = Math.min(2.1, (h - 12) / word.length);
      b.at(w / 2 - 1.2, 11, 1.9, Math.PI / 2, () => {
        b.block(0, -0.3, 0, 2.7, unit * word.length + 0.6, 0.6, { color: t.accent });
        [...word].forEach((ch, i) => { for (const [z, turn] of [[0.3, 0], [-0.3, Math.PI]]) b.at(0, unit * (word.length - 1 - i) + 0.2, z, turn, () => brickSign(b, ch, 0, 0, 0, { height: unit * 0.78, color: 0xffd27a, finish: 'neon', depth: 0.2 })); });
      });
    }
    return;
  }
  const colors = pick(t.awnings, rand());
  awning(b, { x: 0, y: 7.7, w: w - 1, out: 2.8, drop: 1.4, colors });
  b.mark('pool', 0, 0.05, 2.5, w, 6);
  if (!s.sign) {
    const name = t.signs[(s.seed * 5 + 3) % t.signs.length], height = Math.min(0.95, (0.95 * (w - 3)) / signWidth(name, 0.95));
    b.block(0, 7.75, 0.12, w - 0.6, 1.3, 0.3, { color: pick([0x24282a, colors[0], 0x38241a], rand()) });
    brickSign(b, name, 0, 7.75 + (1.3 - height) / 2, 0.27, { height, color: t.neonSigns ? 0xffe2b0 : PALETTE.cream, finish: t.neonSigns ? 'neon' : 'gloss', depth: 0.14 });
  }
  b.block(-Math.sign(doorX) * (w / 2 - 2.4), 0, 1.2, 2.6, 0.8, 1, { color: PALETTE.wood });
  for (let i = 0; i < 3; i++) b.sphere(-Math.sign(doorX) * (w / 2 - 2.4) - 0.8 + i * 0.8, 1.05, 1.2, 0.42, { color: pick([0x4f9a3e, 0xe0483a, 0xe0a030], rand()), faceted: true });
}
function columnsAndPediment(b: CityBatch, w: number, h: number, trim: number): void {
  const count = 4, span = w * 0.62, tall = h - 1.6;
  for (let i = 0; i < count; i++) {
    const x = -span / 2 + (i * span) / (count - 1);
    b.block(x, 0.8, 1.7, 1.5, 0.5, 1.5, { color: trim });
    b.round(x, 1.3, 1.7, 0.58, tall - 1.7, { color: trim, rTop: 0.5, segments: 12 });
    b.block(x, tall - 0.4, 1.7, 1.5, 0.5, 1.5, { color: trim });
  }
  b.block(0, tall + 0.1, 1.2, span + 2.4, 1.2, 2.8, { color: trim });
  for (let i = 0; i < 4; i++) b.block(0, tall + 1.3 + i * 0.8, 1.2, (span + 2) * (1 - i * 0.24), 0.8, 2.4, { color: shade(trim, i % 2 ? -0.02 : 0.01) });
}
function sides({ b, s, t, h, trim, rand }: Ctx): void {
  const list = s.sides === 'both' ? [1, -1] : s.sides === 'right' ? [1] : s.sides === 'left' ? [-1] : [];
  for (const side of [1, -1]) {
    if (list.includes(side) && (s.body === 'house' || s.body === 'shop')) {
      b.at((side * s.w) / 2, 0, -s.d / 2, (side * Math.PI) / 2, () => shophouseSide(b, { w: s.d, h, ground: GROUND_H, storey: FLOOR_H, floors: s.floors, wall: s.wall, trim, accent: t.accent, plain: s.plain, seed: s.seed, rand }));
    } else if (list.includes(side)) {
      b.at((side * s.w) / 2, 0, -s.d / 2, (side * Math.PI) / 2, () => {
        const openings: Opening[] = [];
        for (let f = 0; f < s.floors; f++) for (const x of [-s.d / 4, s.d / 4]) if (rand() < 0.75) openings.push({ x, y: (f ? GROUND_H + (f - 1) * FLOOR_H : 0) + (s.plain ? 1.6 : 2.4), w: 2.5, h: s.plain ? 4.8 : 4 });
        for (const o of brickWall(b, { w: s.d, h, color: s.wall, accents: wallAccents(s.wall), openings, seed: s.seed + 7, ...bond(s.plain) })) brickWindow(b, { ...o, frame: trim, style: t.windows, sill: s.plain ? null : trim, light: pick([PALETTE.warmLight, 0xffb878, 0xffe6c4], rand()) });
        if (!s.plain) {
          b.flat(-s.d / 2 + 1.4, 0, 0.2, 0.3, h, 0.3, { color: PALETTE.blackEdge });
          for (let y = 3; y < h; y += 5) b.flat(-s.d / 2 + 1.4, y, 0.16, 0.6, 0.2, 0.4, { color: PALETTE.blackEdge });
        }
      });
    } else b.block(side * (s.w / 2 - 0.45), 0, -s.d / 2, 0.8, h, s.d, { color: shade(s.wall, -0.03), finish: 'matte' });
  }
}
/** Curtain wall on the front and both sides. */
function glassFronts({ b, s, t, h, trim, rand }: Ctx): void {
  const face = (w: number, plain: boolean) => {
    const columns = Math.round(w / 2), light = [0xffe6c4, 0xd8f0ff, 0xffd9a8];
    b.block(0, 0, -0.55, w, h, 0.5, { color: s.wall });
    for (let f = 0; f < s.floors; f++) {
      const y = f ? GROUND_H + (f - 1) * FLOOR_H : 0, tall = f ? FLOOR_H : GROUND_H;
      b.block(0, y + tall - 1.1, -0.1, w, 1.1, 0.5, { color: f % 2 ? s.wall : shade(s.wall, 0.04) });
      if (!plain) b.studs(0, y + tall - 0.55, 0.1, w - 1, 0.4, { color: s.wall, density: 0 });
      for (let i = 0; i < columns; i++) b.block(-w / 2 + (i + 0.5) * (w / columns), y + 0.15, -0.26, w / columns - 0.1, tall - 1.3, 0.1, { color: pick(light, rand()), finish: 'window', bevel: 0.001 });
    }
    for (let i = 0; i <= columns; i++) b.flat(-w / 2 + (i * w) / columns, 0, 0, 0.22, h, 0.45, { color: trim });
  };
  face(s.w, s.plain);
  for (const side of [1, -1]) b.at((side * s.w) / 2, 0, -s.d / 2, (side * Math.PI) / 2, () => face(s.d, true));
  if (s.plain) return;
  b.block(0, 7.2, 1.6, 7, 0.5, 3.4, { color: trim });
  b.block(0, 7.1, 1.6, 6.6, 0.12, 3, { color: 0xfff2d6, finish: 'lamp' });
  for (const x of [-3, 3]) b.round(x, 0, 2.9, 0.2, 7.2, { color: trim, segments: 8 });
  b.at(0, 0, 0.1, 0, () => brickDoor(b, { x: 0, w: 4, h: 6.4, color: 0x24282a, frame: trim, glazed: true }));
  b.mark('pool', 0, 0.05, 3, s.w, 7);
  if (s.seed % 2) b.at(0, GROUND_H, 0, 0, () => cornice(b, { y: -0.4, w: s.w, color: t.accent, studs: false }));
}
