/** The bar at the bottom: what you clicked in the room, and what you can do with it. */
import type { Applicant, Branch, BusinessState, GridCell, Staff } from '../../../contract';
import { BARISTA, COURSES, PROMOTION, QUIT_MORALE, RAISE, ROLE_NAMES, STAFF_LEVELS } from '../../../data';
import { ambienceAt, FURNITURE, FURNITURE_KINDS, FURNITURE_LEVELS, layoutProblem, levelOfItem, paidFor, upgradeCost } from '../../../floor';
import { hasSystem, homeBranch } from '../../../selectors';
import { canPromote, canRaise, hireFee, levelOf, promotionFee } from '../../../sim/business/labor';
import { courseArt, furnitureArt, glyph, type GlyphId } from '../art';
import { itemOf, previewOf, spotAt, turnInPlace, without } from '../decor';
import { h, type Html, off, on, type Part } from '../html';
import { money } from '../model';
import { bar, face } from '../parts';
import type { Command, Pick, ViewContext } from '../uiState';
import { sellButton } from './catalogue';

interface Act { id: string; icon: GlyphId; name: string; price?: Part; more?: Part; tip?: string; problem?: string | null; command: Command; tone?: 'bad' | 'gold' | 'blue' }
const act = (a: Act): Html => h`<span data-tip="${a.problem ?? a.tip ?? a.name}"><button type="button" class="o-act ${a.tone ?? ''}" data-testid="${a.id}" ${off(!!a.problem)} ${on(a.command)}>${glyph(a.icon)}<b>${a.name}</b><small class="num">${a.price ?? ''}</small>${a.more ? h`<small class="num">${a.more}</small>` : ''}</button></span>`;
const frame = (key: string, title: Part, body: Part, note: Part = ''): Html => h`<section class="o-dock panel d-${key.split('-')[0]}" data-testid="dock" data-key="${key}">
  <header><h3>${title}</h3>${note ? h`<small>${note}</small>` : ''}<button type="button" class="o-close" data-testid="dock-close" aria-label="Close" ${on({ type: 'ui/putDown' })}>×</button></header>${body}</section>`;
const problemOf = (r: { ok: boolean; reason?: string }) => (r.ok ? null : r.reason ?? null);

export function dock(view: ViewContext): Html | '' {
  const { state, ui } = view, b = state.business;
  if (ui.tool) return hand(view);
  const pick: Pick | null = ui.pick;
  if (!pick) return '';
  if (pick.kind === 'cell') return build(b, pick);
  if (pick.kind === 'barista') return barista(b);
  const branch = homeBranch(b), s = branch.staff.find((x) => x.role === pick.role), open = state.phase === 'shift';
  return s ? member(b, branch, s, ui.confirm, open) : vacancy(b, branch, pick.role, open);
}
function build(b: BusinessState, cell: GridCell): Html {
  const fits = FURNITURE_KINDS.filter((kind) => spotAt(b, kind, cell));
  if (!fits.length) return frame('build', 'Nothing fits here', h`<p>${layoutProblem({ ...b.layout, items: [...b.layout.items, { id: 'new', kind: 'bamboo-pot', col: cell.col, row: cell.row, rot: 0 }] })}</p>`);
  return frame('build', 'Build here', h`<div class="o-strip">${fits.map((kind) => {
    const f = FURNITURE[kind], short = f.cost - b.cash;
    return h`<span data-key="${kind}" data-peek="${kind}" data-tip="${short > 0 ? `${money(short)} more needed` : `+${f.ambience} ambience`}"><button type="button" class="o-build" data-testid="build-${kind}" ${off(short > 0)} ${on({ type: 'ui/build', kind })}>
      <span class="o-art">${furnitureArt(kind)}${f.seats.length ? h`<span class="o-chips"><span class="o-chip good">${glyph('chair')}<b class="num">+${f.seats.length}</b></span></span>` : ''}</span><b>${f.name}</b><span class="num">${money(f.cost)}</span></button></span>`;
  })}</div>`);
}
function hand({ state, ui }: ViewContext): Html {
  const b = state.business, tool = ui.tool!, item = itemOf(b, tool.itemId), f = FURNITURE[tool.kind], text = ui.refusal ?? previewOf(b, tool).problem, level = item ? levelOfItem(item) : 1;
  const cost = upgradeCost(tool.kind, level), more = ambienceAt(tool.kind, level + 1) - ambienceAt(tool.kind, level), top = level >= FURNITURE_LEVELS;
  return frame('hand', h`${f.name} <span class="o-level">${'★'.repeat(level)}<i>${'★'.repeat(FURNITURE_LEVELS - level)}</i></span>`, h`<div class="o-who"><span class="o-art">${furnitureArt(tool.kind)}</span>
      <div class="o-acts">${item ? act({ id: 'furniture-upgrade', icon: 'star', name: 'Upgrade', tone: 'gold', price: top ? 'Finest' : money(cost), more: top ? '' : `Ambience +${more}`, tip: 'Finer fabric and a rug. Guests wait longer and rate you higher', problem: top ? 'It cannot get any finer' : cost > b.cash ? `${money(cost - b.cash)} more needed` : null, command: { type: 'office/upgradeItem', itemId: item.id } }) : ''}
      ${act({ id: 'decorate-turn', icon: 'turn', name: 'Turn', price: 'R', tone: 'blue', problem: item && turnInPlace(b, item) === null ? 'No room to turn.' : null, command: { type: 'ui/turn' } })}
      ${item ? sellButton(ui.confirm, 'decorate-sell', paidFor(item), { type: 'ui/sell' }, layoutProblem(without(b.layout, item.id))) : ''}</div></div>`,
  h`<span class="${text ? 'o-bad' : ''}" data-testid="decorate-reason" role="status">${text ?? 'Tap the floor to move it.'}${!text && state.phase === 'shift' && f.seats.length ? ' Guests finish first.' : ''}</span>`);
}
const bars = (s: Stats): Html => h`<div class="o-bars">${bar(s.skill, 'Skill', 0.4, 'skill')}${bar(s.speed, 'Speed', 0.4, 'speed')}${s.morale === undefined ? '' : bar(s.morale, 'Mood', QUIT_MORALE, s.morale < QUIT_MORALE ? 'frown' : 'smile')}</div>`;
type Stats = { skill: number; speed: number; morale?: number };
function member(b: BusinessState, branch: Branch, s: Staff, armed: string | null, open: boolean): Html {
  const level = levelOf(s), fire: Command = { type: 'office/fire', branchId: branch.id, staffId: s.id }, sure = armed === `fire-${s.id}`, who = { branchId: branch.id, staffId: s.id };
  const up = Math.round(s.wage * PROMOTION.wage) - s.wage, more = Math.round(s.wage * RAISE.wage) - s.wage, soon = hasSystem(b, 'hiring') ? null : 'Week 3', lift = Math.min(100 - Math.round(s.morale * 100), Math.round(RAISE.morale * 100));
  return frame(`staff-${s.id}`, h`${s.name} <span class="o-level" data-tip="${STAFF_LEVELS[level - 1]}">${'★'.repeat(level)}<i>${'★'.repeat(STAFF_LEVELS.length - level)}</i></span>`, h`<div class="o-who">${face(s.look, s.absent || s.morale < QUIT_MORALE ? 'sad' : s.morale < 0.55 ? 'worried' : 'happy')}${bars(s)}
      <div class="o-acts">${act({ id: 'staff-promote', icon: 'star', name: 'Promote', tone: 'gold', price: soon ?? (level < STAFF_LEVELS.length ? money(promotionFee(branch, s)) : 'Max'), more: soon || level >= STAFF_LEVELS.length ? '' : h`+${money(up)}/wk<br>Skill +${PROMOTION.skill * 100}`, tip: `To ${STAFF_LEVELS[level]?.toLowerCase()}. Skill +${PROMOTION.skill * 100}, speed +${PROMOTION.speed * 100}, mood +${PROMOTION.morale * 100}. Wage +${money(up)} a week`, problem: problemOf(canPromote(b, branch, s)), command: { type: 'office/promote', ...who } })}
      ${act({ id: 'staff-raise', icon: 'coin', name: 'Raise', price: soon ?? `+${money(more)}/wk`, more: soon ? '' : `Mood +${lift}`, tip: `Mood +${lift}. Happy people work better and stay`, problem: problemOf(canRaise(b, s)), command: { type: 'office/raise', ...who } })}
      ${act({ id: 'staff-fire', icon: 'bin', name: sure ? 'Sure?' : 'Fire', price: soon ?? (sure ? 'Costs' : ''), more: soon ? '' : h`${money(s.wage)}<br>Others −6`, tone: 'bad', tip: 'One last week of pay, and the mood of the others falls by 6. Then you pick somebody new', problem: hasSystem(b, 'hiring') ? null : 'You can change the team from week 3.', command: sure ? fire : { type: 'ui/confirm', key: `fire-${s.id}` } })}
      ${act({ id: 'dock-staff', icon: 'team', name: 'Team', price: 'All', tone: 'blue', command: { type: 'ui/tab', tab: 'staff' } })}</div></div>`,
  `${ROLE_NAMES[s.role]}, ${money(s.wage)} a week${s.absent ? '. Off sick' : s.settledWeek > b.week ? '. Still settling in' : ''}${open ? '. Changes count from next week' : ''}`);
}
/** Résumés on a desk. */
function vacancy(b: BusinessState, branch: Branch, role: Staff['role'], open: boolean): Html {
  const fee = hireFee(branch), short = fee - b.cash;
  const resume = (a: Applicant) => h`<article class="o-resume" data-key="${a.id}"><div class="o-photo">${face(a.look)}</div><h4>${a.name}</h4><p>“${a.note}”</p>${bars(a)}<strong class="num">${money(a.wage)}<small>/wk</small></strong>
    <span ${short > 0 ? h`data-tip="${money(short)} more needed"` : ''}><button type="button" class="btn btn-primary" data-testid="hire-${a.id}" ${off(short > 0)} ${on({ type: 'office/hire', applicantId: a.id, branchId: branch.id, role })}>Hire</button></span></article>`;
  return h`<section class="o-desk" data-testid="dock" data-key="hire-${role}"><header><h2>${ROLE_NAMES[role]}: who gets the job?</h2><small class="num">${money(fee)} to hire${open ? '. Starts next week' : ''}</small><button type="button" class="o-close" data-testid="dock-close" aria-label="Close" ${on({ type: 'ui/putDown' })}>×</button></header>
    ${b.applicants.length ? h`<div class="o-resumes">${b.applicants.map(resume)}</div>` : h`<p>Nobody applied this week. Somebody will start next week.</p>`}</section>`;
}
/** A path of medals, one per course. */
function barista(b: BusinessState): Html {
  const next = COURSES[b.courses];
  return frame('barista', 'Head barista', h`<div class="o-who">${face(b.avatar)}
      <ol class="o-medals">${COURSES.map((c, i) => h`<li class="${i < b.courses ? 'done' : i === b.courses ? 'next' : ''}" data-tip="${c.name}. ${c.detail}">${i < b.courses ? glyph('check') : h`<b>${i + 1}</b>`}</li>`)}</ol>
      <div class="o-acts">${next ? h`<span class="o-art o-course">${courseArt(b.courses)}</span>${act({ id: 'buy-course', icon: 'skill', name: 'Train', price: money(next.cost), more: `+${Math.round(BARISTA.lift * 100)}% quality`, tip: `${next.name}. ${next.detail}`, problem: next.cost > b.cash ? `${money(next.cost - b.cash)} more needed` : null, command: { type: 'office/buyCourse' } })}` : ''}
      ${act({ id: 'dock-look', icon: 'brush', name: 'Look', price: 'Free', tone: 'blue', command: { type: 'ui/tab', tab: 'look' } })}
      ${act({ id: 'dock-staff', icon: 'team', name: 'Team', price: 'All', tone: 'blue', command: { type: 'ui/tab', tab: 'staff' } })}</div></div>`, next ? `Next: ${next.name}, +${Math.round(BARISTA.lift * 100)}% quality` : 'Master of matcha');
}
