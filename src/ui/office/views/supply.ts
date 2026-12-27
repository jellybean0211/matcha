import type { StockId } from '../../../contract';
import { CONTRACT_WEEKS, STOCK, STOCK_IDS, SUPPLIERS, SUPPLIER_IDS } from '../../../data';
import { contractPrice, hasSystem, homeBranch, policiesFor, stockOnHand, weeklyUse } from '../../../selectors';
import { h, type Html } from '../html';
import { type Cover, contractFor, coverOf, gradeSwapCost, money, percent, policyAction, shownBranch } from '../model';
import { branchPicker, button, section, supplierMark } from '../parts';
import type { ViewContext } from '../uiState';
import { policyFields, STOCK_FIELD } from './policyControls';

const qtyText = (v: number) => Math.round(v).toLocaleString('en-US');
export function supplyView(view: ViewContext): Html {
  const { state, ui } = view, b = state.business, branch = shownBranch(b, ui);
  const items = STOCK_IDS.filter((id) => weeklyUse(b, branch, id) > 0 || stockOnHand(branch, id, b.week) > 0 || b.orders.some((o) => o.branchId === branch.id && o.item === id));
  return h`
    ${gradeSection(view)}
    ${hasSystem(b, 'suppliers') ? section('Supplier', h`<div class="o-cards three">${SUPPLIER_IDS.map((id) => {
      const s = SUPPLIERS[id], active = b.policies.supplier === id, diff = Math.round((s.price - 1) * 100);
      return h`<div class="o-card ${active ? 'active' : ''}">${supplierMark(id)}<h4>${s.name}</h4><p>${s.blurb}</p><dl><dt>Price</dt><dd class="num">${diff ? `${diff > 0 ? '+' : '−'}${Math.abs(diff)}%` : 'Base'}</dd><dt>On time</dt><dd class="num">${percent(s.reliability)}</dd><dt>Quality</dt><dd class="num">${s.quality ? `${s.quality > 0 ? '+' : '−'}${Math.abs(s.quality * 100)} pts` : 'Base'}</dd></dl>
      ${active ? h`<span class="o-owned">Your supplier</span>` : button('Switch', policyAction(b, null, { supplier: id }), { small: true, id: `supplier-${id}` })}</div>`;
    })}</div>`) : ''}
    ${hasSystem(b, 'contracts') ? contracts(view, items) : ''}
    ${section('Stock budget', policyFields(b, null, [STOCK_FIELD]))}
    ${section(h`Stock at ${branchPicker(b, branch.id, 'Branch', 'supply-branch')}`, h`<table class="o-table"><thead><tr><th scope="col">Item</th><th scope="col">Lasts</th><th scope="col" class="end">On the way</th></tr></thead><tbody>${items.map((item) => {
      const cover = coverOf(b, branch, item), incoming = b.orders.filter((o) => o.branchId === branch.id && o.item === item);
      return h`<tr data-key="${item}"><th scope="row">${STOCK[item].name}<small>${qtyText(cover.onHand)} in stock</small></th><td>${coverText(cover, b.week, STOCK[item].shelfWeeks === 1)}</td>
        <td class="end">${incoming.length ? incoming.map((o) => h`<span class="num">${qtyText(o.qty)}</span><small class="${o.late ? 'o-warn' : ''}">${o.late ? 'late, ' : ''}week ${o.arrivesWeek}</small>`) : h`<span class="muted">–</span>`}</td></tr>`;
    })}</tbody></table>`, 'Your team orders this')}
    ${b.warehouse ? h`<p class="o-note">The central warehouse takes 10% off ingredients and shares stock between branches.</p>` : ''}`;
}
function coverText(c: Cover, week: number, perishable: boolean): Html {
  if (!c.use) return h`<span class="muted">Not used</span>`;
  if (c.shortNow) return h`<span class="o-bad">Short this week</span>`;
  if (c.runsOut === null) return h`<span>12+ weeks</span>`;
  const left = c.runsOut - week;
  return h`<span class="${left <= 1 && !perishable ? 'o-warn' : ''}">${left === 1 ? 'This week' : `${left} weeks`}</span>`;
}
function gradeSection({ state }: ViewContext): Html {
  const b = state.business, now = b.policies.matchaGrade, other = now === 'daily' ? 'premium' : 'daily', cost = gradeSwapCost(b, null, other);
  return section('Matcha grade', h`<div class="o-callout"><div><strong>You serve ${now} grade</strong><p>${other === 'premium' ? `Premium costs $0.50 more per order and lifts drink quality by 5 points. ${cost ? 'The supplier swaps the tins you have for the difference.' : ''}` : 'Daily grade saves $0.50 per order and costs 5 points of quality. Swapped tins are not refunded.'}</p></div>
    ${button(h`Switch to ${other}${cost ? h` <span class="num">${money(cost)}</span>` : ''}`, policyAction(b, null, { matchaGrade: other }), { small: true, id: `grade-${other}`, disabled: cost > b.cash })}</div>`);
}
function contracts({ state }: ViewContext, items: StockId[]): Html {
  const b = state.business, bulk = hasSystem(b, 'bulk-contracts'), active = b.contracts.filter((c) => c.endWeek >= b.week), home = homeBranch(b);
  const open = items.filter((id) => !contractFor(b, id));
  return section('Contracts', h`<table class="o-table"><tbody>
    ${active.map((c) => h`<tr><th scope="row">${STOCK[c.item].name}<small>${SUPPLIERS[c.supplier].name}${c.bulk ? ', bulk' : ''}</small></th><td class="num">${money(c.unitPrice, true)}</td><td class="end" colspan="2">Fixed until week ${c.endWeek}</td></tr>`)}
    ${open.map((item) => { const s = policiesFor(b, home.district).supplier, market = Math.round((b.market[item] - 1) * 100); return h`<tr><th scope="row">${STOCK[item].name}<small>${SUPPLIERS[s].name}</small></th><td class="num">${money(contractPrice(b, s, item, false), true)}</td><td class="${market > 5 ? 'o-warn' : 'muted'}">${market ? `${Math.abs(market)}% ${market > 0 ? 'above' : 'below'} usual` : 'Usual price'}</td>
      <td class="end">${button('Fix price', { type: 'office/signContract', supplier: s, item, bulk: false }, { small: true })}${bulk ? button('Bulk', { type: 'office/signContract', supplier: s, item, bulk: true }, { small: true }) : ''}</td></tr>`; })}
    </tbody></table>`, `A small premium holds the price for ${CONTRACT_WEEKS} weeks`);
}
