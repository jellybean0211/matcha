import { DRINK_IDS, RECIPES, STOCK, UPGRADES, UPGRADE_IDS } from '../../../data';
import { canBuyRecipe, canBuyUpgrade, districtMultiplier, drinkStockIds, homeBranch, menuFor, policiesFor, stockOnHand } from '../../../selectors';
import { ORDERS_PER_CUSTOMER } from '../../../data';
import { h, type Html } from '../html';
import { money } from '../model';
import { button, drinkArt, section } from '../parts';
import type { ViewContext } from '../uiState';

export function shopView({ state }: ViewContext): Html {
  const b = state.business, home = homeBranch(b), { menu } = menuFor(b, home), policies = policiesFor(b, home.district);
  const short = (cost: number) => (cost > b.cash ? `${money(cost - b.cash)} more needed` : '');
  return h`
    ${section('Tools for the bar', h`<div class="o-cards two">${UPGRADE_IDS.map((id) => {
      const u = UPGRADES[id], owned = b.upgrades.includes(id);
      return h`<div class="o-card o-buy ${owned ? 'owned' : ''}"><div><h4>${u.name}</h4><p>${u.effect}</p></div>${owned ? h`<span class="o-owned">Owned</span>` : h`<div class="end">${button(money(u.cost), { type: 'office/buyUpgrade', upgrade: id }, { small: true, id: `buy-upgrade-${id}`, disabled: !canBuyUpgrade(b, id).ok })}<small>${short(u.cost)}</small></div>`}</div>`;
    })}</div>`, 'Your barista uses them from the next week')}
    ${section('Menu', h`<div class="o-cards two">${DRINK_IDS.map((id) => {
      const r = RECIPES[id], owned = b.recipes.includes(id), available = menu.includes(id), check = canBuyRecipe(b, id);
      const missing = drinkStockIds(id, policies).filter((s) => stockOnHand(home, s, b.week) < ORDERS_PER_CUSTOMER).map((s) => STOCK[s].name.toLowerCase());
      const attrs = owned ? h`data-testid="menu-${id}" data-available="${available ? 'true' : 'false'}"` : '';
      const free = r.unlockCost === 0;
      return h`<div class="o-card o-buy ${owned ? 'owned' : ''}" ${attrs}>${drinkArt(id)}<div><h4>${r.name}</h4><p><span class="num">${money(r.price * districtMultiplier(home.district))}</span>${owned ? (available ? ', on the menu' : h`, <span class="o-bad">sold out: ${missing.join(', ')}</span>`) : `${missing.length ? `. Your team orders ${missing.join(', ')}` : ''}`}</p></div>
        ${owned ? '' : h`<div class="end">${button(free ? 'Learn' : money(r.unlockCost), { type: 'office/buyRecipe', drink: id }, { small: true, id: `buy-recipe-${id}`, disabled: !check.ok })}<small>${check.ok ? '' : free ? check.reason : short(r.unlockCost)}</small></div>`}</div>`;
    })}</div>`, `At ${home.name}`)}`;
}
