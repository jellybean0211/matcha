import type { StockId } from '../../../contract';
import { CONTRACT_WEEKS, DRINK_IDS, ORDERS_PER_CUSTOMER, RECIPES, STOCK, STOCK_IDS, SUPPLIERS, SUPPLIER_IDS } from '../../../data';
import { canBuyRecipe, contractPrice, drinkStockIds, hasSystem, homeBranch, menuFor, policiesFor, priceMultiplier, stockOnHand, unitPrice, weeklyUse } from '../../../selectors';
import { effectChip, glyph, stockArt, supplierArt } from '../art';
import { h, type Html } from '../html';
import { type Cover, contractFor, coverOf, gradeSwapCost, money, percent, policyAction, shownBranch } from '../model';
import { branchPicker, button, drinkArt, priceButton, section, tile } from '../parts';
import type { ViewContext } from '../uiState';
import { policyFields, STOCK_FIELD } from './policyControls';

const qtyText = (v: number) => Math.round(v).toLocaleString('en-US');
/** The chalkboard: what guests can order, and the matcha in it. */
export const menuView = (view: ViewContext): Html => h`<h2>Today</h2>${menuSection(view)}${gradeSection(view)}`;
/** The storeroom: shelves, suppliers and fixed prices. */
export function supplyView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business, branch = shownBranch(b, ui);
  const items = STOCK_IDS.filter((id) => weeklyUse(b, branch, id) > 0 || stockOnHand(branch, id, b.week) > 0 || b.orders.some((o) => o.branchId === branch.id && o.item === id));
  const bill = b.branches.reduce((n, x) => n + STOCK_IDS.reduce((m, id) => m + weeklyUse(b, x, id) * unitPrice(b, x, id, b.policies.supplier), 0), 0);
  return h`
    ${section(h`Stock at ${branchPicker(b, branch.id, 'Branch', 'supply-branch')}`, h`<div class="o-tiles four">${items.map((item) => {
      const empty = !!state.shift && branch.id === state.shift.setup.branchId && (state.shift.stock[item] ?? 1) <= 0, known = coverOf(b, branch, item), cover = empty ? { ...known, shortNow: Math.max(1, known.shortNow) } : known, incoming = b.orders.filter((o) => o.branchId === branch.id && o.item === item), late = incoming.some((o) => o.late);
      const coming = incoming.map((o) => `${qtyText(o.qty)} ${o.late ? 'late, ' : ''}in week ${o.arrivesWeek}`).join('; ');
      return tile({ id: `stock-${item}`, name: STOCK[item].name.replace(/^Matcha, (.*) grade$/, 'Matcha $1').replace('Cups and packaging', 'Cups'), art: stockArt(item), state: cover.shortNow ? 'out' : undefined,
        detail: `${qtyText(cover.onHand)} in stock. ${coming ? `On the way: ${coming}` : 'Nothing on the way'}`,
        chips: incoming.length ? effectChip('truck', late ? 'Late' : `wk ${incoming[0].arrivesWeek}`, late ? 'bad' : 'plain') : '', end: empty ? h`<span class="o-cover bad" data-tip="Used up today. A deeper stock budget helps">Empty</span>` : coverText(cover, b.week) });
    })}</div>`)}
    ${hasSystem(b, 'suppliers') ? section('Supplier', h`<div class="o-tiles">${SUPPLIER_IDS.map((id) => {
      const s = SUPPLIERS[id], active = b.policies.supplier === id, week = bill * (s.price / SUPPLIERS[b.policies.supplier].price - 1), leaf = Math.round(s.quality * 100);
      const signedText = (v: number, unit = '') => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)}${unit}` : '±0');
      return tile({ id: `supplier-${id}`, name: s.name, art: supplierArt(id), state: active ? 'active' : undefined, detail: `${s.blurb} Price ${signedText(Math.round((s.price - 1) * 100), '%')}, on time ${percent(s.reliability)}, quality ${signedText(leaf)}`,
        chips: h`${effectChip('coin', Math.abs(week) < 1 ? 'Now' : `${week > 0 ? '−' : '+'}${money(Math.abs(week))}/wk`, week < -1 ? 'good' : week > 1 ? 'bad' : 'plain')}${effectChip('truck', `${percent(s.reliability)} on time`, s.reliability < 0.9 ? 'bad' : 'plain')}${effectChip('leaf', leaf ? `Quality ${signedText(leaf)}` : 'Fair leaf', leaf > 0 ? 'good' : leaf < 0 ? 'bad' : 'plain')}`,
        end: active ? h`<span class="o-owned">Yours</span>` : button('Switch', policyAction({ supplier: id }), { small: true, id: `supplier-${id}` }) });
    })}</div>`) : ''}
    ${hasSystem(b, 'contracts') ? contracts(view, items) : ''}
    ${section('Stock budget', policyFields(b, [STOCK_FIELD]))}
    ${b.warehouse ? h`<p class="o-note">Warehouse: −10% on ingredients, stock is shared.</p>` : ''}`;
}
function menuSection({ state }: ViewContext): Html {
  const b = state.business, home = homeBranch(b), { menu } = menuFor(b, home), policies = policiesFor(b, home.district);
  return section('Drinks', h`<div class="o-tiles">${DRINK_IDS.map((id) => {
    const r = RECIPES[id], owned = b.recipes.includes(id), available = menu.includes(id), check = canBuyRecipe(b, id), price = money(r.price * priceMultiplier(home.district));
    // Milk and berries come fresh on the morning the doors open.
    const missing = drinkStockIds(id, policies).filter((s) => stockOnHand(home, s, b.week) < ORDERS_PER_CUSTOMER && (state.phase === 'shift' || STOCK[s].leadWeeks > 0)), names = missing.map((s) => STOCK[s].name.toLowerCase()).join(', ');
    const later = owned && !!state.shift && !state.shift.setup.menu.includes(id) && !state.shift.setup.soldOut.includes(id);
    const out = !later && owned && !available && missing.length > 0;
    return tile({
      id, name: r.name, art: drinkArt(id), state: out ? 'out' : owned && !later ? 'owned' : undefined,
      detail: `Sells for ${price}${out ? `. Sold out: ${names}` : !owned && names ? `. Your team orders ${names}` : ''}${!owned && !check.ok && r.unlockCost <= b.cash ? `. ${check.reason}` : ''}`,
      chips: out ? h`<span class="o-chip bad">${missing.map((s) => stockArt(s))}<b>Sold out</b></span>` : effectChip('coin', price),
      end: r.unlockWeek > b.week ? h`<span class="o-soon" data-tip="Joins the menu by itself, for free">${glyph('clock')}Week ${r.unlockWeek}</span>` : later ? h`<span class="o-soon" data-tip="The team learns it tonight">${glyph('clock')}Next week</span><i data-testid="menu-${id}" data-available="true"></i>` : owned ? h`<i data-testid="menu-${id}" data-available="${out ? 'false' : 'true'}"></i>` : priceButton(r.unlockCost, b.cash, { type: 'office/buyRecipe', drink: id }, { id: `buy-recipe-${id}`, disabled: !check.ok }),
    });
  })}</div>`);
}
/** A tag on the shelf: how many weeks it lasts. */
function coverText(c: Cover, week: number): Html {
  const left = c.shortNow ? 0 : c.runsOut === null ? 12 : c.runsOut - week;
  const text = !c.use ? 'Not used' : c.shortNow ? 'Short this week' : c.runsOut === null ? 'Lasts 12 weeks or more' : left === 1 ? 'Lasts this week' : `Lasts ${left} weeks`;
  return h`<span class="o-cover ${c.shortNow ? 'bad' : !c.use ? 'off' : left <= 1 ? 'soon' : ''}" role="img" aria-label="${text}" data-tip="${text}">${!c.use ? '–' : c.shortNow ? 'Low' : `${Math.max(1, left)}${c.runsOut === null ? '+' : ''} wk`}</span>`;
}
function gradeSection({ state }: ViewContext): Html {
  const b = state.business, now = b.policies.matchaGrade;
  return section('Matcha', h`<div class="o-tiles two">${(['daily', 'premium'] as const).map((grade) => {
    const cost = grade === now ? 0 : gradeSwapCost(b, grade), premium = grade === 'premium';
    return tile({ id: `grade-${grade}`, name: premium ? 'Premium' : 'Daily', art: stockArt(premium ? 'matcha-premium' : 'matcha-daily'), state: grade === now ? 'active' : undefined,
      detail: premium ? `Costs ${money(STOCK['matcha-premium'].cost - STOCK['matcha-daily'].cost, true)} more per order and lifts drink quality by 5 points. The supplier swaps the tins you have for the difference` : `Saves ${money(STOCK['matcha-premium'].cost - STOCK['matcha-daily'].cost, true)} per order and costs 5 points of quality. Swapped tins are not refunded`,
      chips: h`${effectChip('coin', money(STOCK[premium ? 'matcha-premium' : 'matcha-daily'].cost, true), premium ? 'bad' : 'good')}${premium ? effectChip('star', '+5', 'good') : ''}`,
      end: grade === now ? h`<span class="o-owned">Yours</span>` : button(h`Switch${cost ? h` <span class="num">${money(cost)}</span>` : ''}`, policyAction({ matchaGrade: grade }), { small: true, id: `grade-${grade}`, disabled: cost > b.cash }) });
  })}</div>`);
}
function contracts({ state, ui }: ViewContext, items: StockId[]): Html {
  const b = state.business, bulk = hasSystem(b, 'bulk-contracts'), active = b.contracts.filter((c) => c.endWeek >= b.week), home = homeBranch(b);
  const open = items.filter((id) => !contractFor(b, id));
  const shown = !!ui.open.contracts;
  return section('Fixed prices', !shown && !active.length ? '' : h`<table class="o-table o-prices"><tbody>
    ${active.map((c) => h`<tr><th scope="row" class="o-with-art"><span class="o-art">${stockArt(c.item)}</span><span>${STOCK[c.item].name}<small>${SUPPLIERS[c.supplier].name}${c.bulk ? ', bulk' : ''}</small></span></th><td class="num">${money(c.unitPrice, true)}</td><td class="end" colspan="2">${effectChip('lock', `wk ${c.endWeek}`, 'good')}</td></tr>`)}
    ${(shown ? open : []).map((item) => { const s = policiesFor(b, home.district).supplier, market = Math.round((b.market[item] - 1) * 100); return h`<tr><th scope="row" class="o-with-art"><span class="o-art">${stockArt(item)}</span><span>${STOCK[item].name}</span></th><td class="num">${money(contractPrice(b, s, item, false), true)}</td><td>${market ? h`<span data-tip="Market price against the usual one">${effectChip('chart', `${market > 0 ? '+' : '−'}${Math.abs(market)}%`, market > 5 ? 'bad' : market < 0 ? 'good' : 'plain')}</span>` : ''}</td>
      <td class="end">${button(h`Fix <small>${CONTRACT_WEEKS} weeks</small>`, { type: 'office/signContract', supplier: s, item, bulk: false }, { small: true })}${bulk ? button(h`Bulk <small>8% less</small>`, { type: 'office/signContract', supplier: s, item, bulk: true }, { small: true }) : ''}</td></tr>`; })}
    </tbody></table>`, button(shown ? 'Hide' : 'Show', { type: 'ui/toggle', key: 'contracts', open: !shown }, { small: true, id: 'show-contracts' }));
}
