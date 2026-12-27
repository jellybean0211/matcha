import type { BusinessState } from '../../../contract';
import { EMPIRE, SEASONS, WEATHER } from '../../../data';
import { calendar, hasSystem } from '../../../selectors';
import { h, type Html, on, type Part } from '../html';
import { money, percent } from '../model';
import { wordmark } from '../parts';
import type { Tab, ViewContext } from '../uiState';
import { booksView } from './books';
import { cityView } from './city';
import { decorateView } from './decorate';
import { inboxView } from './inbox';
import { policiesView } from './policies';
import { reviewsView } from './reviews';
import { shopView } from './shop';
import { staffView } from './staff';
import { supplyView } from './supply';

const VIEWS: Record<Tab, (view: ViewContext) => Html> = { inbox: inboxView, staff: staffView, supply: supplyView, reviews: reviewsView, books: booksView, shop: shopView, decorate: decorateView, city: cityView, policies: policiesView };
const NAMES: [Tab, string][] = [['inbox', 'Desk'], ['staff', 'Staff'], ['supply', 'Supply'], ['reviews', 'Reviews'], ['shop', 'Shop'], ['decorate', 'Decorate'], ['books', 'Books'], ['policies', 'Policies'], ['city', 'City']];
export const visibleTabs = (b: BusinessState): Tab[] =>
  NAMES.map(([id]) => id).filter((id) => (id === 'policies' ? hasSystem(b, 'policies') : true));

export function officeView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business, { season, weekOfSeason, year } = calendar(b.week), tabs = visibleTabs(b);
  const badges: Partial<Record<Tab, number>> = { inbox: b.inbox.length };
  const stat = (name: string, value: Part, extra: Part = '') => h`<div><dt>${name}</dt><dd>${value}</dd>${extra}</div>`;
  return h`<div class="o-office" data-testid="office-ui">
    <header class="o-top panel">${wordmark('KURO', 'o-logo', '#9ccb5f')}<dl>
      ${stat('Week', h`<span class="num">${b.week}</span>`, h`<small>${SEASONS[season].name} ${weekOfSeason} of 13${year > 1 ? `, year ${year}` : ''}</small>`)}
      ${stat('Weather', WEATHER[b.weather].name, h`<small title="Forecasts can be wrong">Next week: ${WEATHER[b.forecast].name.toLowerCase()}</small>`)}
      ${stat('Cash', h`<span class="num ${b.cash < 0 ? 'o-bad' : ''}" data-testid="cash">${money(b.cash)}</span>`)}
      ${stat('Rating', h`<span class="num">${b.rating.toFixed(1)}★</span>`)}
      ${stat('House standard', h`<span class="num">${percent(b.houseStandard)}</span>`)}
      ${stat('Cafes', h`<span class="num">${b.branches.length}</span> of ${EMPIRE.goal}`)}</dl></header>
     <div class="o-side"><nav class="o-tabs panel" aria-label="Office">${NAMES.filter(([id]) => tabs.includes(id)).map(([id, name]) =>
      h`<button type="button" data-testid="tab-${id}" ${ui.tab === id && !ui.closed ? h`aria-current="page"` : ''} ${on({ type: 'ui/tab', tab: id })}>${name}${badges[id] ? h`<i class="num">${badges[id]}</i>` : ''}</button>`)}</nav>
      ${ui.closed ? '' : h`<div class="o-panel panel ${ui.tab}"><button type="button" class="o-close" data-testid="close-panel" aria-label="Close" ${on({ type: 'ui/close' })}>×</button><div class="o-body" data-key="${ui.tab}">${VIEWS[ui.tab](view)}</div></div>`}</div></div>`;
}
