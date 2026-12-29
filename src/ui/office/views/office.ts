import type { WeatherKind } from '../../../contract';
import { EMPIRE, SEASONS, WEATHER } from '../../../data';
import { calendar, nextMilestone } from '../../../selectors';
import { glyph, type GlyphId } from '../art';
import { h, type Html, on, type Part } from '../html';
import { count, money } from '../model';
import { nextStep } from '../steps';
import type { Tab, ViewContext } from '../uiState';
import { bankView } from './bank';
import { booksView } from './books';
import { cityView } from './city';
import { characterView } from './character';
import { dock } from './dock';
import { shopView } from './shop';
import { reviewsView } from './reviews';
import { staffView } from './staff';
import { inDanger } from './runCard';
import { menuView, supplyView } from './supply';

const VIEWS: Record<Tab, (view: ViewContext) => Html> = { shop: shopView, menu: menuView, bank: bankView, supply: supplyView, staff: staffView, look: ({ state }) => characterView(state.business.avatar), reviews: reviewsView, books: booksView, city: cityView };
const TABS: [Tab, string, GlyphId][] = [['shop', 'Shop', 'bag'], ['menu', 'Menu', 'cup'], ['supply', 'Stock', 'box'], ['reviews', 'Reviews', 'star'], ['books', 'Books', 'chart'], ['city', 'Map', 'house']];

const SKY: Record<WeatherKind, GlyphId> = { clear: 'sun', cloudy: 'cloud', rain: 'rain', heatwave: 'heat', storm: 'storm' };

export function officeView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business, { season, weekOfSeason, year } = calendar(b.week);
  const step = nextStep(b), goal = nextMilestone(b.branches.length);
  const tab = ([id, name, icon]: [Tab, string, GlyphId]) =>
    h`<button type="button" data-testid="tab-${id}" ${ui.tab === id && !ui.closed ? h`aria-current="page"` : ''} ${on({ type: 'ui/tab', tab: id })}>${glyph(icon)}<span>${name}</span>${ui.fresh.includes(id) ? h`<i class="new">New</i>` : step?.tab === id && !step.wait && step.cost <= b.cash ? h`<i class="dot"></i>` : ''}</button>`;
  const stat = (icon: GlyphId, name: string, value: Part) => h`<div data-tip="${name}">${glyph(icon)}<dt>${name}</dt><dd>${value}</dd></div>`;
  return h`<div class="o-office" data-testid="office-ui">
    <header class="o-top"><div class="o-lvl" data-tip="${count(b.branches.length, 'cafe')}${goal ? `. Next prize at ${goal}` : ''}"><b class="num">${b.branches.length}</b><span class="o-track"><u style="width:${Math.min(100, (b.branches.length / (goal ?? b.branches.length)) * 100).toFixed(1)}%"></u><small class="num">${b.branches.length} / ${goal ?? EMPIRE.goal}</small></span></div><dl>
      ${stat('coin', 'Cash', h`<span class="num ${inDanger(state) ? 'o-bad' : ''}" data-testid="cash">${money(b.cash)}</span><button type="button" class="o-plus" data-testid="open-bank" aria-label="Raise money" ${on({ type: 'ui/tab', tab: 'bank' })}>+</button>`)}
      ${stat('star', 'Rating. More stars bring more guests', h`<span class="num">${b.rating.toFixed(1)}</span>`)}
      ${stat(SKY[b.weather], `${SEASONS[season].name}, week ${weekOfSeason} of 13${year > 1 ? `, year ${year}` : ''}. ${WEATHER[b.weather].name}, then ${WEATHER[b.forecast].name.toLowerCase()}`, h`<small>Week</small> <span class="num">${b.week}</span>`)}</dl></header>
    <nav class="o-nav" aria-label="Office">${TABS.map(tab)}</nav>
    <div class="o-side">${ui.closed ? '' : h`<div class="o-menu m-${ui.tab}" data-key="${ui.tab}"><button type="button" class="o-close" data-testid="close-panel" aria-label="Close" ${on({ type: 'ui/close' })}>×</button><div class="o-body" data-key="${ui.tab}">${VIEWS[ui.tab](view)}</div></div>`}</div>
    ${dock(view)}</div>`;
}
