import * as THREE from 'three';
import { disposeGroup, lampPost, PALETTE } from '../../bricks';
import { CityBatch } from './cityBatch';
import { span, stall } from './props';
import { themeFor } from './themes';

export type StreetEvent = 'street-festival' | 'roadworks';
/** Street dressing for local events in the news. */
export function buildStreetEvent(kind: StreetEvent, district: number): THREE.Group {
  const b = new CityBatch(), t = themeFor(district);
  if (kind === 'street-festival') {
    for (const x of [-56, -30, 35, 44]) span(b, 'bunting', x, 1, 31, 13.5, t.accent);
    for (const x of [-12, 4, 20]) b.at(x, 0, 30, Math.PI, () => stall(b, () => 0.37, t.awnings[Math.abs(x) % t.awnings.length]));
  } else {
    b.block(33, -0.39, 10.2, 9, 0.05, 3.2, { color: 0x5b4030, finish: 'matte' });
    for (const [x, z] of [[27.6, 12], [30.5, 12.2], [33.4, 12.2], [36.3, 12.2], [38.6, 12]]) { b.block(x, -0.4, z, 1, 0.12, 1, { color: 0xe06a20 }); b.round(x, -0.28, z, 0.4, 0.6, { color: 0xe06a20, rTop: 0.28 }); b.round(x, 0.32, z, 0.28, 0.35, { color: PALETTE.white, rTop: 0.2 }); b.round(x, 0.67, z, 0.2, 0.4, { color: 0xe06a20, rTop: 0.06 }); }
    for (const x of [27.4, 38.8]) b.at(x, -0.4, 10, Math.PI / 2, () => { for (const s of [-1.3, 1.3]) b.block(s, 0, 0, 0.2, 2.4, 0.2, { color: 0x2a2e33 }); for (let i = 0; i < 5; i++) b.block(-1.4 + i * 0.7, 1.4, 0.1, 0.7, 0.8, 0.14, { color: i % 2 ? PALETTE.white : 0xc8322b }); b.sphere(0, 2.5, 0, 0.3, { color: 0xffa020, finish: 'lamp' }); });
    b.round(32, -0.35, 10.1, 1.6, 1, { color: 0x6b5040, rTop: 0.5, segments: 8, flat: true });
    b.at(35.6, -0.4, 10, 0, () => lampPost(b, { h: 6, color: 0xe0a030, arms: 2 }));
  }
  return b.build();
}
export const removeStreetEvent = (group: THREE.Group): void => disposeGroup(group);
