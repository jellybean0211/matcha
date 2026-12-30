/** Flat illustrations for the office tabs. Scenes share a 96 × 64 stage, glyphs a 20 × 20 one. */
import type { CapexLine, EventKind, FloorId, FurnitureKind, ReviewCause, ReviewReply, StockId, SupplierId, UpgradeId, WallId } from '../../contract';
import { DISTRICTS } from '../../data';
import { photo, portrait } from '../../render/photos';
import { h, Html } from './html';

const G = '#9ccb5f', DG = '#5f8f35', WOOD = '#d8b27c', DW = '#8a5f3a', CREAM = '#f1efe6', STEEL = '#b9c3bf', DS = '#6d7874', K = '#4a5650', DK = '#333d38', GOLD = '#e6c25a', RED = '#d9485a', BLUE = '#8fc6dc', DB = '#4d86a8', PINK = '#ec9fb2', SKIN = '#e3ab80', BROWN = '#a9713f';
const rect = (x: number, y: number, w: number, hh: number, fill: string, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${r}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const fill = (d: string, color: string) => `<path d="${d}" fill="${color}"/>`;
const line = (d: string, color: string, width = 2) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const move = (x: number, y: number, s: number, body: string) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const shade = (x = 48, w = 30, y = 58) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="3" fill="#000" opacity=".28"/>`;
const steam = (x: number, y: number) => line(`M${x} ${y} q-3 -4 0 -7 t0 -7 M${x + 8} ${y} q-3 -4 0 -7 t0 -7`, 'rgb(241 239 230 / .55)', 1.8);
const tick = (x: number, y: number, r = 9) => dot(x, y, r, G) + line(`M${x - r * 0.45} ${y} l${r * 0.33} ${r * 0.36} l${r * 0.6} ${-r * 0.7}`, '#10160a', r * 0.27);
const cross = (x: number, y: number, r = 9) => dot(x, y, r, RED) + line(`M${x - r * 0.36} ${y - r * 0.36} l${r * 0.72} ${r * 0.72} m0 ${-r * 0.72} l${-r * 0.72} ${r * 0.72}`, CREAM, r * 0.27);
const coin = (x: number, y: number, r = 8) => dot(x, y, r, '#b78f2e') + dot(x, y - r * 0.12, r * 0.9, GOLD) + line(`M${x} ${y - r * 0.55} v${r * 0.9} M${x + r * 0.28} ${y - r * 0.38} q${-r * 0.55} ${-r * 0.2} ${-r * 0.55} ${r * 0.12} t${r * 0.55} ${r * 0.24} t${-r * 0.6} ${r * 0.14}`, '#8a6a1c', r * 0.15);
const person = (x: number, y: number, top: string, s = 1, skin = SKIN, hair = '#3b2417') => move(x, y, s, fill('M-9 22 Q-9 7 0 7 Q9 7 9 22 Z', top) + dot(0, 0, 7, skin) + fill('M-7 0 Q-7 -8 0 -8 Q7 -8 7 0 Q3 -4 -7 0 Z', hair));
const bowl = (x: number, y: number, s = 1) => move(x, y, s, fill('M-17 0 H17 Q16 16 6 18 H-6 Q-16 16 -17 0 Z', K) + oval(0, 0, 17, 5, DK) + oval(0, 0.6, 14.5, 3.8, G));
const cup = (x: number, y: number, s = 1, drink = G) => move(x, y, s, line('M10 4 h3 q4 0 4 5 t-4 5 h-4', CREAM, 3) + fill('M-11 0 H11 V12 Q11 19 4 19 H-4 Q-11 19 -11 12 Z', CREAM) + oval(0, 0, 11, 3.2, '#d9d5c6') + oval(0, 0.4, 9, 2.3, drink));
const tin = (body: string, lid: string, mark: string) => shade(48, 24) + rect(30, 18, 36, 40, body, 4) + rect(28, 11, 40, 10, lid, 4) + rect(35, 28, 26, 20, CREAM, 3) + mark;
const leaf = (x: number, y: number, s: number, color = G) => move(x, y, s, fill('M0 9 Q-9 2 0 -9 Q9 2 0 9 Z', color) + line('M0 8 V-4', 'rgb(0 0 0 / .3)', 1.2));
const kettle = (body: string, trim: string) => line('M37 24 Q48 4 62 24', trim, 4) + fill('M34 26 H64 L69 52 Q69 57 64 57 H34 Q29 57 29 52 Z', body) + rect(37, 21, 24, 6, trim, 3) + dot(49, 19, 3, trim);
const crate = (x: number, y: number, s = 1) => move(x, y, s, rect(0, 0, 20, 16, WOOD, 2) + rect(8, 0, 4, 16, '#c1965c') + rect(5, 7, 10, 5, CREAM, 1));
const machine = (body: string) => shade(48, 24) + rect(29, 8, 38, 50, body, 5);
const cloud = (x: number, y: number, s = 1, color = '#d5dcd8') => move(x, y, s, dot(-9, 2, 7, color) + dot(0, -3, 10, color) + dot(10, 2, 7, color) + rect(-10, 1, 21, 8, color, 4));
const sun = (x: number, y: number, r = 11) => dot(x, y, r, GOLD) + line(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `M${(x + Math.cos(a) * (r + 4)).toFixed(1)} ${(y + Math.sin(a) * (r + 4)).toFixed(1)} L${(x + Math.cos(a) * (r + 8)).toFixed(1)} ${(y + Math.sin(a) * (r + 8)).toFixed(1)}`; }).join(''), GOLD, 2.6);
const flake = (x: number, y: number, r: number) => line([0, 1, 2].map((i) => { const a = (i * Math.PI) / 3, c = Math.cos(a) * r, s = Math.sin(a) * r; return `M${(x - c).toFixed(1)} ${(y - s).toFixed(1)} L${(x + c).toFixed(1)} ${(y + s).toFixed(1)}`; }).join(''), '#dff1f8', 2);
const awning = (x: number, y: number, w: number, a: string, b: string) => Array.from({ length: 6 }, (_, i) => fill(`M${x + (i * w) / 6} ${y} h${w / 6} v7 a${w / 12} ${w / 12} 0 0 1 ${-w / 6} 0 Z`, i % 2 ? b : a)).join('');
const store = (wall: string, a: string, b: string, extra = '') => shade(48, 34) + rect(20, 12, 56, 46, wall, 3) + awning(16, 22, 64, a, b) + rect(26, 36, 24, 15, '#ffe2a6', 2) + rect(57, 36, 12, 22, DK, 2) + dot(66, 47, 1.2, GOLD) + extra;
const clipboard = (mark: string) => shade(48, 22) + rect(30, 9, 36, 49, WOOD, 4) + rect(34, 15, 28, 39, CREAM, 2) + rect(41, 5, 14, 8, STEEL, 3) + line('M39 24 h18 M39 31 h18 M39 38 h10', '#aab0a4', 2.4) + mark;
const truck = (body: string, tag = '') => shade(48, 38) + rect(12, 20, 46, 32, body, 3) + fill('M58 30 h13 l11 11 v11 H58 Z', DB) + fill('M62 33 h8 l7 8 H62 Z', '#cfe9f3') + rect(10, 50, 74, 4, DK, 2) + dot(26, 54, 6, '#1d2320') + dot(26, 54, 2.4, STEEL) + dot(69, 54, 6, '#1d2320') + dot(69, 54, 2.4, STEEL) + tag;
const phone = (screen: string) => shade(48, 18) + rect(33, 5, 30, 54, DK, 5) + rect(36, 10, 24, 42, CREAM, 2) + dot(48, 55.500, 1.6, STEEL) + screen;
const starShape = (x: number, y: number, s: number, color = GOLD) => move(x, y, s, fill('M0 -10 L2.900 -3.200 L10 -2.700 L4.600 2 L6.300 9 L0 5.200 L-6.300 9 L-4.600 2 L-10 -2.700 L-2.900 -3.200 Z', color));

const scene = (body: string): Html => new Html(`<svg class="o-scene" viewBox="0 0 96 64" aria-hidden="true">${body}</svg>`);
/** The photo of the real model once it is taken, the drawing until then. */
const pictured = (id: Parameters<typeof photo>[0], drawing: Html): Html => { const url = photo(id); return url ? new Html(`<svg class="o-scene" viewBox="0 0 96 64" aria-hidden="true"><image href="${url}" width="96" height="64"/></svg>`) : drawing; };
const scenes = <T extends string>(set: Record<T, string>) => (id: T): Html => scene(set[id]);

const upgradeDrawing = scenes<UpgradeId>({
  whisk: shade(48, 22) + fill('M38 28 Q31 46 34 57 H62 Q65 46 58 28 Z', '#e8cf9f') + line('M40 30 Q35 46 38 57 M44 30 Q42 46 43 57 M48 30 V57 M52 30 Q54 46 53 57 M56 30 Q61 46 58 57', DW, 1.2) + rect(38, 6, 20, 20, WOOD, 4) + rect(38, 13, 20, 2, '#b58a50') + rect(37, 25, 22, 5, DG, 2),
  sieve: line('M66 22 H88', WOOD, 6) + fill('M18 22 H68 Q64 42 43 42 Q22 42 18 22 Z', STEEL) + line('M25 28 H61 M29 34 H57 M32 23 L38 41 M43 23 V42 M54 23 L48 41', DS, 1.1) + oval(43, 22, 25, 5, '#dfe6e2') + oval(43, 22, 21, 3.4, G) + `<g fill="${G}">${[[33, 47], [40, 50], [47, 47], [54, 51], [36, 55], [44, 57], [51, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700"/>`).join('')}</g>`,
  gooseneck: shade(50, 28) + line('M32 48 Q17 46 19 28 Q20 17 10 18', STEEL, 5) + line('M66 28 Q84 28 80 46 Q78 52 68 50', DW, 5) + kettle(STEEL, DS) + line('M9 23 v8', BLUE, 2.6) + rect(38, 33, 4, 16, 'rgb(255 255 255 / .4)', 2),
  insulated: shade(48, 20) + rect(33, 16, 30, 42, '#3f7a74', 6) + rect(33, 24, 30, 5, '#cfd8d4') + rect(37, 5, 22, 12, STEEL, 4) + line('M63 24 h6 q5 0 5 6 v12 q0 6 -5 6 h-6', DK, 4.4) + rect(38, 33, 4, 20, 'rgb(255 255 255 / .35)', 2) + fill('M53 34 q6 6 4 11 q-2 4 -5 4 t-5 -4 q-1 -4 2 -6 q1 2 2 2 q3 -2 2 -7 Z', '#f0a04d'),
  'second-tray': shade(48, 40) + fill('M6 46 H90 L84 54 H12 Z', WOOD) + rect(4, 43, 88, 5, '#c1965c', 2.5) + cup(30, 24, 1.05) + cup(64, 24, 1.05, BROWN) + steam(26, 17) + steam(60, 17),
  terrace: shade(48, 36) + line('M48 12 V56', CREAM, 3) + fill('M14 26 Q20 6 48 5 Q76 6 82 26 Z', G) + fill('M34 26 Q36 9 48 5 Q60 9 62 26 Z', CREAM) + oval(48, 42, 17, 3.6, WOOD) + line('M20 36 V56 M20 47 H31 V56 M76 36 V56 M76 47 H65 V56', DW, 3.4),
  neon: rect(12, 10, 72, 40, '#1b2220', 6) + `<rect x="16" y="14" width="64" height="32" rx="5" fill="none" stroke="#ff7fa8" stroke-width="2.600"/><rect x="16" y="14" width="64" height="32" rx="5" fill="none" stroke="#ff7fa8" stroke-width="7" opacity=".22"/>` + line('M36 25 H54 V31 Q54 38 47 38 H43 Q36 38 36 31 Z M54 27 h3 q3 0 3 3 t-3 3 h-3', '#c9ff8a', 2.6) + line('M42 21 q-2 -2 0 -4 M48 21 q-2 -2 0 -4', '#c9ff8a', 2) + line('M28 50 V60 M68 50 V60', DS, 3),
});
export const courseArt = (index: number): Html => scene([
  shade(42, 24) + bowl(40, 36, 1.2) + `<g transform="rotate(28 58 26)">${rect(52, 4, 11, 13, WOOD, 3)}${fill('M52 17 H63 L66 34 H49 Z', '#e8cf9f')}${line('M54 19 L52 33 M57.500 19 V33 M61 19 L63 33', DW, 1)}</g>`,
  shade(48, 32) + cup(34, 34, 1.15) + steam(30, 27) + rect(63, 8, 10, 38, CREAM, 5) + dot(68, 48, 8, CREAM) + dot(68, 48, 5.5, RED) + rect(66, 22, 4, 26, RED, 2) + line('M75 14 h4 M75 21 h4 M75 28 h4', STEEL, 2),
  shade(48, 36) + rect(60, 6, 20, 38, CREAM, 1) + rect(57, 4, 26, 4, DW, 2) + rect(57, 43, 26, 4, DW, 2) + dot(70, 20, 6, RED) + line('M65 32 h10 M67 37 h6', K, 2) + bowl(32, 36, 1.1) + steam(28, 28),
  `<clipPath id="uji"><rect width="96" height="64" rx="8"/></clipPath><g clip-path="url(#uji)">` + rect(0, 0, 96, 64, '#bfe0ea') + dot(70, 17, 9, GOLD) + fill('M0 38 Q24 14 50 36 T96 28 V64 H0 Z', '#7aa84a') + fill('M0 50 Q30 34 60 48 T96 44 V64 H0 Z', DG) + line('M4 53 Q30 40 58 53 M10 60 Q36 47 66 60 M62 53 Q78 48 94 52', G, 3.4) + '</g>',
  shade(48, 32) + rect(16, 8, 64, 44, GOLD, 4) + rect(20, 12, 56, 36, CREAM, 2) + line('M32 21 H64 M28 29 H68 M34 36 H52', '#aab0a4', 2.4) + fill('M61 42 l-4 17 l7 -4 l7 4 l-4 -17 Z', RED) + dot(64, 40, 8, RED) + starShape(64, 40, 0.5, CREAM),
][index]);
const stockDrawing = scenes<StockId>({
  'matcha-daily': tin(DG, '#3f6324', leaf(48, 38, 0.95)),
  'matcha-premium': tin('#2b3a33', GOLD, leaf(48, 38, 0.95) + starShape(66, 16, 0.9)),
  hojicha: tin(BROWN, '#6b4021', leaf(48, 38, 0.95, '#8a5f3a')),
  milk: shade(48, 20) + fill('M33 22 L40 9 H56 L63 22 V58 H33 Z', CREAM) + fill('M33 22 L40 9 H56 L63 22 Z', '#d9d5c6') + rect(40, 4, 16, 6, BLUE, 2) + rect(33, 32, 30, 15, BLUE) + fill('M48 34 q5 6 5 8 a5 4 0 0 1 -10 0 q0 -2 5 -8 Z', CREAM),
  strawberry: shade(48, 32) + [[34, 34, 1], [62, 34, 1], [48, 30, 1.15]].map(([x, y, s]) => move(x, y, s, fill('M0 24 Q-15 12 -12 1 Q-8 -6 0 -3 Q8 -6 12 1 Q15 12 0 24 Z', RED) + fill('M-9 -3 L0 -9 L9 -3 L4 2 L0 -1 L-4 2 Z', G) + `<g fill="#ffd9a8">${[[-5, 6], [4, 7], [0, 13], [-4, 1], [6, 2]].map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx=".9" ry="1.400"/>`).join('')}</g>`)).join(''),
  sesame: shade(48, 28) + fill('M24 36 H72 Q70 56 56 58 H40 Q26 56 24 36 Z', CREAM) + oval(48, 36, 24, 7, '#d9d5c6') + oval(48, 35, 20, 6, '#262b29') + `<g fill="#8b9189">${[[38, 34], [45, 32], [52, 36], [58, 33], [42, 37], [50, 31]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.300" ry="1.200" transform="rotate(${x * 7} ${x} ${y})"/>`).join('')}</g>`,
  packaging: shade(48, 32) + [28, 48, 68].map((x, i) => move(x, 16 + (i === 1 ? -4 : 2), 1, fill(`M-9 0 H9 L6.500 ${i === 1 ? 46 : 40} H-6.500 Z`, CREAM) + rect(-11, -4, 22, 5, K, 2) + fill('M-8.200 14 H8.200 L7.200 27 H-7.200 Z', G))).join(''),
});
const plantPot = (color: string) => fill('M36 42 H60 L57 58 H39 Z', color) + rect(34, 39, 28, 5, color, 2);
const furnitureDrawing = scenes<FurnitureKind>({
  'table-one': shade(48, 28) + line('M26 24 V57 M26 42 H40 V57', DW, 4) + oval(62, 34, 18, 4.5, WOOD) + line('M62 37 V56 M54 57 H70', K, 4) + cup(62, 20, 0.62),
  'table-two': shade(48, 38) + line('M14 24 V57 M14 42 H27 V57 M82 24 V57 M82 42 H69 V57', DW, 4) + oval(48, 34, 19, 4.5, WOOD) + line('M48 37 V56 M39 57 H57', K, 4) + cup(40, 20, 0.6) + cup(55, 20, 0.6, BROWN),
  'booth-four': shade(48, 42) + `<g>${rect(6, 16, 16, 40, '#3f7040', 5)}${rect(74, 16, 16, 40, '#3f7040', 5)}${rect(5, 13, 18, 4, GOLD, 2)}${rect(73, 13, 18, 4, GOLD, 2)}${rect(12, 38, 22, 18, '#5a9359', 5)}${rect(62, 38, 22, 18, '#5a9359', 5)}</g>` + rect(30, 30, 36, 5, WOOD, 2.5) + line('M48 35 V57', K, 5) + cup(39, 18, 0.6) + cup(55, 18, 0.6),
  'bamboo-pot': shade(48, 18) + line('M42 42 V8 M49 42 V4 M56 42 V13', DG, 4) + line('M40 27 h4 M47 20 h4 M54 28 h4 M47 32 h4', '#d5e8a8', 1.4) + leaf(35, 14, 0.7) + leaf(62, 11, 0.7) + leaf(56, 6, 0.6) + leaf(34, 27, 0.6) + leaf(64, 24, 0.6) + plantPot('#39454c'),
  bonsai: shade(48, 28) + line('M47 44 Q53 36 45 29 Q38 22 50 15', DW, 5) + line('M46 31 Q58 30 64 25', DW, 3.4) + oval(48, 13, 17, 7.5, DG) + oval(67, 23, 12, 5.5, G) + oval(32, 26, 11, 5, G) + fill('M30 45 H66 L61 54 H35 Z', '#3b5260') + rect(28, 54, 40, 4, DW, 1),
  'stone-lantern': shade(48, 20) + dot(48, 7, 3, STEEL) + fill('M26 22 Q48 4 70 22 Z', DS) + rect(36, 22, 24, 15, STEEL, 1) + rect(41, 24, 14, 11, '#ffd77e', 1) + rect(32, 37, 32, 5, DS, 2) + rect(43, 42, 10, 11, STEEL) + rect(35, 53, 26, 5, DS, 2),
  'paper-lamp': `<circle cx="48" cy="24" r="25" fill="#ffd77e" opacity=".14"/>` + shade(48, 18) + line('M38 40 L34 57 M58 40 L62 57', DW, 3) + rect(34, 7, 28, 35, '#ffe9b8', 7) + line('M34 16 H62 M34 25 H62 M34 34 H62', '#d9a94f', 1.4),
  'tea-shelf': shade(48, 32) + rect(18, 6, 60, 52, DW, 3) + rect(22, 10, 52, 20, '#4d3424') + rect(22, 34, 52, 20, '#4d3424') + [[25, 16, DG], [38, 16, GOLD], [51, 16, RED], [63, 16, BLUE], [25, 40, CREAM], [38, 40, BROWN], [51, 40, G], [63, 40, '#3f7a74']].map(([x, y, c]) => rect(+x, +y, 9, 14, String(c), 2) + rect(+x - 0.5, +y - 2, 10, 4, STEEL, 1.5)).join(''),
  'zen-garden': fill('M18 26 H78 L92 56 H4 Z', DW) + fill('M21 29 H75 L87 53 H9 Z', '#e9dcb8') + line('M17 48 Q36 38 48 46 T82 47 M19 42 Q36 33 50 40 T79 41 M22 36 Q38 29 50 34 T75 35', '#c9b98d', 1.7) + oval(33, 38, 9, 6, DS) + oval(31, 36, 6, 3.4, STEEL) + oval(66, 45, 6, 4, DS) + leaf(41, 32, 0.6),
  'koi-tank': shade(48, 38) + rect(10, 12, 76, 38, '#2f6f86', 4) + rect(13, 17, 70, 30, DB, 2) + move(35, 30, 1, oval(0, 0, 11, 5, '#f0793d') + fill('M10 0 L18 -5 V5 Z', '#f0793d') + oval(-1, -1, 4, 3, CREAM) + dot(-7, -1, 1, DK)) + move(62, 38, -0.85, oval(0, 0, 11, 5, CREAM) + fill('M10 0 L18 -5 V5 Z', CREAM) + oval(2, 0, 4, 3, RED) + dot(-7, 1, 1, DK)) + line('M74 46 q-4 -8 0 -14 M79 46 q-3 -6 0 -10', G, 2.4) + dot(20, 26, 1.6, '#cfe9f3') + dot(23, 21, 1.2, '#cfe9f3') + rect(14, 50, 68, 7, DW, 2),
  'record-player': shade(48, 34) + rect(14, 26, 68, 28, DW, 5) + oval(43, 33, 25, 10, '#1b1f1d') + oval(43, 33, 17, 6.6, '#303634') + oval(43, 33, 7, 2.8, RED) + line('M76 28 L70 40 L58 37', STEEL, 3) + dot(74, 47, 2.6, GOLD) + line('M26 13 V4 L34 2 V11', G, 2.4) + dot(23.5, 13, 3, G) + dot(31.5, 11, 3, G),
  'cat-tree': shade(48, 28) + rect(43, 34, 9, 22, WOOD) + line('M43 39 h9 M43 44 h9 M43 49 h9', '#b58a50', 1.5) + rect(26, 54, 44, 5, K, 2) + rect(30, 31, 36, 5, K, 2) + line('M63 28 Q76 26 72 14', '#f0a04d', 4.4) + oval(50, 23, 14, 9, '#f0a04d') + dot(38, 16, 8.5, '#f0a04d') + fill('M31 12 L31 3 L38 8 Z M45 12 L45 3 L38 8 Z', '#f0a04d') + dot(35, 15, 1.3, DK) + dot(41, 15, 1.3, DK) + line('M36 19 q2 2 4 0', DK, 1.2) + line('M48 15 v5 M53 15 v5', '#b86a22', 2),
});
export const supplierArt = scenes<SupplierId>({
  'morning-leaf': store('#6f8f7a', G, CREAM, leaf(48, 16, 0.6)),
  dockside: fill('M0 50 Q12 45 24 50 T48 50 T72 50 T96 50 V64 H0 Z', DB) + fill('M10 38 H86 L77 53 H20 Z', '#8f3b32') + [[22, 25, GOLD], [36, 25, G], [50, 25, BLUE], [29, 13, RED], [43, 13, CREAM]].map(([x, y, c]) => rect(+x, +y, 13, 12, String(c), 1)).join('') + rect(68, 18, 11, 20, CREAM, 1) + rect(71, 22, 5, 5, DB) + rect(71, 11, 5, 7, DK),
  'green-hollow': dot(74, 14, 8, GOLD) + fill('M0 40 Q22 12 48 34 T96 28 V60 H0 Z', '#7aa84a') + fill('M0 50 Q30 34 58 46 T96 44 V60 H0 Z', DG) + line('M6 53 Q30 42 54 52 M60 54 Q76 48 92 51', G, 3.4) + leaf(48, 20, 1.5),
});
const PEOPLE_TOPS = ['#6fa547', '#4d86a8', '#e8a628'];
const crowd = (n: number) => shade(48, 14 + n * 9) + Array.from({ length: n }, (_, i) => person(48 + (i - (n - 1) / 2) * 23, 27, PEOPLE_TOPS[i], 1.3, ['#e3ab80', '#9c6540', '#fbdcc4'][i], ['#3b2417', '#1c1714', '#b5762f'][i])).join('');
const coins = (n: number) => shade(48, 14 + n * 8) + Array.from({ length: n }, (_, i) => { const x = 48 + (i - (n - 1) / 2) * 23, tall = 2 + i; return Array.from({ length: tall }, (_, k) => oval(x, 54 - k * 6, 10, 4, '#b78f2e') + oval(x, 52 - k * 6, 10, 4, GOLD)).join(''); }).join('');
const boxes = (n: number) => shade(48, 14 + n * 8) + [[38, 41], [16, 41], [60, 41], [27, 24], [49, 24], [38, 7]].slice(0, [1, 3, 6][n - 1]).map(([x, y]) => crate(x, y, 1.05)).join('');
const cap = shade(48, 26) + fill('M48 10 L88 26 L48 42 L8 26 Z', '#8fa39a') + fill('M27 35 V47 Q48 57 69 47 V35 L48 43 Z', '#6b7f76') + line('M48 26 L78 31 V44', GOLD, 2.6) + dot(78, 46, 3.4, GOLD);
/** The same people as in the room, side by side. */
const crew = (n: number): Html => { const all = [0, 1, 2].slice(0, n).map((i) => portrait({ skin: [0xe3ab80, 0xf3c6a2, 0x9c6540][i], hair: (['short', 'bun', 'curly'] as const)[i], hairColor: 0x1c1714, hat: i === 1 ? 'tudung' : 'none', hatColor: 0xd77a96, top: 0x7fb04f, bottom: 0x1b1c1c, apron: 0x232524, scarf: null, bag: null }, 'happy')); return all.every(Boolean) ? scene(all.map((url, i) => `<image href="${url}" x="${48 - 21 + (i - (n - 1) / 2) * 27}" y="10" width="42" height="46"/>`).join('')) : scene(crowd(n)); };
const OPTIONS: Record<string, string> = {
  'pay-below': coins(1), 'pay-market': coins(2), 'pay-above': coins(3), 'roster-lean': crowd(1), 'roster-normal': crowd(2), 'roster-full': crowd(3),
  'training-true': cap + tick(24, 50), 'training-false': `<g opacity=".7">${cap}</g>` + cross(24, 50), 'stockLevel-low': boxes(1), 'stockLevel-normal': boxes(2), 'stockLevel-deep': boxes(3),
};
const REPLY: Record<ReviewReply, string> = {
  apologise: shade(38, 20) + person(36, 28, '#6fa547', 1.5) + fill('M60 8 h24 q5 0 5 5 v12 q0 5 -5 5 h-14 l-8 7 v-7 h-2 q-5 0 -5 -5 v-12 q0 -5 5 -5 Z', CREAM) + fill('M72 26 q-9 -6 -7 -11 q3 -4 7 0 q4 -4 7 0 q2 5 -7 11 Z', RED),
  refund: shade(48, 28) + coin(58, 22, 15) + fill('M14 44 Q30 36 42 44 H58 Q64 44 62 49 H44 H66 L78 41 Q86 40 82 47 L66 58 H14 Z', SKIN) + rect(8, 42, 10, 18, DG, 2),
  ignore: shade(38, 20) + `<g opacity=".65">${person(36, 28, DS, 1.5)}</g>` + fill('M60 8 h24 q5 0 5 5 v12 q0 5 -5 5 h-14 l-8 7 v-7 h-2 q-5 0 -5 -5 v-12 q0 -5 5 -5 Z', K) + dot(65, 19, 2.2, STEEL) + dot(72, 19, 2.2, STEEL) + dot(79, 19, 2.2, STEEL),
  report: shade(48, 22) + line('M34 8 V58', STEEL, 4) + fill('M36 9 H76 L67 21 L76 33 H36 Z', RED),
  argue: shade(48, 30) + person(28, 30, '#6fa547', 1.3) + person(68, 30, RED, 1.3) + fill('M50 6 L42 22 H48 L45 34 L56 17 H50 Z', GOLD),
};
export const optionArt = (key: string, value: string): Html => key === 'supplier' ? supplierArt(value as SupplierId) : key === 'matchaGrade' ? stockArt(value === 'premium' ? 'matcha-premium' : 'matcha-daily')
  : key === 'roster' ? crew(value === 'lean' ? 1 : value === 'normal' ? 2 : 3) : scene(key === 'reviewReply' ? REPLY[value as ReviewReply] : OPTIONS[`${key}-${value}`]);

const fridge = machine('#cfd8d4') + rect(32, 11, 32, 17, '#e6ecea', 3) + rect(32, 31, 32, 24, '#e6ecea', 3) + line('M36 17 v6 M36 36 v9', DS, 2.6);
const boiler = machine(STEEL) + rect(33, 13, 30, 12, DK, 2) + dot(40, 19, 2.6, RED) + dot(48, 19, 2.6, GOLD) + line('M48 32 v7 h8', DS, 4) + cup(56, 44, 0.55);
const smoke = cloud(62, 11, 0.8, '#8b9189') + cloud(76, 5, 0.5, '#6d7874');
const apron = shade(48, 22) + line('M39 12 Q48 0 57 12', STEEL, 2.6) + fill('M38 12 H58 L60 26 H68 L70 56 H26 L28 26 H36 Z', DG) + rect(37, 36, 22, 12, '#3f6324', 2) + rect(41, 18, 14, 6, CREAM, 1);
const EVENTS: Record<EventKind, string> = {
  'late-shipment': truck(CREAM, dot(35, 34, 11, K) + dot(35, 34, 8.6, CREAM) + line('M35 28.500 V34 L39 36', RED, 2.2)),
  'poor-harvest': shade(48, 24) + line('M48 57 V24', DW, 3.4) + leaf(36, 36, 1.3, BROWN) + leaf(60, 32, 1.3, '#8a7a3a') + leaf(48, 17, 1.4, BROWN) + flake(22, 16, 7) + flake(76, 14, 7),
  'price-spike': rect(12, 8, 72, 46, DK, 5) + line('M20 45 L36 38 L48 41 L62 24 L74 15', RED, 4) + fill('M66 12 H78 V24 Z', RED) + coin(29, 21, 7.5),
  'bad-batch': tin('#8a8a4a', '#5f5f33', leaf(48, 38, 0.95, '#a89a55')) + cross(68, 18),
  'fridge-failure': fridge + fill('M30 58 q-8 4 -14 0 q8 -5 14 -4 Z', BLUE) + cross(68, 14), 'equipment-failure': boiler + smoke + cross(30, 14),
  'no-show': apron + cross(70, 16), 'raise-request': coins(3), poaching: store('#cdbfa5', '#e5dac4', '#a89878') + coin(80, 48, 9),
  'staff-conflict': REPLY.argue, 'star-employee': shade(48, 24) + person(48, 32, '#6fa547', 1.5) + starShape(74, 16, 1.1), resignation: apron,
  'street-festival': line('M4 8 Q48 26 92 8', STEEL, 1.6) + [[14, 12, RED], [30, 16, GOLD], [46, 17.5, G], [62, 16, BLUE], [77, 13, PINK]].map(([x, y, c]) => fill(`M${x} ${y} h10 l-5 11 Z`, String(c))).join('') + shade(48, 28) + rect(26, 41, 44, 17, WOOD, 2) + awning(23, 31, 50, RED, CREAM),
  roadworks: shade(48, 32) + fill('M40 12 H52 L63 54 H29 Z', '#f0793d') + fill('M37 24 H55 L57.500 33 H34.500 Z', CREAM) + fill('M32 43 H60 L62 49 H30.500 Z', CREAM) + rect(23, 53, 46, 5, '#c65a26', 2) + fill('M66 58 Q76 42 88 58 Z', DW),
  'transport-strike': shade(48, 36) + rect(18, 12, 60, 40, G, 7) + rect(23, 18, 22, 15, '#cfe9f3', 2) + rect(51, 18, 22, 15, '#cfe9f3', 2) + rect(18, 40, 60, 5, CREAM) + dot(32, 54, 5, DK) + dot(64, 54, 5, DK) + line('M48 12 L40 4 H58', STEEL, 2) + cross(74, 16),
  'office-opening': shade(48, 34) + rect(16, 22, 24, 36, DB, 2) + rect(42, 6, 34, 52, '#5f7f92', 2) + Array.from({ length: 12 }, (_, i) => rect(47 + (i % 3) * 9, 12 + Math.floor(i / 3) * 10, 6, 6, i % 4 ? '#ffe2a6' : '#3b5260', 1)).join('') + Array.from({ length: 6 }, (_, i) => rect(20 + (i % 2) * 9, 28 + Math.floor(i / 2) * 9, 6, 5, '#ffe2a6', 1)).join(''),
  heatwave: sun(48, 26, 15) + line('M14 56 q6 -5 12 0 t12 0 t12 0 t12 0 t12 0 t8 0', '#f0793d', 3), 'flood-delay': truck('#7f93a0', '') + line('M20 4 l-4 9 M46 4 l-4 9 M72 4 l-4 9 M90 10 l-4 9', '#8fbfe0', 2.4) + line('M4 57 q6 -5 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0', '#4f9fd0', 4),
  'holiday-rush': shade(48, 30) + rect(22, 28, 34, 30, RED, 2) + rect(35, 28, 7, 30, GOLD) + rect(19, 21, 40, 9, '#b93446', 2) + rect(35, 21, 7, 9, GOLD) + line('M38 20 Q26 6 26 17 T38 20 Q50 6 50 17 T38 20', GOLD, 3) + rect(60, 38, 20, 20, DG, 2) + rect(68, 38, 4, 20, CREAM),
  'viral-review': phone(starShape(48, 21, 0.7) + line('M40 33 h16 M40 39 h12', '#aab0a4', 2.4)) + line('M70 20 q7 10 0 22 M78 14 q11 16 0 34 M26 20 q-7 10 0 22 M18 14 q-11 16 0 34', PINK, 3),
  'food-critic': shade(48, 32) + oval(48, 50, 28, 5, CREAM) + fill('M24 47 Q25 21 48 21 Q71 21 72 47 Z', STEEL) + dot(48, 18, 3.6, GOLD) + line('M32 42 Q34 29 44 26', 'rgb(255 255 255 / .6)', 3) + line('M10 14 V52 M6 14 V24 Q10 29 14 24 V14', STEEL, 2.4) + line('M86 14 V52 M86 14 Q80 22 86 32', STEEL, 2.6),
  'fake-reviews': phone(starShape(48, 20, 0.6, RED) + line('M40 31 h16 M40 37 h12 M40 43 h15', '#aab0a4', 2.4)) + cross(66, 14),
  'inspection-failed': clipboard(cross(62, 48, 10)), 'inspection-passed': clipboard(tick(62, 48, 10)),
  'rival-opens': store('#cdbfa5', '#e5dac4', '#a89878', rect(34, 14, 28, 6, '#a89878', 2)), 'rival-price-cut': store('#cdbfa5', '#e5dac4', '#a89878', `<g transform="rotate(-10 72 18)">${rect(56, 8, 34, 19, RED, 4)}${line('M66 22 L80 12', CREAM, 2.6)}${dot(66, 13.5, 2.6, CREAM)}${dot(80, 21, 2.6, CREAM)}</g>`),
  'review-dispute': shade(48, 32) + rect(16, 14, 64, 42, CREAM, 4) + line('M18 17 L48 39 L78 17', '#aab0a4', 3) + dot(78, 16, 9, RED) + line('M78 11 v6 M78 21 v.1', CREAM, 2.8),
};
export const eventArt = scenes<EventKind>(EVENTS);
export const billArt = scene(shade(48, 26) + rect(28, 6, 40, 52, CREAM, 3) + line('M35 16 h26 M35 25 h26 M35 34 h16', '#aab0a4', 3) + coin(62, 46, 11));
/** Coins rise with the stars collected. */
export const jarArt = (full: number): Html => new Html(`<svg class="o-jar-art" viewBox="0 0 40 44" aria-hidden="true"><clipPath id="jar"><path d="M8 11 H32 Q36 14 36 19 V36 Q36 41 31 41 H9 Q4 41 4 36 V19 Q4 14 8 11 Z"/></clipPath><path d="M8 11 H32 Q36 14 36 19 V36 Q36 41 31 41 H9 Q4 41 4 36 V19 Q4 14 8 11 Z" fill="#cfe3e6" opacity=".22"/><g clip-path="url(#jar)">${Array.from({ length: Math.round(Math.min(1, full) * 15) }, (_, i) => coin(9 + (i % 4) * 7.3 + (Math.floor(i / 4) % 2) * 2, 37 - Math.floor(i / 4) * 6.6, 4.6)).join('')}</g><path d="M8 11 H32 Q36 14 36 19 V36 Q36 41 31 41 H9 Q4 41 4 36 V19 Q4 14 8 11 Z" fill="none" stroke="#cfe3e6" stroke-width="1.6"/><rect x="7" y="4" width="26" height="6" rx="2.500" fill="${WOOD}"/></svg>`);
export const bankArt = scene(shade(48, 34) + fill('M14 24 L48 6 L82 24 Z', CREAM) + rect(17, 24, 62, 5, '#d9d5c6') + [24, 38, 52, 66].map((x) => rect(x, 30, 7, 20, CREAM, 1)).join('') + rect(14, 50, 68, 7, '#d9d5c6', 1) + coin(48, 17, 5.5));
export const emptyArt = scene(shade(48, 24) + cup(48, 26, 1.5) + steam(43, 20));

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** A row of houses in the district's own colours. `built` of them have their lights on. */
export function districtArt(id: number, houses: number, built: number, locked = false): Html {
  const d = DISTRICTS[id - 1], w = 26, width = houses * w + 4;
  return new Html(`<svg class="o-street" viewBox="0 0 ${width} 44" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g ${locked ? 'opacity=".35"' : ''}>${Array.from({ length: houses }, (_, i) => {
    const x = 2 + i * w, tall = 22 + ((i * 7 + id * 5) % 3) * 4, y = 42 - tall, lit = i < built ? '#ffe2a6' : '#29312e', flat = (i + id) % 3 === 0;
    return rect(x + 1, y, w - 2, tall, css(d.walls[(i + id) % d.walls.length]), 1) + (flat ? rect(x, y - 3, w, 4, css(d.accent), 1) : fill(`M${x - 0.5} ${y + 0.5} L${x + w / 2} ${y - 9} L${x + w + 0.5} ${y + 0.5} Z`, css(d.accent)))
      + rect(x + 5, y + 4, 5, 6, lit, 0.6) + rect(x + 16, y + 4, 5, 6, lit, 0.6) + rect(x + 4, 31, 9, 7, lit, 0.6) + rect(x + 16, 31, 6, 11, '#1b1f1d', 0.6);
  }).join('')}${rect(0, 42, width, 2, DS)}</g></svg>`);
}
export const houseMark = new Html('<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M1.500 8.500 L10 1.500 L18.500 8.500 V16.500 H1.500 Z" fill="currentColor" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/><path class="door" d="M8 16.500 V11 h4 v5.500 Z"/></svg>');

const face = (mouth: string) => '<circle cx="10" cy="10" r="7.800"/><path d="M7.300 8 v.6 M12.700 8 v.6"/>' + `<path d="${mouth}"/>`;
const GLYPHS = {
  play: '<path d="M6 3.500 L16 10 L6 16.500 Z" fill="currentColor"/>', pause: '<path d="M6.500 4 v12 M13.500 4 v12" stroke-width="3.600"/>', dots: '<path d="M4 10 h.01 M10 10 h.01 M16 10 h.01" stroke-width="4"/>', down: '<path d="M4 7 l6 6 6 -6" stroke-width="3"/>',
  turn: '<path d="M16 10 a6.300 6.300 0 1 1 -2.200 -4.800 M16.500 2.500 v4 h-4"/>', left: '<path d="M12.500 4 l-6 6 6 6" stroke-width="3"/>', right: '<path d="M7.500 4 l6 6 -6 6" stroke-width="3"/>', team: '<circle cx="7" cy="7" r="2.900"/><path d="M1.800 16.500 q0 -5.200 5.200 -5.200 t5.200 5.200 Z"/><path d="M12.200 4.300 a2.700 2.700 0 1 1 .6 5.200 M14.300 11.600 q3.900 .5 3.900 4.900 h-3"/>', tap: '<path d="M7.500 10.500 V4.300 a1.500 1.500 0 0 1 3 0 V9 l4.500 1 q1.800 .5 1.500 2.500 l-.7 5 h-7 l-3.600 -4.800 q-.9 -1.400 .5 -2 q1 -.3 1.800 .8 Z"/>',
  jar: '<path d="M5.500 6.500 h9 q2 1.500 2 3.500 v5 q0 2.500 -2.500 2.500 h-8 q-2.500 0 -2.500 -2.500 v-5 q0 -2 2 -3.500 Z M6 3 h8 v3.500 h-8 Z"/>',
  smile: face('M6.500 11.800 q3.500 3.600 7 0'), meh: face('M7 13 h6'), frown: face('M6.500 14 q3.500 -3.600 7 0'),
  guest: '<circle cx="10" cy="6.500" r="3.500"/><path d="M3.500 17.500 q0 -6 6.500 -6 t6.500 6 Z"/>', star: '<path d="M10 2.500 l2.300 4.900 5.200 .6 -3.900 3.600 1.100 5.300 -4.700 -2.700 -4.700 2.700 1.100 -5.300 -3.900 -3.600 5.200 -.6 Z"/>',
  clock: '<circle cx="10" cy="10" r="7.800"/><path d="M10 5.500 V10 l3 2"/>', coin: '<circle cx="10" cy="10" r="7.800"/><path d="M12.500 7.300 q-1 -1.200 -2.700 -1.200 q-2.300 0 -2.300 1.900 t2.500 2 t2.500 2 t-2.500 1.900 q-1.800 0 -2.800 -1.300 M10 4.500 v11"/>',
  cup: '<path d="M3.500 6 h10.500 v6 q0 4.500 -4.500 4.500 h-1.500 q-4.500 0 -4.500 -4.500 Z M14 8 h1.500 q2 0 2 2 t-2 2.200 H14"/>', box: '<path d="M3 6.500 L10 3 l7 3.500 V14 l-7 3.500 L3 14 Z M3 6.500 L10 10 l7 -3.500 M10 10 v7.500"/>',
  wrench: '<path d="M13.500 2.800 a4.300 4.300 0 0 0 -4.800 5.900 L3 14.400 l2.600 2.600 5.700 -5.700 a4.300 4.300 0 0 0 5.900 -4.800 l-2.700 2.700 -2.600 -.7 -.7 -2.600 Z"/>', skill: '<path d="M10 4 L18.500 8 10 12 1.500 8 Z M5 10 v4 q5 3 10 0 v-4"/>',
  speed: '<path d="M11.500 2 L4.500 11.500 h4.500 L8.500 18 l7 -9.500 H11 Z"/>', house: '<path d="M3 9 L10 3 l7 6 v8 H3 Z M8 17 v-5 h4 v5"/>', chair: '<path d="M5.500 3 v14.500 M5.500 11 h9 v6.500 M5.500 6.500 h2"/>',
  leaf: '<path d="M4 16.500 Q2.500 4 17 3 Q17.500 16 6.500 14.500 M4 16.500 Q7 10.500 12 8"/>', clean: '<path d="M10 2.500 l1.700 5.800 5.800 1.700 -5.800 1.700 L10 17.500 l-1.700 -5.800 L2.500 10 l5.800 -1.700 Z"/>', truck: '<path d="M2 5 h9.500 v9 H2 Z M11.500 8 h3.500 l3 3 v3 h-6.500"/><circle cx="6" cy="15" r="1.700"/><circle cx="14.500" cy="15" r="1.700"/>',
  target: '<circle cx="10" cy="10" r="7.800"/><circle cx="10" cy="10" r="3.600"/>', drop: '<path d="M10 2.500 q6 7 6 10 a6 5.200 0 0 1 -12 0 q0 -3 6 -10 Z"/>', heat: '<path d="M8 3.500 a2 2 0 0 1 4 0 V11 a4 4 0 1 1 -4 0 Z M10 8 v6"/>', bin: '<path d="M3.500 5.500 h13 M8 5.500 V3.500 h4 v2 M5 5.500 l1 12 h8 l1 -12"/>',
  calendar: '<path d="M3 4.500 h14 V17 H3 Z M3 8.500 h14 M7 2.500 v3.500 M13 2.500 v3.500"/>', desk: '<path d="M2.500 11 L5 4 h10 l2.500 7 v5.500 h-15 Z M2.500 11 h4.500 l1 2.500 h4 L13 11 h4.500"/>', talk: '<path d="M3 4 h14 v9.500 H9.500 L5.500 17 v-3.500 H3 Z"/>', bag: '<path d="M4 7 h12 l1 10.500 H3 Z M7 9 V6 a3 3 0 0 1 6 0 v3"/>',
  brush: '<path d="M16.500 3 L9 10.500 l1.700 1.700 L17.500 5 Z M8.500 11 q-3 0 -3.300 3 q-.2 2 -2.200 2.500 q5.500 2 7.200 -3.500"/>', chart: '<path d="M3 17 h14 M5 14 v-3.500 M10 14 V7 M15 14 V3.500"/>', rules: '<path d="M3 5.500 h14 M3 10 h14 M3 14.500 h14"/><circle cx="7" cy="5.500" r="1.800"/><circle cx="13" cy="10" r="1.800"/><circle cx="8.500" cy="14.500" r="1.800"/>',
  bolt: '<path d="M6 3 v5 M12 3 v5 M4 8 h10 v2 q0 4 -5 4 t-5 -4 Z M9 14 v4"/>', check: '<path d="M4 10.500 l4 4 8 -9"/>', sun: '<circle cx="10" cy="10" r="3.700"/><path d="M10 1.800 v2.200 M10 16 v2.200 M1.800 10 h2.200 M16 10 h2.200 M4.200 4.200 l1.600 1.600 M14.200 14.200 l1.600 1.600 M15.800 4.200 l-1.600 1.600 M5.800 14.200 l-1.600 1.600"/>', cloud: '<path d="M5.500 15.500 a3.500 3.500 0 0 1 0 -7 a4.700 4.700 0 0 1 9 -.6 a3.800 3.800 0 0 1 0 7.600 Z"/>', rain: '<path d="M5.500 12 a3.300 3.300 0 0 1 0 -6.600 a4.500 4.500 0 0 1 8.700 -.5 a3.600 3.600 0 0 1 0 7.100 Z M7 14.500 l-1 3 M11 14.500 l-1 3 M15 14.500 l-1 3"/>', storm: '<path d="M5.500 12 a3.300 3.300 0 0 1 0 -6.600 a4.500 4.500 0 0 1 8.700 -.5 a3.600 3.600 0 0 1 0 7.100 Z M11 9 l-3 4.500 h4 l-3 4.500"/>', lock: '<path d="M4.500 9 h11 v8 h-11 Z M7 9 V6.500 a3 3 0 0 1 6 0 V9"/>',
} as const;
export type GlyphId = keyof typeof GLYPHS;
export const glyph = (id: GlyphId): Html => new Html(`<svg class="o-glyph" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[id]}</svg>`);

const CAUSE_GLYPHS: Partial<Record<ReviewCause, GlyphId>> = {
  watery: 'drop', 'too-little-water': 'drop', lukewarm: 'heat', scalded: 'heat', friendly: 'smile', fast: 'speed', 'long-wait': 'clock', 'walked-out': 'clock', 'queue-full': 'guest', 'rude-reply': 'talk', 'out-of-stock': 'box', 'dirty-table': 'clean',
  'no-seat': 'chair', 'wrong-order': 'desk', 'queue-jumping': 'guest', 'refused-refund': 'coin', 'stale-stock': 'bin', 'broken-equipment': 'wrench', 'short-staffed': 'guest',
};
export const causeGlyph = (cause: ReviewCause): Html => glyph(CAUSE_GLYPHS[cause] ?? 'cup');
export const effectChip = (id: GlyphId, text: string, tone: 'good' | 'bad' | 'plain' = 'plain'): Html => h`<span class="o-chip ${tone}">${glyph(id)}<b class="num">${text}</b></span>`;

const bricks = (w: number, hh: number, color: string, gap = 2) => Array.from({ length: Math.ceil(64 / hh) + 1 }, (_, y) => Array.from({ length: Math.ceil(96 / w) + 2 }, (_, x) => rect(x * w - (y % 2 ? w / 2 : 0), y * hh, w - gap, hh - gap, color, 1)).join('')).join('');
/** A close look at each floor and wall. */
const SURFACES: Record<FloorId | WallId, string> = {
  charcoal: rect(0, 0, 96, 64, '#1d2022') + Array.from({ length: 12 }, (_, i) => rect((i % 4) * 24 + 1, Math.floor(i / 4) * 22 + 1, 22, 20, i % 3 ? '#3a3f42' : '#454b4e', 1)).join(''),
  sage: rect(0, 0, 96, 64, '#3d4739') + Array.from({ length: 12 }, (_, i) => rect((i % 4) * 24 + 1, Math.floor(i / 4) * 22 + 1, 22, 20, i % 3 ? '#66755f' : '#728269', 1)).join(''),
  sand: rect(0, 0, 96, 64, '#6b5b45') + Array.from({ length: 12 }, (_, i) => rect((i % 4) * 24 + 1, Math.floor(i / 4) * 22 + 1, 22, 20, i % 3 ? '#9a8568' : '#a89376', 1)).join(''),
  'dark-oak': rect(0, 0, 96, 64, '#2b1b11') + bricks(48, 11, '#5d3f2b', 1.4) + line('M6 5 h22 M54 17 h26 M12 27 h20 M60 38 h20 M10 50 h26 M56 60 h20', '#4a301f', 1.4),
  checker: Array.from({ length: 24 }, (_, i) => rect((i % 6) * 16, Math.floor(i / 6) * 16, 16, 16, (i + Math.floor(i / 6)) % 2 ? '#1a1b1b' : '#e6dcc4')).join(''),
  tatami: rect(0, 0, 96, 64, '#b4b173') + line(Array.from({ length: 22 }, (_, i) => `M0 ${i * 3} H96`).join(''), '#a19e62', 0.8) + rect(0, 30, 96, 4, '#59612f') + rect(46, 0, 4, 32, '#59612f') + rect(22, 32, 4, 32, '#59612f') + rect(70, 32, 4, 32, '#59612f'),
  'black-brick': rect(0, 0, 96, 64, '#121414') + bricks(24, 11, '#3a3f41'),
  'navy-brick': rect(0, 0, 96, 64, '#16243a') + bricks(24, 11, '#34507a'),
  'plum-brick': rect(0, 0, 96, 64, '#2f1826') + bricks(24, 11, '#6b3a56'),
  'forest-brick': rect(0, 0, 96, 64, '#14251b') + bricks(24, 11, '#385c47'),
  'slat-wood': rect(0, 0, 96, 64, '#1c120b') + Array.from({ length: 11 }, (_, i) => rect(i * 9 + 1, 0, 6, 64, i % 3 ? '#8a5f3f' : '#9b6e4b')).join(''),
  'matcha-tile': rect(0, 0, 96, 64, '#dfe8cf') + Array.from({ length: 40 }, (_, i) => rect((i % 8) * 12 + 1, Math.floor(i / 8) * 13 + 1, 10, 11, ['#7ba14a', '#94bb60', '#88ae55'][(i * 7) % 3], 1.5)).join(''),
  'moss-wall': rect(0, 0, 96, 64, '#33591f') + Array.from({ length: 60 }, (_, i) => dot((i * 37) % 97, (i * 23) % 65, 5 + (i % 4), ['#4a7a30', '#5f9440', '#7bb053', '#3f6b2c'][i % 4])).join(''),
};
export const surfaceArt = (id: FloorId | WallId): Html => new Html(`<svg class="o-scene" viewBox="0 0 96 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SURFACES[id]}</svg>`);

const PERK_ART: Html[] = [
  scene(shade(48, 34) + `<circle cx="28" cy="46" r="11" fill="none" stroke="${K}" stroke-width="4"/><circle cx="68" cy="46" r="11" fill="none" stroke="${K}" stroke-width="4"/>` + line('M28 46 L42 28 H60 L68 46 M42 28 L50 46 H28 M60 28 L58 20 H66', G, 4) + rect(16, 14, 22, 18, DG, 3) + rect(16, 21, 22, 4, CREAM)),
  scene(shade(48, 26) + `<g transform="rotate(-9 48 34)">` + rect(20, 16, 56, 34, CREAM, 4) + rect(20, 16, 56, 9, DG, 4) + Array.from({ length: 8 }, (_, i) => dot(29 + (i % 4) * 13, 33 + Math.floor(i / 4) * 10, 4, i < 5 ? G : '#cfd3c6')).join('') + '</g>'),
  scene(shade(48, 34) + line('M8 14 Q48 30 88 14', K, 2) + [20, 40, 58, 76].map((x, i) => rect(x - 6, 21 + (i % 2) * 3, 13, 16, i % 2 ? '#d8432f' : '#e6c25a', 5)).join('') + rect(30, 46, 36, 8, DW, 2) + rect(34, 40, 28, 6, WOOD, 2)),
];
export const perkArt = (level: number): Html => PERK_ART[level] ?? PERK_ART[0];
/** A cake in ten slices. The investor's are pink. */
export const shareArt = (share: number): Html => h`<svg viewBox="0 0 100 100" role="img" aria-label="${Math.round(share * 100)}% belongs to the investor">${Array.from({ length: 10 }, (_, i) => {
  const at = (n: number) => `${(50 + 44 * Math.sin((n * Math.PI) / 5)).toFixed(1)} ${(50 - 44 * Math.cos((n * Math.PI) / 5)).toFixed(1)}`;
  return h`<path d="M50 50 L${at(i)} A44 44 0 0 1 ${at(i + 1)} Z" fill="${i < Math.round(share * 10) ? '#e763ad' : '#8cc152'}" stroke="#2a1708" stroke-width="3" stroke-linejoin="round"/>`;
})}<circle cx="50" cy="50" r="13" fill="#fff8e6" stroke="#2a1708" stroke-width="3"/></svg>`;

const coinStack = (x: number, tall: number, y = 56) => Array.from({ length: tall }, (_, k) => oval(x, y - k * 5, 11, 4.4, '#8a6212') + oval(x, y - 1.6 - k * 5, 11, 4.2, GOLD) + oval(x - 2, y - 2.4 - k * 5, 6, 1.7, '#f8e08a')).join('');
const chest = (lid: string) => shade(48, 32) + fill('M18 34 H78 V54 Q78 58 74 58 H22 Q18 58 18 54 Z', '#a0622d') + rect(18, 40, 60, 5, '#6b3c18') + rect(26, 34, 6, 24, GOLD) + rect(64, 34, 6, 24, GOLD) + lid + rect(42, 36, 12, 12, GOLD, 2) + rect(46.5, 40, 3, 5, '#6b3c18', 1);
/** An open chest with more gold the better the week was, or an empty one. */
export const profitArt = (share: number): Html => scene(share > 0
  ? chest(fill('M20 34 L14 14 Q15 8 22 8 H74 Q81 8 82 14 L76 34 Z', '#6b3c18') + fill('M24 34 L20 16 H76 L72 34 Z', '#3d2210') + Array.from({ length: 5 + Math.round(share * 9) }, (_, i) => coin(27 + (i % 7) * 7, 33 - Math.floor(i / 7) * 6 - (i % 2) * 2, 5)).join('')) + starShape(84, 10, 0.6, '#fff3a8')
  : chest(fill('M18 34 Q18 18 30 18 H66 Q78 18 78 34 Z', '#b87438') + rect(26, 18, 6, 16, GOLD) + rect(64, 18, 6, 16, GOLD)) + line('M10 14 q6 5 0 10 M86 14 q-6 5 0 10', '#8c7355', 2));
export const salesArt = scene(shade(48, 40) + coinStack(20, 4) + coinStack(40, 7) + coinStack(62, 9) + coinStack(82, 5));
const COST_ART = {
  ingredients: scene(shade(48, 34) + crate(10, 32, 1.6) + leaf(22, 26, 0.9) + leaf(32, 24, 1, DG) + move(46, 6, 0.85, fill('M4 14 L10 3 H24 L30 14 V56 H4 Z', CREAM) + rect(4, 26, 26, 16, BLUE)) + move(70, 26, 0.8, fill('M-9 0 H9 L6.500 40 H-6.500 Z', CREAM) + rect(-11, -4, 22, 5, K, 2) + fill('M-8.200 14 H8.200 L7.200 27 H-7.200 Z', G))),
  staff: scene(crowd(3)),
  rent: scene(store('#e3b36a', RED, CREAM, rect(34, 3, 28, 8, DG, 2))),
  other: scene(shade(48, 30) + `<g transform="rotate(-35 40 34)">${rect(36, 18, 9, 38, STEEL, 4)}${fill('M30 18 a11 11 0 1 1 21 0 l-6 -3 v-7 h-9 v7 Z', STEEL)}</g>` + rect(50, 24, 30, 32, CREAM, 2) + line('M56 33 h18 M56 40 h18 M56 47 h10', '#aab0a4', 2.4)),
} as const;
export const costArt = (id: keyof typeof COST_ART): Html => (id === 'staff' ? crew(3) : COST_ART[id]);
const BUILT_ART: Record<CapexLine, Html> = {
  renovation: scene(shade(48, 30) + rect(20, 8, 46, 18, RED, 5) + rect(20, 12, 46, 5, '#ee7f8c', 2) + line('M66 17 h12 v14 h-30 v8', DS, 4) + rect(43, 38, 10, 20, WOOD, 3)),
  deposit: scene(shade(48, 28) + dot(30, 26, 15, GOLD) + dot(30, 26, 6, '#8a6212') + rect(42, 22, 40, 8, GOLD, 2) + rect(66, 30, 6, 10, GOLD, 1) + rect(76, 30, 6, 7, GOLD, 1) + line('M22 40 q-6 12 6 16', DW, 3)),
  equipment: scene(shade(50, 28) + kettle(STEEL, DS) + rect(38, 33, 4, 16, 'rgb(255 255 255 / .5)', 2)),
  menu: scene(shade(48, 28) + bowl(48, 30, 1.45) + steam(42, 22)),
  decor: scene(shade(48, 18) + line('M42 42 V8 M49 42 V4 M56 42 V13', DG, 4) + leaf(35, 14, 0.7) + leaf(62, 11, 0.7) + leaf(56, 6, 0.6) + leaf(34, 27, 0.6) + leaf(64, 24, 0.6) + plantPot('#c8553d')),
};
export const builtArt = (line: CapexLine): Html => BUILT_ART[line];
export const upgradeArt = (id: UpgradeId): Html => pictured(id, upgradeDrawing(id));
export const stockArt = (id: StockId): Html => pictured(`stock-${id}`, stockDrawing(id));
export const furnitureArt = (id: FurnitureKind): Html => pictured(id, furnitureDrawing(id));
