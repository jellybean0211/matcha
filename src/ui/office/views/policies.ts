import { DISTRICTS, MONEY } from '../../../data';
import { branchesIn, hasSystem } from '../../../selectors';
import { h, type Html } from '../html';
import { count, money } from '../model';
import { button, section, segmented } from '../parts';
import type { ViewContext } from '../uiState';
import { CARE_FIELDS, policyFields, STAFF_FIELDS, SUPPLY_FIELDS } from './policyControls';

export function policiesView({ state, ui }: ViewContext): Html {
  const b = state.business;
  const owned = b.districts.filter((d) => branchesIn(b, d.id).length);
  const scope = ui.scope !== null && owned.some((d) => d.id === ui.scope) ? ui.scope : null;
  const special = scope !== null && b.districts[scope - 1].policyOverride;
  const supply = SUPPLY_FIELDS.filter((f) => f.key !== 'supplier' || hasSystem(b, 'suppliers'));
  const staff = hasSystem(b, 'hiring') ? STAFF_FIELDS : [];
  return h`
    ${owned.length > 1 ? h`<div class="o-scope">${segmented('Rules for', [{ label: 'Whole company', active: scope === null, command: { type: 'ui/scope', district: null } },
      ...owned.map((d) => ({ label: DISTRICTS[d.id - 1].name, active: scope === d.id, command: { type: 'ui/scope' as const, district: d.id } }))])}
      <p class="muted">${scope === null ? 'These rules apply everywhere, unless a district has its own.' : `Changes here apply only to ${DISTRICTS[scope - 1].name}.`}</p>
      ${special ? button('Use company rules again', { type: 'office/setPolicy', district: scope, patch: null }, { small: true }) : ''}</div>` : ''}
    ${staff.length ? section('Staff', policyFields(b, scope, staff)) : ''}
    ${section('Stock', policyFields(b, scope, supply))}
    ${section('Service', policyFields(b, scope, CARE_FIELDS))}
    ${hasSystem(b, 'district-managers') ? section('District managers', h`<table class="o-table"><tbody>${owned.map((d) => {
      const n = branchesIn(b, d.id).length, fee = MONEY.managerPerBranch * n;
      return h`<tr><th scope="row">${DISTRICTS[d.id - 1].name}<small>${count(n, 'branch', 'branches')}${d.policyOverride ? ', own rules' : ''}</small></th><td>${d.manager ?? h`<span class="muted">No manager</span>`}</td><td class="num">${money(fee)}/wk</td>
      <td class="end">${d.manager ? button('Let go', { type: 'office/fireManager', district: d.id }, { small: true, kind: 'ghost' }) : button('Hire', { type: 'office/hireManager', district: d.id }, { small: true, id: `hire-manager-${d.id}` })}</td></tr>`;
    })}</tbody></table>`, 'They handle minor problems for you') : ''}`;
}
