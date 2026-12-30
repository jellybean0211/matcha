import type { WeatherKind } from '../../../contract';
import { EMPIRE, QUIT_MORALE, SEASONS, WEATHER } from '../../../data';
import { calendar, hasSystem, homeBranch, nextMilestone } from '../../../selectors';
import { glyph, type GlyphId } from '../art';
import { h, type Html, on, type Part } from '../html';
import { count, drinkQuality, money, percent } from '../model';
import { nextStep, reserve } from '../steps';
import type { Tab, ViewContext } from '../uiState';
import { bankView } from './bank';
import { booksView } from './books';
import { cityView } from './city';
import { characterView } from './character';
import { dock } from './dock';
import { shopView } from './shop';
import { reviewsView } from './reviews';
import { staffView } from './staff';
import { menuView, supplyView } from './supply';

const VIEWS: Record<Tab, (view: ViewContext) => Html> = { shop: shopView, menu: menuView, bank: bankView, supply: supplyView, staff: staffView, look: ({ state }) => characterView(state.business.avatar), reviews: reviewsView, books: booksView, city: cityView };
const TABS: [Tab, string, GlyphId][] = [['shop', 'Shop', 'bag'], ['menu', 'Menu', 'cup'], ['staff', 'Team', 'team'], ['supply', 'Stock', 'box'], ['reviews', 'Reviews', 'star'], ['books', 'Books', 'chart'], ['city', 'Map', 'house']];

const SKY: Record<WeatherKind, GlyphId> = { clear: 'sun', cloudy: 'cloud', rain: 'rain', heatwave: 'heat', storm: 'storm' };

export function officeView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business, { season, weekOfSeason, year } = calendar(b.week);
  const step = nextStep(b), goal = nextMilestone(b.branches.length), leaving = hasSystem(b, 'hiring') && b.branches.some((x) => x.staff.some((s) => s.morale < QUIT_MORALE));
  const tab = ([id, name, icon]: [Tab, string, GlyphId]) =>
    h`<button type="button" data-testid="tab-${id}" ${ui.tab === id && !ui.closed ? h`aria-current="page"` : ''} ${on(ui.tab === id && !ui.closed ? { type: 'ui/close' } : { type: 'ui/tab', tab: id })}>${glyph(icon)}<span>${name}</span>${ui.fresh.includes(id) ? h`<i class="new">New</i>` : (id === 'staff' ? leaving || homeBranch(b).staff.some((s) => s.absent) : step?.tab === id && !step.wait && step.cost + reserve(b, step) <= b.cash) ? h`<i class="dot"></i>` : ''}</button>`;
  const stat = (icon: GlyphId, name: string, value: Part) => h`<div data-tip="${name}">${glyph(icon)}<dt>${name}</dt><dd>${value}</dd></div>`;
  return h`<div class="o-office" data-testid="office-ui">
    <header class="o-top"><button type="button" class="o-lvl" data-testid="level" ${on({ type: 'ui/tab', tab: 'city' })} data-tip="${count(b.branches.length, 'cafe')}${goal ? `. Next prize at ${goal}` : ''}"><b class="num">${b.branches.length}</b>${glyph('house')}<span class="o-track"><u style="width:${Math.min(100, (b.branches.length / (goal ?? b.branches.length)) * 100).toFixed(1)}%"></u><small class="num">${b.branches.length} / ${goal ?? EMPIRE.goal}</small></span></button><dl>
      ${stat('coin', 'Cash', h`<span class="num ${b.cash < 0 ? 'o-bad' : ''}" data-testid="cash">${money(b.cash)}</span><button type="button" class="o-plus" data-testid="open-bank" aria-label="Raise money" ${on({ type: 'ui/tab', tab: 'bank' })}>+</button>`)}
      ${stat('star', 'Rating. Good drinks, short waits and a clean room raise it. More stars bring more guests', h`<span class="num" data-testid="rating">${b.rating.toFixed(2)}</span>`)}
      ${stat('cup', 'Drink quality. Courses and tools raise it', h`<span class="num" data-testid="quality">${percent(drinkQuality(b))}</span>`)}
      ${stat(SKY[b.weather], `${SEASONS[season].name}, week ${weekOfSeason} of 13${year > 1 ? `, year ${year}` : ''}. ${WEATHER[b.weather].name}, then ${WEATHER[b.forecast].name.toLowerCase()}`, h`<small>Week</small> <span class="num">${b.week}</span>`)}</dl></header>
    <nav class="o-nav" aria-label="Office">${TABS.map(tab)}</nav>
    <div class="o-side">${ui.closed || ui.trip > 0 ? '' : h`<div class="o-menu m-${ui.tab}" data-key="${ui.tab}"><button type="button" class="o-close" data-testid="close-panel" aria-label="Close" ${on({ type: 'ui/close' })}>×</button><div class="o-body" data-key="${ui.tab}">${VIEWS[ui.tab](view)}</div></div>`}</div>
    ${ui.trip > 0 ? '' : dock(view)}</div>`;
}
