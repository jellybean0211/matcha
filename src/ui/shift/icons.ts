import type { Chore, DrinkId, FinishItemId, RecipeStep, VesselId } from '../../contract';

const GREEN = '#9ccb5f', BROWN = '#b57a4a', MILK = '#f1efe6', PINK = '#ec8fa6', ICE = '#a9d8e6', WATER = '#8fc6dc', WOOD = '#d8b27c', DARK = '#4a514d';
const art = {
  bowl: `<ellipse cx="16" cy="12" rx="11" ry="3.4" fill="${GREEN}"/><path d="M5 12c0 8 4 12 8 12h6c4 0 8-4 8-12"/><path d="M12 24v3h8v-3"/>`,
  cup: `<path d="M6 9h16v11a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M22 12h1.5a3.8 3.8 0 0 1 0 8H22"/><path d="M7.5 13h13" stroke="${GREEN}" stroke-width="3"/>`,
  glass: `<path d="M9.2 12h13.6l-1.2 13.6H10.4z" fill="${GREEN}" stroke="none"/><path d="M8 4h16l-2.2 23H10.2z"/>`,
  siftMatcha: sieve(GREEN), siftHojicha: sieve(BROWN),
  water: `<path d="M16 4c5 6.5 8.5 10 8.5 14.5a8.5 8.5 0 0 1-17 0C7.500 14 11 10.500 16 4z" fill="${WATER}" fill-opacity=".45"/><path d="M12 19a4 4 0 0 0 4 4"/>`,
  whisk: `<path d="M12 3h8v9h-8z" fill="${WOOD}"/><path d="M12 12 7 27M14.500 12 12.500 28M17.500 12l2 16M20 12l5 15M9.500 20h13" stroke="${WOOD}"/>`,
  milk: `<path d="M9 13h14v14H9z" fill="${MILK}" fill-opacity=".22"/><path d="M9 13l3.500-6h7L23 13v14H9zM12.500 7V4h7v3M9 13h14"/><path d="M13 20h6" stroke="${MILK}" stroke-width="3"/>`,
  strawberry: `<path d="M16 28C9 24 6 18 7 13.500 8 10 12 9.500 16 11c4-1.500 8-1 9 2.500 1 4.500-2 10.500-9 14.500z" fill="${PINK}" fill-opacity=".55" stroke="${PINK}"/><path d="M16 11V5M16 10 11 7M16 10l5-3" stroke="${GREEN}"/><path d="M12 16v1M20 16v1M16 19v1M14 23v.5M18.500 23v.5"/>`,
  ice: `<rect x="4" y="13" width="13" height="13" rx="3" fill="${ICE}" fill-opacity=".4" stroke="${ICE}"/><rect x="15" y="5" width="12" height="12" rx="3" fill="${ICE}" fill-opacity=".4" stroke="${ICE}"/><path d="M8 17v4M19 9v3"/>`,
  sesame: `<g fill="${DARK}"><ellipse cx="10" cy="10" rx="2.600" ry="4" transform="rotate(-30 10 10)"/><ellipse cx="21" cy="9" rx="2.600" ry="4" transform="rotate(25 21 9)"/><ellipse cx="16" cy="18" rx="2.600" ry="4"/><ellipse cx="8" cy="23" rx="2.600" ry="4" transform="rotate(40 8 23)"/><ellipse cx="24" cy="22" rx="2.600" ry="4" transform="rotate(-40 24 22)"/></g>`,
  kettle: `<path d="M8 13h14l2.500 12a2 2 0 0 1-2 2H7.500a2 2 0 0 1-2-2z"/><path d="M8.500 17 3 12M10 13c0-9 10-9 10 0"/><path d="M13 10h4"/>`,
  serve: `<path d="M4 23h24"/><path d="M7 20a9 9 0 0 1 18 0z" fill="${GREEN}" fill-opacity=".5"/><path d="M16 11V8"/><path d="M10 27h12"/>`,
  bin: `<path d="M7 10h18M13 10V6h6v4M9 10l1.500 17h11L23 10M14 15v7M18 15v7"/>`,
  mouse: `<rect x="9" y="4" width="14" height="24" rx="7"/><path d="M16 9v4"/>`,
  order: `<path d="M8 5h16v22l-4-2.500-4 2.500-4-2.500L8 27z"/><path d="M12 11h8M12 16h8"/>`,
  table: `<path d="M4 12h24M8 12v14M24 12v14"/><path d="M12 12c0-4 8-4 8 0" fill="${GREEN}" fill-opacity=".5"/><path d="M20 5l1.500-2M24 7l2-1"/>`,
  wash: `<path d="M4 17h24l-2.500 9h-19z"/><circle cx="11" cy="11" r="3"/><circle cx="18" cy="8" r="2"/><circle cx="21" cy="13" r="2"/>`,
  pause: `<path d="M11 7v18M21 7v18" stroke-width="4"/>`,
  star: `<path d="M16 4l3.700 7.700 8.300 1.100-6.100 5.800 1.500 8.400L16 23l-7.400 4 1.500-8.400L4 12.800l8.300-1.100z" fill="${GREEN}" stroke="${GREEN}"/>`,
  check: `<path d="M7 17l6 6 12-14" stroke="${GREEN}" stroke-width="4"/>`,
  guest: `<circle cx="16" cy="10" r="5.500"/><path d="M6 28c0-13 20-13 20 0z"/>`,
  chair: `<path d="M10 4v24M10 16h13v12M10 9h4"/><path d="M10 16h13" stroke-width="4"/>`,
  talk: `<path d="M16 6v12" stroke-width="5"/><path d="M16 25v.5" stroke-width="5.500"/>`,
  dots: `<path d="M8 16h.1M16 16h.1M24 16h.1" stroke-width="5"/>`,
  hand: `<path d="M11 17V8a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v11c0 6-3 9-7 9-5 0-7-4-10-9 1.500-2 3.500-1.500 5 .5z"/>`,
  usucha: `<path d="M4 12c0 9 4 13 9 13h6c5 0 9-4 9-13z" fill="#2c322f"/><ellipse cx="16" cy="12" rx="12" ry="4.600" fill="${GREEN}"/><path d="M12 11.500h2M17 13h2" stroke="#dcefc0" stroke-width="1.600"/>`,
  'matcha-latte': mug(GREEN), 'hojicha-latte': mug(BROWN), 'kuro-latte': mug('#5d645f', `<path d="M10 8.500h.1M14 10h.1M18 8.500h.1" stroke="#f1efe6" stroke-width="2.200"/>`),
  'iced-matcha-latte': tall(MILK, GREEN), 'strawberry-matcha': tall(PINK, GREEN),
} as const;
function mug(drink: string, extra = ''): string {
  return `<path d="M5 9h18v10a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z" fill="${MILK}" stroke="${MILK}"/><path d="M23 12h1.500a4 4 0 0 1 0 8H22.500" stroke="${MILK}" stroke-width="2.600"/><ellipse cx="14" cy="9.500" rx="9" ry="3.800" fill="${drink}" stroke="${MILK}"/>${extra}`;
}
function tall(low: string, high: string): string {
  return `<path d="M9.400 17h13.200l-1 10H10.400z" fill="${low}" stroke="none"/><path d="M8.600 9h14.800l-.800 8H9.400z" fill="${high}" stroke="none"/><path d="M12 10h4v4h-4zM17.500 12.500h3.500V16h-3.500z" fill="${ICE}" stroke="none"/><path d="M8 5h16l-2.200 22.500H10.200z"/><path d="M18 14 22 2" stroke="${WOOD}"/>`;
}
function sieve(powder: string): string {
  return `<path d="M4 9h18M5 9c0 10 16 10 16 0M22 9h7" /><path d="M8 11.500h10" stroke="${powder}" stroke-width="3"/><path d="M9 21v1M13 22v1M17 21v1M11 25v2M15 26v2" stroke="${powder}" stroke-width="2.600"/>`;
}
export type IconId = keyof typeof art;
export const icon = (id: IconId): string =>
  `<svg class="icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[id]}</svg>`;

export const drinkIcon = (id: DrinkId): string => icon(id);

export function stepIcon(step: RecipeStep): IconId {
  switch (step.kind) {
    case 'vessel': case 'finish': case 'pour': return step.item;
    case 'sift': return step.item === 'hojicha' ? 'siftHojicha' : 'siftMatcha';
    default: return step.kind;
  }
}
export function stepName(step: RecipeStep): string {
  switch (step.kind) {
    case 'vessel': return `Take a ${step.item}`;
    case 'sift': return `Sift ${step.item}`;
    case 'water': return 'Pour water';
    case 'whisk': return 'Whisk';
    case 'pour': return `Pour ${step.item}`;
    case 'finish': return `Add ${step.item}`;
  }
}
export const ITEM_NAMES: Record<VesselId | FinishItemId, string> = { bowl: 'Bowl', cup: 'Cup', glass: 'Glass', ice: 'Ice', sesame: 'Sesame' };
export const CHORE_ICONS: Record<Chore['kind'], IconId> = { 'take-order': 'order', 'clear-table': 'table', 'wash-up': 'wash' };
