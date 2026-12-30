/** Small building blocks used by several office screens. */
import type { Branch, BusinessState, DrinkId, Expression, MinifigLook, WeeklyReport } from '../../contract';
import { DISTRICTS, QUIT_MORALE, RECIPES } from '../../data';
import { randomLook, suit } from '../../looks';
import { photo, portrait } from '../../render/photos';
import { makeRandom } from '../../rng';
import { emptyArt, glyph, type GlyphId } from './art';
import { h, type Html, off, on, type Part } from './html';
import { count, money, percent, signed } from './model';
import type { Command } from './uiState';

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const num = (v: Part): Html => h`<span class="num">${v}</span>`;
export const stars = (value: number): Html =>
  h`<span class="o-stars" role="img" aria-label="${value.toFixed(1)} of 5 stars"><i style="width:${(value / 5) * 100}%">★★★★★</i>★★★★★</span>`;
export const bar = (value: number, label: string, low = 0.4, icon?: GlyphId): Html =>
  h`<span class="o-bar ${value < low ? 'low' : ''}" role="img" aria-label="${label} ${percent(value)}" data-tip="${label} ${percent(value)}"><b>${icon ? glyph(icon) : ''}<span>${label}</span></b><i><u style="width:${percent(Math.min(1, Math.max(0, value)))}"></u></i><em class="num">${Math.round(value * 100)}</em></span>`;
export interface Choice { label: string; command: Command; active: boolean; id?: string; detail?: string; disabled?: boolean; art?: Html; chips?: Html | '' }
export const segmented = (name: string, choices: Choice[]): Html =>
  h`<div class="o-seg ${choices.some((c) => c.art) ? 'art' : ''}" role="group" aria-label="${name}">${choices.map((c) =>
    h`<button type="button" aria-pressed="${c.active ? 'true' : 'false'}" ${c.id ? h`data-testid="${c.id}"` : ''} ${c.detail ? h`data-tip="${c.detail}" aria-description="${c.detail}"` : ''} ${off(!!c.disabled)} ${on(c.command)}>${c.art ? h`<span class="o-art">${c.art}</span>` : ''}${c.label}${c.chips ? h`<span class="o-chips">${c.chips}</span>` : ''}</button>`)}</div>`;
export interface ButtonOptions { kind?: 'primary' | 'ghost' | 'plain' | 'gold' | 'blue'; id?: string; disabled?: boolean; small?: boolean; title?: string }
export const button = (label: Part, command: Command, o: ButtonOptions = {}): Html =>
  h`<button type="button" class="btn ${o.kind && o.kind !== 'plain' ? `btn-${o.kind}` : ''} ${o.small ? 'o-small' : ''}" ${o.id ? h`data-testid="${o.id}"` : ''} ${o.title ? h`title="${o.title}"` : ''} ${off(!!o.disabled)} ${on(command)}>${label}</button>`;
/** Two clicks for things that cannot be undone. */
export const confirmButton = (armed: string | null, key: string, label: Part, sure: string, command: Command, o: ButtonOptions = {}): Html =>
  armed === key ? h`<span class="o-armed">${button(sure, command, { ...o, kind: 'plain' })}</span>` : button(label, { type: 'ui/confirm', key }, o);
export const section = (title: Part, body: Part, aside: Part = ''): Html =>
  h`<section class="o-sec"><header><h3>${title}</h3>${aside ? h`<div class="o-aside">${aside}</div>` : ''}</header>${body}</section>`;
/** The full sentence behind a picture: shown on hover, read out by a screen reader. */
export const about = (name: string, detail = ''): Html => h`role="group" aria-label="${detail ? `${name}. ${detail}` : name}" ${detail ? h`data-tip="${detail}"` : ''}`;
export interface Tile { id: string; name: string; detail: string; art: Html; state?: 'owned' | 'out' | 'later' | 'active'; chips?: Part; end?: Part; attrs?: Part }
/** Picture on top, one line of words below. */
export const tile = (t: Tile): Html => h`<div class="o-tile ${t.state ?? ''}" data-testid="tile-${t.id}" ${about(t.name, `${t.detail}${t.state === 'owned' ? '. Owned' : ''}`)} ${t.attrs}>
  <div class="o-art">${t.art}${t.chips ? h`<div class="o-chips">${t.chips}</div>` : ''}${t.state === 'owned' ? h`<span class="o-check">${glyph('check')}</span>` : ''}</div>
  <div class="o-cap"><h4>${t.name}</h4>${t.end ?? ''}</div></div>`;
/** Price button. Says how much is missing when it is out of reach. */
export const priceButton = (cost: number, cash: number, command: Command, o: ButtonOptions = {}): Html =>
  h`<span ${cost > cash ? h`data-tip="${money(cost - cash)} more needed"` : ''}>${button(cost ? h`<span class="num">${money(cost)}</span>` : 'Learn', command, { small: true, kind: 'primary', ...o })}</span>`;
export const fact = (icon: GlyphId, name: string, value: Part, tone = ''): Html => h`<div class="o-fact ${tone}" ${about(name)} data-tip="${name}">${glyph(icon)}<b class="num">${value}</b></div>`;
const seedOf = (text: string) => [...text].reduce((n, ch) => (Math.imul(n, 31) + ch.charCodeAt(0)) | 0, 7);
/** Somebody we have no portrait of. The same key always gives the same person. */
export const stranger = (key: string): MinifigLook => suit(randomLook(makeRandom(seedOf(key))), key);
export interface Talk { look: MinifigLook; name: string; role?: string; mood: Mood; line: Part; below?: Part }
export const talk = (t: Talk): Html => h`<div class="o-talk"><div class="o-speaker" data-testid="speaker">${face(t.look, t.mood)}<b>${t.name}</b>${t.role ? h`<small>${t.role}</small>` : ''}</div>
  <div class="o-says"><p data-testid="says">${t.line}</p>${t.below ?? ''}</div></div>`;
const STEPS: [keyof NonNullable<WeeklyReport['cashSteps']>, GlyphId, string, string][] = [
  ['start', 'coin', 'Cash when the week began', ''], ['profit', 'chart', 'Profit', 'Loss'], ['stock', 'box', 'Used stock and bills for later', 'Stock and bills paid ahead'], ['raised', 'desk', 'Loans and shares', 'Loans and shares paid back'],
  ['spent', 'house', 'Sold', 'Cafes, tools, courses'], ['loan', 'desk', '', 'Loan paid down'], ['investor', 'guest', '', 'Investor'], ['end', 'coin', 'Cash now', ''],
];
/** Why the cash is not simply the profit on top of the old cash. */
export const cashSteps = (r: WeeklyReport): Html | '' => (r.cashSteps ? h`<div class="o-moved o-steps" data-testid="cash-steps"><small>From profit to cash</small>${STEPS.filter(([key]) => key === 'start' || key === 'end' || Math.abs(r.cashSteps![key]) >= 1).map(([key, icon, up, down]) => { const v = r.cashSteps![key], edge = key === 'start' || key === 'end'; return h`<span class="${edge ? 'edge' : v < 0 ? 'bad' : 'good'}" data-value="${v}">${glyph(icon)}<b class="num">${edge ? money(v) : signed(v)}</b> ${v < 0 && !edge ? down : up}</span>`; })}</div>` : '');
export const empty = (text: string): Html => h`<div class="o-empty">${emptyArt}<p>${text}</p></div>`;
const HEALTH_NAMES = { green: 'Healthy', amber: 'Problem', red: 'Losing money' } as const;
const HEALTH_FACES = { green: 'smile', amber: 'meh', red: 'frown' } as const;
export const health = (x: Branch): Html => h`<span class="o-health ${x.status === 'open' ? x.health : 'off'}">${glyph(x.status === 'open' ? HEALTH_FACES[x.health] : x.status === 'closed' ? 'lock' : 'clock')}${x.status === 'closed' ? 'Closed' : x.status === 'pending' ? 'Getting ready to open' : HEALTH_NAMES[x.health]}</span>`;

export function branchPicker(b: BusinessState, selected: string, label: string, id: string): Html {
  if (b.branches.length < 2) return h`<strong>${b.branches[0].name}</strong>`;
  const districts = [...new Set(b.branches.map((x) => x.district))].sort((x, y) => x - y);
  const option = (x: Branch) => h`<option value="${x.id}">${x.name}${x.id === b.homeBranchId ? ' (on screen)' : ''}${x.status === 'closed' ? ', closed' : id === 'staff-branch' && x.staff.some((s) => s.morale < QUIT_MORALE) ? ' ⚠ may quit' : x.health !== 'green' ? ', needs help' : ''}</option>`;
  return h`<select class="o-select" aria-label="${label}" data-testid="${id}" data-change="ui/branch" data-value="${selected}">${districts.map((d) =>
    h`<optgroup label="${DISTRICTS[d - 1].name}">${b.branches.filter((x) => x.district === d).sort((x, y) => x.site - y.site).map(option)}</optgroup>`)}</select>`;
}

const HATS: Record<Exclude<MinifigLook['hat'], 'none'>, string> = {
  cap: 'M5 13 Q6 1 20 1 Q34 1 35 13 Q40 14 39 17 Q29 13 5 15 Z', beanie: 'M4 14 Q5 1 20 1 Q35 1 36 14 Q20 9 4 14 Z', tudung: 'M4 22 Q3 2 20 2 Q37 2 36 22 Q37 34 31 40 Q20 46 9 40 Q3 34 4 22 Z M9 20 Q9 31 20 32 Q31 31 31 20 Q30 9 20 9 Q10 9 9 20 Z', sunhat: 'M-3 14 Q4 10 7 10 Q9 0 20 0 Q31 0 33 10 Q36 10 43 14 Q20 19 -3 14 Z',
};
export type Mood = 'happy' | 'worried' | 'sad' | 'angry';
const EXPRESSIONS: Record<Mood, Expression> = { happy: 'happy', worried: 'worried', sad: 'worried', angry: 'angry' };
/** A portrait of the figure that walks the room. The drawing only stands in while it is being taken. */
export function face(look: MinifigLook, mood: Mood = 'happy'): Html {
  const url = portrait(look, EXPRESSIONS[mood]);
  if (url) return h`<svg class="o-face" viewBox="0 0 40 44" data-look="${look.skin}-${look.hair}" aria-hidden="true"><image href="${url}" width="40" height="44"/></svg>`;
  return h`<svg class="o-face" viewBox="0 0 40 44" data-look="${look.skin}-${look.hair}" aria-hidden="true"><path d="M9 44 Q11 32 20 32 Q29 32 31 44 Z" fill="${hex(look.top)}"/>${look.apron !== null ? h`<path d="M14 44 L15 34 H25 L26 44 Z" fill="${hex(look.apron)}"/>` : ''}${head(look, mood)}</svg>`;
}
const MOUTHS: Record<Mood, string> = { happy: 'M17 26 Q20 29 23 26', worried: 'M17.500 27.500 Q19 26 20 27.200 T22.500 27', sad: 'M17 28.500 Q20 25.500 23 28.500', angry: 'M17 28 H23' };
const BROWS: Record<Mood, string> = { happy: '', worried: 'M12 16.500 L16.500 15 M28 16.500 L23.500 15', sad: 'M12 17 L16.500 14.800 M28 17 L23.500 14.800', angry: 'M12 14.800 L17 17 M28 14.800 L23 17' };
function head(look: MinifigLook, mood: Mood = 'happy'): Html {
  const hair = hex(look.hairColor), skin = hex(look.skin), style = look.hat === 'none' ? look.hair : look.hair === 'bald' ? 'bald' : look.hair === 'long' || look.hair === 'ponytail' ? 'long' : 'short';
  const behind = style === 'long' ? h`<path d="M4 18 Q4 4 20 4 Q36 4 36 18 V33 Q30 37 20 36 Q10 37 4 33 Z" fill="${hair}"/>`
    : style === 'bun' ? h`<circle cx="20" cy="2.500" r="5" fill="${hair}"/>` : style === 'ponytail' ? h`<path d="M32 9 Q42 12 38 30 Q33 26 31 14 Z" fill="${hair}"/>`
      : style === 'curly' ? h`<g fill="${hair}"><circle cx="6" cy="17" r="5"/><circle cx="8" cy="9" r="5"/><circle cx="15" cy="5" r="5"/><circle cx="25" cy="5" r="5"/><circle cx="32" cy="9" r="5"/><circle cx="34" cy="17" r="5"/></g>` : '';
  const fringe = style === 'bald' ? '' : style === 'side-part' || style === 'ponytail' ? h`<path d="M6 21 Q4 5 20 5 Q36 5 34 21 Q32 15 27 13 Q18 17 9 14 Q7 17 6 21 Z" fill="${hair}"/>`
    : h`<path d="M6 21 Q4 5 20 5 Q36 5 34 21 Q33 16 30 13 Q28 16 25 13 Q22 17 19 13 Q16 17 13 13 Q8 16 6 21 Z" fill="${hair}"/>`;
  const eye = (x: number) => h`<ellipse cx="${x}" cy="21" rx="2.200" ry="3.100" fill="#2a1a16"/><circle cx="${x + 0.7}" cy="19.800" r="0.900" fill="#fff"/>`;
  return h`${behind}<circle cx="6.500" cy="21" r="2.400" fill="${skin}"/><circle cx="33.500" cy="21" r="2.400" fill="${skin}"/><ellipse cx="20" cy="19.500" rx="13.500" ry="13" fill="${skin}"/>
    <ellipse cx="11" cy="25" rx="2.400" ry="1.300" fill="#ee7f7c" opacity=".7"/><ellipse cx="29" cy="25" rx="2.400" ry="1.300" fill="#ee7f7c" opacity=".7"/>${eye(14.5)}${eye(25.5)}
    <path d="${MOUTHS[mood]}" fill="none" stroke="#2a1a16" stroke-width="1.300" stroke-linecap="round"/>${fringe}${BROWS[mood] ? h`<path d="${BROWS[mood]}" fill="none" stroke="#2a1a16" stroke-width="1.500" stroke-linecap="round"/>` : ''}${look.hat === 'none' ? '' : h`<path fill-rule="evenodd" d="${HATS[look.hat]}" fill="${hex(look.hatColor)}"/>`}`;
}
const LIQUID: Record<DrinkId, string[]> = {
  usucha: ['#7fae3f'], 'matcha-latte': ['#a9c77b', '#e9e6d2'], 'iced-matcha-latte': ['#7fae3f', '#ece9da'], 'hojicha-latte': ['#a9713f', '#dcc3a0'],
  'strawberry-matcha': ['#7fae3f', '#f1ece0', '#d9485a'], 'kuro-latte': ['#9dbb72', '#4a4a48'],
};
const GARNISH: Partial<Record<DrinkId, Html>> = {
  'strawberry-matcha': h`<path d="M36 15 Q29 9 31 4 Q33 1 36 2.500 Q39 1 41 4 Q43 9 36 15 Z" fill="#d9485a"/><path d="M32 2.500 L36 -0.500 L40 2.500 L36 4 Z" fill="#9ccb5f"/>`,
  'kuro-latte': h`<g fill="#1d2320"><ellipse cx="17" cy="15.500" rx="1.500" ry=".8"/><ellipse cx="22" cy="17" rx="1.500" ry=".8"/><ellipse cx="27" cy="15.300" rx="1.500" ry=".8"/><ellipse cx="31" cy="17" rx="1.500" ry=".8"/></g>`,
  'hojicha-latte': h`<path d="M22 19 Q16 15 22 12 Q28 15 22 19 Z" fill="#6b4021"/>`, 'iced-matcha-latte': h`<path d="M28 20 L33 0" stroke="#d8b27c" stroke-width="2" stroke-linecap="round"/>`,
};
export function drinkArt(id: DrinkId): Html {
  const url = photo(id);
  if (url) return h`<svg class="o-drink" viewBox="12 0 72 64" aria-hidden="true"><image href="${url}" width="96" height="64"/></svg>`;
  const layers = LIQUID[id], vessel = RECIPES[id].steps[0];
  const shape = vessel.kind === 'vessel' && vessel.item === 'bowl' ? 'M5 16 H43 Q42 36 30 38 H18 Q6 36 5 16 Z' : vessel.kind === 'vessel' && vessel.item === 'cup' ? 'M10 11 H36 V32 Q36 38 30 38 H16 Q10 38 10 32 Z' : 'M13 6 H35 L32 40 H16 Z';
  const top = shape.startsWith('M5') ? 18 : shape.startsWith('M10') ? 14 : 10, step = (40 - top) / layers.length;
  const glass = RECIPES[id].iced;
  return h`<svg class="o-drink" viewBox="0 0 48 44" aria-hidden="true"><clipPath id="clip-${id}"><path d="${shape}"/></clipPath>
    <path d="${shape}" fill="${glass ? '#cfe3e6' : '#30332f'}" opacity="${glass ? 0.35 : 1}"/>
    <g clip-path="url(#clip-${id})">${layers.map((c, i) => h`<rect x="0" y="${top + i * step}" width="48" height="${step + 1}" fill="${c}"/>`)}
    ${glass ? h`<g fill="#fff" opacity=".45"><rect x="17" y="12" width="7" height="7" rx="1.5" transform="rotate(12 20 15)"/><rect x="25" y="15" width="6" height="6" rx="1.5" transform="rotate(-14 28 18)"/></g>` : ''}</g>
    ${vessel.kind === 'vessel' && vessel.item === 'cup' ? h`<path d="M36 17 h4 q3 0 3 5 t-3 6 h-4" fill="none" stroke="#8d978f" stroke-width="3.400"/>` : ''}<path d="${shape}" fill="none" stroke="#70796f" stroke-width="1"/>${GARNISH[id] ?? ''}${glass ? '' : h`<path d="M19 8 q-2 -2 0 -4 t0 -4 M27 8 q-2 -2 0 -4 t0 -4" fill="none" stroke="#f1efe6" stroke-width="1.200" stroke-linecap="round" opacity=".5"/>`}</svg>`;
}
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
export const confetti: Html = h`<span class="o-confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => h`<i style="--a:${i * 15 + (i % 3) * 5}deg;--d:${120 + ((i * 37) % 90)}px;--c:${['#9ccb5f', '#e6c25a', '#ec9fb2', '#8fc6dc'][i % 4]}"></i>`)}</span>`;
export const peopleText = (n: number): string => count(n, 'person', 'people');
