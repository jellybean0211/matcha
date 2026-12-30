import type { HairStyle, HatStyle, MinifigLook } from '../../../contract';
import { SKINS } from '../../../looks';
import { h, type Html, on } from '../html';
import { face } from '../parts';

const HAIR: [HairStyle, string][] = [['short', 'Short'], ['side-part', 'Side part'], ['long', 'Long'], ['bun', 'Bun'], ['ponytail', 'Ponytail'], ['curly', 'Curly'], ['bald', 'Bald']];
const HATS: [HatStyle, string][] = [['none', 'None'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['sunhat', 'Sun hat'], ['tudung', 'Tudung']];
type Swatch = [number | null, string];
const SKIN: Swatch[] = SKINS.map((color, i) => [color, `Skin ${i + 1}`]);
const HAIR_COLORS: Swatch[] = [[0x1c1714, 'Black'], [0x3b2417, 'Dark brown'], [0x6b4021, 'Brown'], [0xb5762f, 'Copper'], [0xe0bd62, 'Blond'], [0x9a9a9a, 'Grey'], [0x8c2f1c, 'Red'], [0x6fa547, 'Matcha']];
const CLOTH: Swatch[] = [[0x232524, 'Black'], [0xf2efe6, 'Cream'], [0x6fa547, 'Matcha'], [0xc8322b, 'Red'], [0x2b62a8, 'Blue'], [0xe8a628, 'Yellow'], [0xd77a96, 'Pink'], [0x55606b, 'Slate']];
const TROUSERS: Swatch[] = [[0x1b1c1c, 'Black'], [0x27324a, 'Navy'], [0x4d6a85, 'Denim'], [0x7a5a3c, 'Brown'], [0xc9b48a, 'Sand'], [0x2f5a41, 'Green'], [0x5b2f2a, 'Maroon'], [0x8c8f94, 'Grey']];
const APRONS: Swatch[] = [[null, 'No apron'], ...CLOTH.slice(0, 7)];

const far = (a: number, b: number): number => [16, 8, 0].reduce((s, k) => s + (((a >> k) & 255) - ((b >> k) & 255)) ** 2, 0);
export function characterView(look: MinifigLook): Html {
  const change = (patch: Partial<MinifigLook>) => on({ type: 'office/setAvatar', look: { ...look, ...patch } });
  /** A colour from an older palette marks its nearest neighbour. */
  const near = (a: number | null, list: Swatch[]): number | null => (a === null || list.some(([c]) => c === a) ? a : list.map(([c]) => c).filter((c): c is number => c !== null).sort((x, y) => far(x, a) - far(y, a))[0]);
  const swatches = (key: 'skin' | 'hairColor' | 'hatColor' | 'top' | 'bottom' | 'apron', name: string, list: Swatch[]) => h`<div class="o-look"><span>${name}</span><div class="o-swatches" role="group" aria-label="${name}">${list.map(([color, label]) =>
    h`<button type="button" class="${color === null ? 'none' : ''}" style="${color === null ? '' : `background:#${color.toString(16).padStart(6, '0')}`}" data-testid="avatar-${key}-${label.toLowerCase().replace(/ /g, '-')}" aria-label="${label}" data-tip="${label}" aria-pressed="${near(look[key], list) === color ? 'true' : 'false'}" ${change({ [key]: color })}></button>`)}</div></div>`;
  const styles = <K extends 'hair' | 'hat'>(key: K, name: string, list: [MinifigLook[K], string][]) =>
    h`<div class="o-look"><span>${name}</span><div class="o-heads" role="group" aria-label="${name}">${list.map(([value, label]) => h`<button type="button" data-testid="avatar-${key}-${value}" aria-label="${label}" data-tip="${label}" aria-pressed="${look[key] === value ? 'true' : 'false'}" ${change({ [key]: value })}>${face({ ...look, ...(key === 'hair' ? { hat: 'none' as const } : {}), [key]: value })}</button>`)}</div></div>`;
  return h`<h2>Mirror</h2><div class="o-rail">
    ${swatches('skin', 'Skin', SKIN)}${styles('hair', 'Hair', HAIR)}${look.hair === 'bald' ? '' : swatches('hairColor', 'Hair colour', HAIR_COLORS)}
    ${styles('hat', 'Hat', HATS)}${look.hat === 'none' ? '' : swatches('hatColor', 'Hat colour', CLOTH)}
    ${swatches('top', 'Top', CLOTH)}${swatches('apron', 'Apron', APRONS)}${swatches('bottom', 'Trousers', TROUSERS)}</div>`;
}
