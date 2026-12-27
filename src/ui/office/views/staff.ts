import type { StaffRole } from '../../../contract';
import { BARISTA, COURSES, MONEY, QUIT_MORALE, ROLES, ROLE_NAMES, ROSTER } from '../../../data';
import { averageSkill, baristaSkill, canBuyCourse, hasSystem, policiesFor } from '../../../selectors';
import { h, type Html } from '../html';
import { count, money, percent, shownBranch } from '../model';
import { bar, branchPicker, button, face, section } from '../parts';
import type { ViewContext } from '../uiState';
import { policyFields, STAFF_FIELDS } from './policyControls';

export function staffView({ state, ui }: ViewContext): Html {
  const b = state.business, branch = shownBranch(b, ui), next = COURSES[b.courses];
  const wages = branch.staff.reduce((s, x) => s + x.wage, 0) * ROSTER[policiesFor(b, branch.district).roster].wageFactor;
  const person = (role: StaffRole) => {
    const s = branch.staff.find((x) => x.role === role);
    if (!s) return h`<div class="o-person vacant"><span class="o-face"></span><div class="o-who"><strong>${ROLE_NAMES[role]}</strong><p>Empty. A new person starts next week.</p></div></div>`;
    const notes = [s.absent ? 'Off sick this week' : '', s.settledWeek > b.week ? `Settling in, ${count(s.settledWeek - b.week, 'week')} left` : '', s.morale < QUIT_MORALE ? 'May quit' : ''].filter(Boolean);
    return h`<div class="o-person" data-key="${s.id}">${face(s.look)}<div class="o-who"><strong>${s.name}</strong><p>${ROLE_NAMES[role]}, <span class="num">${money(s.wage)}</span>/wk</p>${notes.length ? h`<p class="${s.morale < QUIT_MORALE || s.absent ? 'o-warn' : 'muted'}">${notes.join('. ')}</p>` : ''}</div>
      <div class="o-bars">${bar(s.skill, 'Skill', 0.4)}${bar(s.speed, 'Speed', 0.4)}${bar(s.morale, 'Morale', QUIT_MORALE)}</div></div>`;
  };
  return h`
    ${section('Head barista', h`<div class="o-person">${face(b.avatar)}<div class="o-who"><strong>Makes the drinks and trains every branch</strong><p>Better skill means better drinks, ratings and demand everywhere.</p></div><div class="o-bars">${bar(baristaSkill(b) / (BARISTA.baseSkill + BARISTA.perCourse * COURSES.length), 'Skill', 0.5)}</div></div>
      <div class="o-cards">${COURSES.map((c, i) => h`<div class="o-card o-buy ${i < b.courses ? 'owned' : ''}"><div><h4>${c.name}</h4><p>${c.detail}</p></div>${i < b.courses ? h`<span class="o-owned">Done</span>` : c === next ? h`<div class="end">${button(money(c.cost), { type: 'office/buyCourse' }, { small: true, kind: 'primary', id: 'buy-course', disabled: !canBuyCourse(b).ok })}<small>${c.cost > b.cash ? `${money(c.cost - b.cash)} more needed` : ''}</small></div>` : h`<span class="muted num">${money(c.cost)}</span>`}</div>`)}</div>`, `${b.courses} of ${COURSES.length} courses`)}
    ${hasSystem(b, 'hiring') ? section(b.branches.length > 1 ? 'Staff budget for every branch' : 'Staff budget', policyFields(b, null, STAFF_FIELDS)) : ''}
    ${section(h`Team at ${branchPicker(b, branch.id, 'Branch', 'staff-branch')}`, h`<div class="o-stack">${ROLES.map(person)}</div>`, h`<span class="num">${money(wages)}</span>/wk, average skill <span class="num">${percent(averageSkill(branch))}</span>`)}
    <p class="muted">Empty roles are filled for you. Each new person costs about ${money(MONEY.wagePerPerson / 4)} to bring in.</p>`;
}
