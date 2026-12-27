/** Small building blocks used by several office screens. */
import type { Branch, BusinessState, DrinkId, MinifigLook, SupplierId } from '../../contract';
import { DISTRICTS, RECIPES } from '../../data';
import { h, type Html, off, on, type Part } from './html';
import { count, percent } from './model';
import type { Command } from './uiState';

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const num = (v: Part): Html => h`<span class="num">${v}</span>`;
export const stars = (value: number): Html =>
  h`<span class="o-stars" role="img" aria-label="${value.toFixed(1)} of 5 stars"><i style="width:${(value / 5) * 100}%">★★★★★</i>★★★★★</span>`;
export const bar = (value: number, label: string, low = 0.4): Html =>
  h`<span class="o-bar ${value < low ? 'low' : ''}" title="${label} ${percent(value)}"><b>${label}</b><i><u style="width:${percent(Math.min(1, Math.max(0, value)))}"></u></i><em class="num">${Math.round(value * 100)}</em></span>`;
export interface Choice { label: string; command: Command; active: boolean; id?: string; detail?: string; disabled?: boolean }
export const segmented = (name: string, choices: Choice[]): Html =>
  h`<div class="o-seg" role="group" aria-label="${name}">${choices.map((c) =>
    h`<button type="button" aria-pressed="${c.active ? 'true' : 'false'}" ${c.id ? h`data-testid="${c.id}"` : ''} ${c.detail ? h`title="${c.detail}"` : ''} ${off(!!c.disabled)} ${on(c.command)}>${c.label}</button>`)}</div>`;
export interface ButtonOptions { kind?: 'primary' | 'ghost' | 'plain'; id?: string; disabled?: boolean; small?: boolean; title?: string }
export const button = (label: Part, command: Command, o: ButtonOptions = {}): Html =>
  h`<button type="button" class="btn ${o.kind === 'primary' ? 'btn-primary' : o.kind === 'ghost' ? 'btn-ghost' : ''} ${o.small ? 'o-small' : ''}" ${o.id ? h`data-testid="${o.id}"` : ''} ${o.title ? h`title="${o.title}"` : ''} ${off(!!o.disabled)} ${on(command)}>${label}</button>`;
/** Two clicks for things that cannot be undone. */
export const confirmButton = (armed: string | null, key: string, label: string, sure: string, command: Command, o: ButtonOptions = {}): Html =>
  armed === key ? button(sure, command, { ...o, kind: 'plain' }) : button(label, { type: 'ui/confirm', key }, o);
export const section = (title: Part, body: Part, aside: Part = ''): Html =>
  h`<section class="o-sec"><header><h3>${title}</h3>${aside ? h`<div class="o-aside">${aside}</div>` : ''}</header>${body}</section>`;
export const empty = (text: string): Html => h`<p class="o-empty">${text}</p>`;
const HEALTH_NAMES = { green: 'Healthy', amber: 'Problem', red: 'Losing money' } as const;
export const health = (x: Branch): Html => h`<span class="o-health ${x.status === 'open' ? x.health : 'off'}">${x.status === 'closed' ? 'Closed' : x.status === 'pending' ? 'Not opened yet' : HEALTH_NAMES[x.health]}</span>`;

export function branchPicker(b: BusinessState, selected: string, label: string, id: string): Html {
  if (b.branches.length < 2) return h`<strong>${b.branches[0].name}</strong>`;
  const districts = [...new Set(b.branches.map((x) => x.district))].sort((x, y) => x - y);
  const option = (x: Branch) => h`<option value="${x.id}">${x.name}${x.id === b.homeBranchId ? ' (on screen)' : ''}${x.status === 'closed' ? ', closed' : x.health !== 'green' ? ', needs help' : ''}</option>`;
  return h`<select class="o-select" aria-label="${label}" data-testid="${id}" data-change="ui/branch" data-value="${selected}">${districts.map((d) =>
    h`<optgroup label="${DISTRICTS[d - 1].name}">${b.branches.filter((x) => x.district === d).sort((x, y) => x.site - y.site).map(option)}</optgroup>`)}</select>`;
}

const HATS: Record<Exclude<MinifigLook['hat'], 'none'>, string> = {
  cap: 'M5 13 Q6 1 20 1 Q34 1 35 13 Q40 14 39 17 Q29 13 5 15 Z', beanie: 'M4 14 Q5 1 20 1 Q35 1 36 14 Q20 9 4 14 Z', sunhat: 'M-3 14 Q4 10 7 10 Q9 0 20 0 Q31 0 33 10 Q36 10 43 14 Q20 19 -3 14 Z',
};
/** The whole chibi figure, for the character editor. */
export const figure = (look: MinifigLook): Html => h`<svg class="o-figure" viewBox="-6 -4 52 84" aria-hidden="true">
  <path d="M12 60 h7 v14 h-7 Z M21 60 h7 v14 h-7 Z" fill="${hex(look.bottom)}"/><ellipse cx="15" cy="75" rx="5" ry="3" fill="#2b2523"/><ellipse cx="25" cy="75" rx="5" ry="3" fill="#2b2523"/>
  <path d="M12 45 L6 58 M28 45 L34 58" stroke="${hex(look.top)}" stroke-width="6" stroke-linecap="round"/><circle cx="5.500" cy="60" r="3" fill="${hex(look.skin)}"/><circle cx="34.500" cy="60" r="3" fill="${hex(look.skin)}"/>
  <path d="M12 42 Q20 38 28 42 L31 62 Q20 67 9 62 Z" fill="${hex(look.top)}"/>${look.apron !== null ? h`<path d="M15 44 h10 l1 8 h3 l1 14 Q20 69 10 66 l1 -14 h3 Z" fill="${hex(look.apron)}"/>` : ''}
  <g transform="translate(20 22) scale(1.45) translate(-20 -19)">${head(look)}</g></svg>`;
export const face = (look: MinifigLook): Html => h`<svg class="o-face" viewBox="0 0 40 44" aria-hidden="true"><path d="M9 44 Q11 32 20 32 Q29 32 31 44 Z" fill="${hex(look.top)}"/>${look.apron !== null ? h`<path d="M14 44 L15 34 H25 L26 44 Z" fill="${hex(look.apron)}"/>` : ''}${head(look)}</svg>`;
function head(look: MinifigLook): Html {
  const hair = hex(look.hairColor), skin = hex(look.skin), style = look.hat === 'none' ? look.hair : look.hair === 'bald' ? 'bald' : look.hair === 'long' || look.hair === 'ponytail' ? 'long' : 'short';
  const behind = style === 'long' ? h`<path d="M4 18 Q4 4 20 4 Q36 4 36 18 V33 Q30 37 20 36 Q10 37 4 33 Z" fill="${hair}"/>`
    : style === 'bun' ? h`<circle cx="20" cy="2.500" r="5" fill="${hair}"/>` : style === 'ponytail' ? h`<path d="M32 9 Q42 12 38 30 Q33 26 31 14 Z" fill="${hair}"/>`
      : style === 'curly' ? h`<g fill="${hair}"><circle cx="6" cy="17" r="5"/><circle cx="8" cy="9" r="5"/><circle cx="15" cy="5" r="5"/><circle cx="25" cy="5" r="5"/><circle cx="32" cy="9" r="5"/><circle cx="34" cy="17" r="5"/></g>` : '';
  const fringe = style === 'bald' ? '' : style === 'side-part' || style === 'ponytail' ? h`<path d="M6 21 Q4 5 20 5 Q36 5 34 21 Q32 15 27 13 Q18 17 9 14 Q7 17 6 21 Z" fill="${hair}"/>`
    : h`<path d="M6 21 Q4 5 20 5 Q36 5 34 21 Q33 16 30 13 Q28 16 25 13 Q22 17 19 13 Q16 17 13 13 Q8 16 6 21 Z" fill="${hair}"/>`;
  const eye = (x: number) => h`<ellipse cx="${x}" cy="21" rx="2.200" ry="3.100" fill="#2a1a16"/><circle cx="${x + 0.7}" cy="19.800" r="0.900" fill="#fff"/>`;
  return h`${behind}<circle cx="6.500" cy="21" r="2.400" fill="${skin}"/><circle cx="33.500" cy="21" r="2.400" fill="${skin}"/><ellipse cx="20" cy="19.500" rx="13.500" ry="13" fill="${skin}"/>
    <ellipse cx="11" cy="25" rx="2.400" ry="1.300" fill="#ee7f7c" opacity=".7"/><ellipse cx="29" cy="25" rx="2.400" ry="1.300" fill="#ee7f7c" opacity=".7"/>${eye(14.5)}${eye(25.5)}
    <path d="M17.500 26 Q20 28.500 22.500 26" fill="none" stroke="#2a1a16" stroke-width="1.200" stroke-linecap="round"/>${fringe}${look.hat === 'none' ? '' : h`<path d="${HATS[look.hat]}" fill="${hex(look.hatColor)}"/>`}`;
}
const LIQUID: Record<DrinkId, string[]> = {
  usucha: ['#7fae3f'], 'matcha-latte': ['#a9c77b', '#e9e6d2'], 'iced-matcha-latte': ['#7fae3f', '#ece9da'], 'hojicha-latte': ['#a9713f', '#dcc3a0'],
  'strawberry-matcha': ['#7fae3f', '#f1ece0', '#d9485a'], 'kuro-latte': ['#9dbb72', '#4a4a48'],
};
export function drinkArt(id: DrinkId): Html {
  const layers = LIQUID[id], vessel = RECIPES[id].steps[0];
  const shape = vessel.kind === 'vessel' && vessel.item === 'bowl' ? 'M5 16 H43 Q42 36 30 38 H18 Q6 36 5 16 Z' : vessel.kind === 'vessel' && vessel.item === 'cup' ? 'M10 11 H36 V32 Q36 38 30 38 H16 Q10 38 10 32 Z' : 'M13 6 H35 L32 40 H16 Z';
  const top = shape.startsWith('M5') ? 18 : shape.startsWith('M10') ? 14 : 10, step = (40 - top) / layers.length;
  const glass = RECIPES[id].iced;
  return h`<svg class="o-drink" viewBox="0 0 48 44" aria-hidden="true"><clipPath id="clip-${id}"><path d="${shape}"/></clipPath>
    <path d="${shape}" fill="${glass ? '#cfe3e6' : '#30332f'}" opacity="${glass ? 0.35 : 1}"/>
    <g clip-path="url(#clip-${id})">${layers.map((c, i) => h`<rect x="0" y="${top + i * step}" width="48" height="${step + 1}" fill="${c}"/>`)}
    ${glass ? h`<g fill="#fff" opacity=".45"><rect x="17" y="12" width="7" height="7" rx="1.5" transform="rotate(12 20 15)"/><rect x="25" y="15" width="6" height="6" rx="1.5" transform="rotate(-14 28 18)"/></g>` : ''}</g>
    ${vessel.kind === 'vessel' && vessel.item === 'cup' ? h`<path d="M36 17 h4 q3 0 3 5 t-3 6 h-4" fill="none" stroke="#30332f" stroke-width="3"/>` : ''}<path d="${shape}" fill="none" stroke="#70796f" stroke-width="1"/></svg>`;
}
/** Matcha block with studs for each supplier: price, reliability and leaf quality differ in shape, not in colour alone. */
export const supplierMark = (id: SupplierId): Html => h`<svg class="o-mark" viewBox="0 0 28 28" aria-hidden="true"><rect x="2" y="8" width="24" height="18" rx="3" fill="#2d3531"/>${
  [0, 1, 2].slice(0, id === 'dockside' ? 1 : id === 'morning-leaf' ? 2 : 3).map((i) => h`<rect x="${5 + i * 7}" y="4" width="5" height="5" rx="1" fill="#9ccb5f"/>`)}</svg>`;
const GLYPHS: Record<string, number[]> = {
  K: [17, 18, 20, 24, 20, 18, 17], U: [17, 17, 17, 17, 17, 17, 14], R: [30, 17, 17, 30, 20, 18, 17], O: [14, 17, 17, 17, 17, 17, 14],
  M: [17, 27, 21, 21, 17, 17, 17], A: [14, 17, 17, 31, 17, 17, 17], T: [31, 4, 4, 4, 4, 4, 4], C: [14, 17, 16, 16, 16, 17, 14], H: [17, 17, 17, 31, 17, 17, 17],
};
/** The rooftop sign, flat: studded brick letters. */
export function wordmark(text: string, className: string, color: string): Html {
  const cells: Html[] = [];
  [...text].forEach((ch, i) => GLYPHS[ch].forEach((bits, y) => {
    for (let x = 0; x < 5; x++) if (bits & (16 >> x)) cells.push(h`<use href="#o-stud-${text}" x="${(i * 6 + x) * 10}" y="${y * 10}"/>`);
  }));
  return h`<svg class="${className}" viewBox="0 0 ${text.length * 60 - 10} 73" role="img" aria-label="${text}"><defs><g id="o-stud-${text}"><rect y="2.6" width="10" height="10" fill="#000" opacity=".5"/><rect width="9.6" height="9.6" rx="1" fill="${color}"/><circle cx="4.8" cy="5.4" r="2.7" fill="#000" opacity=".22"/><circle cx="4.8" cy="4.6" r="2.7" fill="${color}"/><path d="M2.7 3.9 a2.4 2.4 0 0 1 3.8 -1" stroke="#fff" stroke-width=".7" fill="none" opacity=".5"/></g></defs>${cells}</svg>`;
}
export const peopleText = (n: number): string => count(n, 'person', 'people');
