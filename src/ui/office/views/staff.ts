import type { StaffRole } from '../../../contract';
import { BARISTA, COURSES, QUIT_MORALE, RAISE, ROLES, ROLE_NAMES, ROSTER } from '../../../data';
import { averageSkill, baristaSkill, canBuyCourse, districtMultiplier, hasSystem, policiesFor } from '../../../selectors';
import { courseArt, effectChip, glyph } from '../art';
import { h, type Html } from '../html';
import { count, money, percent, shownBranch } from '../model';
import { about, bar, branchPicker, button, face, type Mood, priceButton, section, tile } from '../parts';
import type { ViewContext } from '../uiState';
import { policyFields, STAFF_FIELDS } from './policyControls';

export function staffView({ state, ui }: ViewContext): Html {
  const b = state.business, branch = shownBranch(b, ui), next = COURSES[b.courses];
  const wages = branch.staff.reduce((s, x) => s + x.wage, 0) * ROSTER[policiesFor(b, branch.district).roster].wageFactor;
  const person = (role: StaffRole) => {
    const s = branch.staff.find((x) => x.role === role);
    if (!s) return h`<div class="o-mate vacant" ${about(ROLE_NAMES[role], 'Empty. A new person starts next week')}><span class="o-face">${glyph('guest')}</span><strong>${ROLE_NAMES[role]}</strong></div>`;
    const quits = s.morale < QUIT_MORALE, mood: Mood = s.absent || quits ? 'sad' : s.morale < 0.55 ? 'worried' : 'happy';
    const note = s.absent ? 'Off sick' : quits ? 'May quit' : s.settledWeek > b.week ? 'New' : '';
    return h`<div class="o-mate ${s.absent ? 'absent' : ''}" data-key="${s.id}" ${about(s.name, `${ROLE_NAMES[role]}, ${money(s.wage)} a week${s.settledWeek > b.week ? `. Settling in, ${count(s.settledWeek - b.week, 'week')} left` : ''}`)}>
      ${face(s.look, mood)}${note ? h`<span class="o-note-tag ${note === 'New' ? '' : 'warn'}">${note}</span>` : ''}<strong>${s.name}</strong><small>${s.lead ? `Team lead, ${ROLE_NAMES[role].toLowerCase()}` : ROLE_NAMES[role]}</small>
      <div class="o-bars">${bar(s.skill, 'Skill', 0.4, 'skill')}${bar(s.speed, 'Speed', 0.4, 'speed')}${bar(s.morale, 'Mood', QUIT_MORALE, quits ? 'frown' : 'smile')}</div>${quits && !s.absent ? button(`Raise ${money(RAISE.wage * districtMultiplier(branch.district))}/wk`, { type: 'office/raise', branchId: branch.id, staffId: s.id }, { small: true, kind: 'primary', id: 'raise-staff' }) : ''}</div>`;
  };
  return h`
    ${section('Head barista', h`<div class="o-master" ${about('Your head barista', 'Makes the drinks and trains every branch. More skill means better drinks everywhere')}>${face(b.avatar)}<div class="o-bars">${bar(baristaSkill(b) / (BARISTA.baseSkill + BARISTA.perCourse * COURSES.length), 'Skill', 0.5, 'skill')}</div></div>
      <div class="o-tiles">${COURSES.map((c, i) => tile({ id: `course-${i}`, name: c.name, detail: `${c.detail}. Drink quality +${Math.round(BARISTA.lift * 100)}%`, art: courseArt(i), chips: i < b.courses ? '' : effectChip('cup', `+${Math.round(BARISTA.lift * 100)}%`, 'good'), state: i < b.courses ? 'owned' : c === next ? undefined : 'later',
        end: i < b.courses ? '' : c === next ? priceButton(c.cost, b.cash, { type: 'office/buyCourse' }, { kind: 'primary', id: 'buy-course', disabled: !canBuyCourse(b).ok }) : h`<span class="muted num">${money(c.cost)}</span>` }))}</div>`)}
    ${section(h`Team at ${branchPicker(b, branch.id, 'Branch', 'staff-branch')}`, h`<div class="o-tiles keep">${ROLES.map(person)}</div>`, h`<span class="num" data-tip="Wages per week. Average skill ${percent(averageSkill(branch))}">${money(wages)}/wk</span>`)}
    ${hasSystem(b, 'hiring') ? section(b.branches.length > 1 ? 'Every branch' : 'Budget', policyFields(b, STAFF_FIELDS)) : ''}`;
}
