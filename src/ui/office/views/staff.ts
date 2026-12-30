import type { StaffRole } from '../../../contract';
import { COURSES, QUIT_MORALE, RAISE, ROLES, ROLE_NAMES, ROSTER, STAFF_LEVELS } from '../../../data';
import { averageSkill, baristaSkill, hasSystem, policiesFor } from '../../../selectors';
import { glyph } from '../art';
import { h, type Html, on } from '../html';
import { count, money, percent, shownBranch } from '../model';
import { about, bar, branchPicker, button, face, type Mood, section } from '../parts';
import type { ViewContext } from '../uiState';
import { policyFields, STAFF_FIELDS } from './policyControls';

export function staffView({ state, ui }: ViewContext): Html {
  const b = state.business, branch = shownBranch(b, ui);
  const wages = branch.staff.reduce((s, x) => s + x.wage, 0) * ROSTER[policiesFor(b, branch.district).roster].wageFactor;
  const person = (role: StaffRole) => {
    const s = branch.staff.find((x) => x.role === role);
    const here = branch.id === b.homeBranchId, open = here ? on({ type: 'ui/pick', pick: { kind: 'staff', role } }) : '';
    if (!s) return h`<div class="o-mate vacant" data-testid="mate-${role}" ${about(ROLE_NAMES[role], here ? 'Nobody works here. Pick somebody' : 'Empty. A new person starts next week')} ${open}><span class="o-face">${glyph('guest')}</span><strong>${ROLE_NAMES[role]}</strong>${here ? h`<span class="btn btn-primary o-small">+ Hire</span>` : h`<small>Starts next week</small>`}</div>`;
    const quits = s.morale < QUIT_MORALE, mood: Mood = s.absent || quits ? 'sad' : s.morale < 0.55 ? 'worried' : 'happy';
    const note = s.absent ? 'Off sick' : quits ? 'May quit' : s.settledWeek > b.week ? 'New' : '';
    return h`<div class="o-mate ${s.absent ? 'absent' : ''}" data-testid="mate-${role}" data-key="${s.id}" ${open} ${about(s.name, `${ROLE_NAMES[role]}, ${money(s.wage)} a week${s.settledWeek > b.week ? `. Settling in, ${count(s.settledWeek - b.week, 'week')} left` : ''}`)}>
      ${face(s.look, mood)}${note ? h`<span class="o-note-tag ${note === 'New' ? '' : 'warn'}">${note}</span>` : ''}<strong>${s.name}</strong><small>${(s.level ?? 1) > 1 ? `${STAFF_LEVELS[s.level! - 1]}, ${ROLE_NAMES[role].toLowerCase()}` : ROLE_NAMES[role]}</small>
      <div class="o-bars">${bar(s.skill, 'Skill', 0.4, 'skill')}${bar(s.speed, 'Speed', 0.4, 'speed')}${bar(s.morale, 'Mood', QUIT_MORALE, quits ? 'frown' : 'smile')}</div>${quits && !s.absent ? button(`Raise ${money(s.wage * (RAISE.wage - 1))}/wk`, { type: 'office/raise', branchId: branch.id, staffId: s.id }, { small: true, kind: 'primary', id: 'raise-staff' }) : here ? h`<span class="btn o-small btn-blue">Manage</span>` : ''}</div>`;
  };
  const helper = policiesFor(b, branch.district).roster === 'full' ? h`<div class="o-mate extra" ${about('Extra hands', 'Paid by the full roster. Clears tables and speeds everybody up')}><span class="o-face">${glyph('team')}</span><strong>Extra hands</strong><small>Full roster</small></div>` : '';
  const next = COURSES[b.courses], boss = branch.id === b.homeBranchId ? h`<div class="o-mate lead" data-testid="mate-barista" ${on({ type: 'ui/pick', pick: { kind: 'barista' } })} ${about('Head barista', next ? `Next lesson: ${next.name}` : 'Master of matcha')}>${face(b.avatar)}<strong>Head barista</strong><small>Makes every drink</small>
      <div class="o-bars">${bar(baristaSkill(b), 'Skill', 0.4, 'skill')}</div><span class="o-lessons" role="img" aria-label="${b.courses} of ${COURSES.length} courses">${COURSES.map((_, i) => h`<i class="${i < b.courses ? 'on' : ''}">★</i>`)}</span><span class="btn o-small ${next ? 'btn-primary' : 'btn-blue'}">${next ? 'Train' : 'Look'}</span></div>` : '';
  return h`
    ${section(h`Team at ${branchPicker(b, branch.id, 'Branch', 'staff-branch')}`, h`<div class="o-tiles keep ${helper && boss ? 'five' : helper || boss ? 'four' : ''}">${boss}${ROLES.map(person)}${helper}</div>`, h`<span class="num" data-tip="Wages per week. Average skill ${percent(averageSkill(branch))}">${money(wages)}/wk</span>`)}
    ${hasSystem(b, 'hiring') ? section(b.branches.length > 1 ? 'Every branch' : 'Budget', policyFields(b, STAFF_FIELDS)) : ''}`;
}
