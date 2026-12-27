import { brickSign, cornice, PALETTE, roofVent, shade, signWidth, skylight } from '../../bricks';
import { pick } from '../../rng';
import type { CityBatch } from './cityBatch';
import type { RoofKind } from './themes';

export interface RoofSpec { kind: RoofKind; w: number; d: number; y: number; wall: number; trim: number; color: number; accent: number; plain: boolean; low: boolean; sign: string | null; neon: boolean; rand: () => number }

/** Tiled slope: high at -z, low at +z, centred on x, base at y = 0. */
function tiles(b: CityBatch, w: number, h: number, d: number, color: number, plain: boolean): void {
  b.slope(0, 0, 0, w, h, d, { color: shade(color, -0.05), lip: 0.12 });
  const length = Math.hypot(h, d), tilt = Math.atan2(h, d), row = plain ? 2.4 : 1.2;
  const rows = Math.floor(length / row), columns = Math.round(w / 2);
  for (let r = 0; r < rows; r++) {
    const t = (r + 0.5) / rows, stagger = r % 2 ? 0.5 : 0;
    for (let c = 0; c < columns; c++) {
      const x = -w / 2 + (c + 0.5) * (w / columns) + (stagger - 0.25) * 0.4;
      b.block(x, h * (1 - t) + 0.06, -d / 2 + t * d, w / columns - 0.06, 0.16, length / rows + 0.12, { color: shade(color, ((c * 7 + r * 3) % 5) * 0.012 - 0.02), rot: [tilt - 0.05, 0, 0] });
    }
  }
}
function chimney(b: CityBatch, x: number, y: number, z: number, h: number, color: number): void {
  b.block(x, y, z, 2, h, 1.6, { color });
  b.block(x, y + h, z, 2.4, 0.4, 2, { color: shade(color, -0.06) });
  for (const s of [-0.5, 0.5]) b.round(x + s, y + h + 0.4, z, 0.36, 1, { color: 0xb5613c, rTop: 0.28, segments: 8 });
  b.mark('snow', x, y + h + 0.42, z, 2.2, 1.8);
}
function waterTank(b: CityBatch, x: number, y: number, z: number): void {
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.block(x + dx, y, z + dz, 0.28, 2.2, 0.28, { color: PALETTE.blackEdge });
  b.round(x, y + 2.2, z, 1.8, 3, { color: 0x8a5a3c, segments: 12, flat: true });
  for (const h of [2.6, 3.7, 4.7]) b.round(x, y + h, z, 1.86, 0.14, { color: PALETTE.blackEdge, segments: 12 });
  b.round(x, y + 5.2, z, 2, 1.4, { color: 0x4a4f57, rTop: 0.2, segments: 12, flat: true });
}
function airUnit(b: CityBatch, x: number, y: number, z: number): void {
  b.block(x, y, z, 2.6, 1.6, 2.2, { color: 0xc3c8cb });
  b.round(x, y + 1.6, z, 0.85, 0.14, { color: 0x3b4045, segments: 14 });
  for (const a of [0, Math.PI / 2]) b.block(x, y + 1.74, z, 1.5, 0.08, 0.2, { color: 0xc3c8cb, rot: [0, a, 0] });
  b.studs(x, y + 1.6, z - 0.8, 2, 0.6, { color: 0xc3c8cb });
}
/** Flat roof furniture on a studded deck. */
function deck(b: CityBatch, s: RoofSpec, y: number, zFront: number, zBack: number, w: number): void {
  const { rand } = s, d = zFront - zBack, zc = (zFront + zBack) / 2, tone = shade(s.color, 0.04);
  b.block(0, y - 0.4, zc, w, 0.4, d, { color: tone, finish: 'matte' });
  b.studs(0, y, zc, w - 1, d - 1, { color: tone, density: s.plain ? 0.1 : 0.3, rand });
  b.mark('snow', 0, y + 0.02, zc, w - 0.6, d - 0.6);
  const spots = [[-0.28, 0.2], [0.26, 0.18], [-0.24, -0.26], [0.28, -0.24], [0, -0.04]].map(([x, z]) => [x * w, zc + z * d]);
  const parts: ((x: number, z: number) => void)[] = [
    (x, z) => b.at(x, y, z, 0, () => roofVent(b)), (x, z) => b.at(x, y, z, 0, () => skylight(b)), (x, z) => airUnit(b, x, y, z),
    (x, z) => { b.block(x, y, z, 3, 3.4, 2.6, { color: s.wall }); b.block(x, y + 3.4, z, 3.4, 0.35, 3, { color: s.trim }); b.block(x, y, z + 1.32, 1.4, 2.6, 0.1, { color: 0x3f4b45 }); b.mark('snow', x, y + 3.77, z, 3.2, 2.8); },
    (x, z) => { b.block(x, y, z, 3.6, 0.7, 1.4, { color: PALETTE.wood }); for (let i = -1; i <= 1; i++) b.round(x + i, y + 0.7, z, 0.62, 1, { color: PALETTE.cypress[(i + 1) % 3], rTop: 0.2, segments: 6, flat: true }); },
  ];
  if (s.low) parts.splice(3, 1);
  const used = s.plain ? 2 : 4;
  let start = Math.floor(rand() * parts.length);
  for (let i = 0; i < used; i++) parts[start++ % parts.length](spots[i][0], spots[i][1]);
  if (rand() < 0.28 && !s.sign && !s.low) waterTank(b, spots[4][0], y, spots[4][1]);
}
/** Roof garden kept under two studs high, because the room camera looks straight across it. */
function garden(b: CityBatch, s: RoofSpec): void {
  const { w, d, rand } = s, y = s.y + 0.2, zc = -d / 2, stone = [0xb9b2a2, 0xc4bdad, 0xada696];
  b.block(0, y - 0.4, zc, w - 1.6, 0.4, d - 1.6, { color: PALETTE.grass });
  b.studs(0, y, zc, w - 2, d - 2, { color: PALETTE.grass, density: 0.75, rand });
  b.mark('snow', 0, y + 0.12, zc, w - 2.4, d - 2.4);
  b.mark('litter', 0, y + 0.1, zc, w - 2.4, d - 2.4);
  for (let i = 0; i < 9; i++) b.block(Math.sin(i * 0.8) * 0.7, y, -1.9 - i * 2, 2.6, 0.24, 1.8, { color: pick(stone, rand()) });
  for (const [x, z] of [[-3.7, -4], [3.7, -9.5], [-3.7, -15.5]]) {
    b.block(x, y, z, 2.4, 0.8, 4, { color: PALETTE.wood });
    b.block(x, y + 0.7, z, 2, 0.14, 3.6, { color: 0x5b4030 });
    for (let i = 0; i < 10; i++) {
      const fx = x - 0.6 + (i % 2) * 1.2, fz = z - 1.5 + Math.floor(i / 2) * 0.75;
      b.leaf(fx, y + 0.8, fz, 0.9, { color: pick(PALETTE.leafSpring, rand()), rot: [-0.9, rand() * 6.3, 0] });
      b.round(fx, y + 1.2 + rand() * 0.3, fz, 0.26, 0.2, { color: [s.accent, PALETTE.white, 0xf2c230][i % 3], rTop: 0.14, segments: 6, flat: true });
    }
  }
  for (const [x, z] of [[3.6, -3.4], [3.6, -5.4]]) {
    b.block(x, y + 0.5, z, 3, 0.2, 1.3, { color: PALETTE.wood });
    b.block(x + 1.6, y + 0.6, z, 1.3, 0.2, 1.3, { color: PALETTE.wood, rot: [0, 0, 0.7] });
    b.block(x - 0.1, y + 0.7, z, 2.7, 0.16, 1.1, { color: s.accent });
    for (const dx of [-1.2, 1.2]) b.block(x + dx, y, z, 0.2, 0.5, 1.1, { color: PALETTE.blackEdge });
  }
  b.at(3.6, y, -15.4, 0, () => skylight(b));
  for (const [x, z] of [[-4.6, -1.6], [4.6, -1.6], [-4.6, -d + 1.6], [4.6, -d + 1.6]]) b.sphere(x, y + 1.6, z, 0.32, { color: PALETTE.lampLight, finish: 'lamp' });
  b.mark('pool', 0, y + 0.3, zc, w, d);
}
/** Rooftop letters, sized to the front, standing at the street edge. */
function roofSign(b: CityBatch, s: RoofSpec, y: number, z: number): void {
  if (!s.sign) return;
  const height = Math.min(3.2, (3 * (s.w - 2)) / signWidth(s.sign, 3));
  brickSign(b, s.sign, 0, y, z, { height, depth: 0.8, color: s.neon ? s.accent : pick([PALETTE.cream, s.accent, PALETTE.white], s.rand()), finish: s.neon ? 'neon' : 'gloss', legs: { height: 1.3, color: PALETTE.blackEdge } });
}
function parapet(b: CityBatch, s: RoofSpec): void {
  const { w, d, y } = s, h = 1.2;
  for (const side of [-1, 1]) {
    b.block(side * (w / 2 - 0.4), y, -d / 2, 0.8, h, d, { color: s.wall });
    b.block(side * (w / 2 - 0.4), y + h, -d / 2, 1.1, 0.3, d, { color: s.trim });
    b.mark('snow', side * (w / 2 - 0.4), y + h + 0.32, -d / 2, 1, d);
  }
  b.block(0, y, -d + 0.4, w, h, 0.8, { color: s.wall });
  b.block(0, y + h, -d + 0.4, w, 0.3, 1.1, { color: s.trim });
}

/** Building frame: front wall at z = 0, roof starts at `y`. */
export function roof(b: CityBatch, s: RoofSpec): void {
  const { w, d, y, rand } = s;
  switch (s.kind) {
    case 'flat':
      b.at(0, y, 0, 0, () => cornice(b, { y: 0, w, color: s.trim, studs: !s.plain }));
      b.mark('snow', 0, y + 1.57, 0.1, w + 0.4, 1.5);
      parapet(b, s);
      deck(b, s, y + 0.2, -0.8, -d + 0.8, w - 1.6);
      roofSign(b, s, y + 1.5, -1.2);
      break;
    case 'garden':
      b.at(0, y, 0, 0, () => cornice(b, { y: 0, w, color: s.trim, studs: false }));
      b.mark('snow', 0, y + 1.57, 0.1, w + 0.4, 1.5);
      parapet(b, s);
      garden(b, s);
      break;
    case 'mansard': {
      const h = 5.2, run = 3.4;
      b.at(0, y, 0, 0, () => cornice(b, { y: 0, w, color: s.trim, studs: false }));
      b.at(0, y + 1.2, -run / 2 - 0.2, 0, () => tiles(b, w, h, run, s.color, s.plain));
      b.block(0, y, -(d + run) / 2 - 0.1, w, h + 1.2, d - run - 0.2, { color: shade(s.wall, -0.02) });
      b.block(0, y + h + 1.2, -run - 0.1, w + 0.2, 0.4, 0.8, { color: s.trim });
      const count = Math.floor(w / 4.5);
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * (w / count);
        b.block(x, y + 1.8, -1.6, 2.6, 3.2, 2.6, { color: s.trim });
        b.block(x, y + 2.3, -0.32, 1.7, 2.2, 0.1, { color: PALETTE.warmLight, finish: 'window', bevel: 0.001 });
        b.block(x, y + 2.3, -0.24, 0.14, 2.2, 0.1, { color: s.trim });
        b.block(x, y + 5, -1.5, 3.1, 0.35, 3.1, { color: s.color });
        b.mark('snow', x, y + 5.37, -1.5, 3, 3);
      }
      deck(b, s, y + h + 1.7, -run - 0.6, -d + 0.4, w - 0.8);
      chimney(b, w / 2 - 1.6, y + h + 1.6, -d * 0.55, 3, shade(s.wall, -0.04));
      break;
    }
    case 'stepped': case 'pitched': {
      const h = Math.round((w * 0.42) / 1.2) * 1.2;
      for (const side of [1, -1]) b.at((side * w) / 4, y, -d / 2 - 0.3, (side * Math.PI) / 2, () => tiles(b, d - 0.8, h, w / 2, s.color, s.plain));
      for (let i = 0; i < Math.round(d / 2); i++) b.block(0, y + h - 0.02, -1 - i * 2 - 0.2, 0.7, 0.34, 1.94, { color: shade(s.color, 0.04) });
      const rows = Math.round(h / 1.2);
      for (let i = 0; i <= rows; i++) {
        const half = (w / 2) * (1 - i / (rows + 0.4)), wide = Math.max(1.6, half * 2 + (s.kind === 'stepped' ? 1.2 : 0.2));
        b.block(0, y + i * 1.2, -0.4, Math.round(Math.min(w, wide) * 2) / 2, 1.2, 0.9, { color: shade(s.wall, i % 2 ? 0.015 : -0.01) });
        if (s.kind === 'stepped') {
          for (const side of [-1, 1]) {
            const x = side * (Math.min(w, wide) / 2 - 0.5);
            b.block(x, y + i * 1.2 + 1.2, -0.4, 1.3, 0.3, 1.2, { color: s.trim });
            b.mark('snow', x, y + i * 1.2 + 1.52, -0.4, 1.2, 1.1);
          }
        }
      }
      b.round(0, y + h * 0.28, 0.02, 1, 0.2, { color: s.trim, rot: [Math.PI / 2, 0, 0], segments: 16 });
      b.round(0, y + h * 0.28, 0.12, 0.72, 0.16, { color: 0x243038, rot: [Math.PI / 2, 0, 0], segments: 16 });
      b.block(0, y + (rows + 1) * 1.2 + 0.1, -0.4, 1.4, 0.4, 1.3, { color: s.trim });
      b.sphere(0, y + (rows + 1) * 1.2 + 0.95, -0.4, 0.45, { color: s.trim });
      chimney(b, w * 0.22, y + h * 0.4, -d * 0.6, h * 0.85, shade(s.wall, -0.05));
      break;
    }
    case 'eave': {
      const h = 4.4, over = 1.8, depth = d / 2 + over;
      b.at(0, y - 0.4, 0, 0, () => {
        b.at(0, 0, over - depth / 2, 0, () => tiles(b, w + 2, h, depth, s.color, s.plain));
        b.at(0, 0, -d - over + depth / 2, Math.PI, () => tiles(b, w + 2, h, depth, s.color, true));
        b.block(0, h - 0.1, over - depth, w + 2.6, 0.7, 1, { color: shade(s.color, 0.05) });
        for (const side of [-1, 1]) {
          b.block(side * (w / 2 + 1), h + 0.3, over - depth, 0.8, 1.2, 1.2, { color: shade(s.color, 0.08) });
          b.block(side * (w / 2 + 0.9), 0.02, over + 0.1, 0.7, 0.5, 1.3, { color: s.accent, rot: [-0.45, 0, 0] });
        }
        for (let i = 0; i <= w / 2; i++) b.block(-w / 2 + i * 2, -0.5, 0.7, 0.3, 0.4, 2, { color: PALETTE.woodDark });
      });
      b.mark('snow', 0, y + h + 0.24, over - depth, w + 2.4, 0.9);
      roofSign(b, s, y + h - 0.6, over - depth + 1);
      break;
    }
    case 'sawtooth': {
      b.block(0, y, 0.05, w + 0.3, 0.6, 1, { color: s.trim });
      const count = Math.max(2, Math.round(d / 7)), run = d / count;
      for (let i = 0; i < count; i++) {
        const z = -run * (i + 0.5);
        b.at(0, y + 0.3, z, Math.PI, () => tiles(b, w, 3.4, run, s.color, s.plain));
        for (let k = 0; k < Math.floor(w / 2); k++) b.block(-w / 2 + 1 + k * 2, y + 0.8, z + run / 2 + 0.02, 1.6, 2.2, 0.1, { color: 0xd9ecf2, finish: 'window', bevel: 0.001 });
      }
      b.round(-w * 0.3, y + 2, -d * 0.7, 0.8, 6, { color: shade(s.wall, -0.04), rTop: 0.6, segments: 10, flat: true });
      roofSign(b, s, y + 0.6, 0);
      break;
    }
    case 'tower': {
      parapet(b, s);
      b.block(0, y, 0, w, 1.2, 0.8, { color: s.wall });
      b.block(0, y + 1.2, 0, w, 0.3, 1.1, { color: s.trim });
      deck(b, { ...s, plain: true }, y + 0.2, -0.8, -d + 0.8, w - 1.6);
      b.block(0, y, -d / 2, w * 0.5, 3.6, d * 0.45, { color: s.trim });
      b.block(0, y + 3.6, -d / 2, w * 0.54, 0.4, d * 0.5, { color: s.accent, finish: 'neon' });
      b.mark('snow', 0, y + 4.02, -d / 2, w * 0.5, d * 0.46);
      if (rand() < 0.6) {
        b.round(0, y + 4, -d / 2, 0.3, 9, { color: 0xe9ecee, rTop: 0.1, segments: 8 });
        b.sphere(0, y + 13, -d / 2, 0.36, { color: 0xff4433, finish: 'lamp' });
      }
      roofSign(b, s, y + 1.4, -0.6);
    }
  }
}
