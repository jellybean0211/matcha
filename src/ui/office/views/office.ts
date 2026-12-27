import type { WeatherKind } from '../../../contract';
import { EMPIRE, QUIT_MORALE, SEASONS, WEATHER } from '../../../data';
import { calendar } from '../../../selectors';
import { glyph, type GlyphId } from '../art';
import { h, type Html, on, type Part } from '../html';
import { money, percent } from '../model';
import { wordmark } from '../parts';
import { nextStep } from '../steps';
import type { Tab, ViewContext } from '../uiState';
import { booksView } from './books';
import { cityView } from './city';
import { equipmentView } from './equipment';
import { decorateView } from './decorate';
import { reviewsView } from './reviews';
import { staffView } from './staff';
import { inDanger } from './runCard';
import { supplyView } from './supply';

const VIEWS: Record<Tab, (view: ViewContext) => Html> = { supply: supplyView, staff: staffView, equipment: equipmentView, decorate: decorateView, reviews: reviewsView, books: booksView, city: cityView };
const OPERATIONS: [Tab, string, GlyphId][] = [['supply', 'Supply', 'truck'], ['staff', 'Staff', 'guest'], ['equipment', 'Equipment', 'chair'], ['decorate', 'Decoration', 'brush']];
const REST: [Tab, string, GlyphId][] = [['reviews', 'Reviews', 'star'], ['books', 'Books', 'chart'], ['city', 'Map', 'house']];

const SKY: Record<WeatherKind, GlyphId> = { clear: 'sun', cloudy: 'cloud', rain: 'rain', heatwave: 'heat', snow: 'snow' };

export function officeView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business, { season, weekOfSeason, year } = calendar(b.week);
  const step = nextStep(b), leaving = b.branches.some((x) => x.staff.some((p) => p.morale < QUIT_MORALE));
  const tab = ([id, name, icon]: [Tab, string, GlyphId]) =>
    h`<button type="button" data-testid="tab-${id}" ${ui.tab === id && !ui.closed ? h`aria-current="page"` : ''} ${on({ type: 'ui/tab', tab: id })}>${glyph(icon)}<span>${name}</span>${ui.fresh.includes(id) ? h`<i class="new">New</i>` : step?.tab === id && !step.wait && step.cost <= b.cash ? h`<i class="dot"></i>` : id === 'staff' && leaving ? h`<i class="warn">!</i>` : ''}</button>`;
  const stat = (icon: GlyphId, name: string, value: Part) => h`<div data-tip="${name}">${glyph(icon)}<dt>${name}</dt><dd>${value}</dd></div>`;
  return h`<div class="o-office" data-testid="office-ui">
    <header class="o-top panel">${wordmark('KURO', 'o-logo', '#9ccb5f')}<dl>
      ${stat('calendar', `${SEASONS[season].name}, week ${weekOfSeason} of 13${year > 1 ? `, year ${year}` : ''}`, h`<small>Week</small> <span class="num">${b.week}</span>`)}
      ${stat(SKY[b.weather], `${WEATHER[b.weather].name}. Next week: ${WEATHER[b.forecast].name.toLowerCase()}`, WEATHER[b.weather].name)}
      ${stat('coin', 'Cash', h`<span class="num ${inDanger(state) ? 'o-bad' : ''}" data-testid="cash">${money(b.cash)}</span>`)}
      ${stat('star', 'Rating. More stars bring more guests', h`<span class="num">${b.rating.toFixed(1)}</span>`)}
      ${stat('cup', 'Drink quality in every cafe. Courses raise it', h`<span class="num">${percent(b.houseStandard)}</span>`)}
      ${stat('house', 'Cafes', h`<span class="num">${b.branches.length}</span><small> / ${EMPIRE.goal}</small>`)}</dl></header>
     <div class="o-side"><nav class="o-tabs panel" aria-label="Office"><div role="group" aria-label="Operations">${OPERATIONS.map(tab)}</div><div>${REST.map(tab)}</div></nav>
      ${ui.closed ? '' : h`<div class="o-panel panel ${ui.tab}"><button type="button" class="o-close" data-testid="close-panel" aria-label="Close" ${on({ type: 'ui/close' })}>×</button><div class="o-body" data-key="${ui.tab}">${VIEWS[ui.tab](view)}</div></div>`}</div></div>`;
}
