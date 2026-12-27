import type { Review, ReviewCause } from '../../../contract';
import { REVIEWS, RECIPES } from '../../../data';
import { findBranch, hasSystem } from '../../../selectors';
import { lineChart } from '../charts';
import { causeGlyph, effectChip, glyph } from '../art';
import { h, type Html } from '../html';
import { percent } from '../model';
import { drinkArt, empty, num, section, stars, stranger, talk } from '../parts';
import type { ViewContext } from '../uiState';
import { CARE_FIELDS, policyFields } from './policyControls';
import { CAUSES, GOOD_CAUSES, REPLIES, shownCause } from '../words';

const SHOWN = 40;
export function reviewsView({ state }: ViewContext): Html {
  const b = state.business;
  const listed = [...b.reviews].sort((x, y) => y.week - x.week || x.originalStars - y.originalStars);
  const recent = b.reviews.filter((r) => r.week > b.week - 5 && !r.removed && !GOOD_CAUSES.includes(r.cause));
  const causes = new Map<ReviewCause, number>();
  for (const r of recent) causes.set(shownCause(r.cause), (causes.get(shownCause(r.cause)) ?? 0) + 1);
  const top = [...causes].sort((x, y) => y[1] - x[1]).slice(0, 4), most = Math.max(1, b.reviews.filter((r) => r.week > b.week - 5).length);
  const history = b.history.slice(-26).map((w) => ({ week: w.week, value: w.rating }));
  const lowest = Math.min(3, ...history.map((p) => Math.floor(p.value)));
  return h`
    ${section(REVIEWS.app, h`<div class="o-split"><div class="o-rating"><span class="o-big num">${b.rating.toFixed(1)}</span>${stars(b.rating)}<span data-tip="Public trust. Each 0.1 star moves demand by about 2.5%">${effectChip('smile', percent(b.trust), b.trust < 0.5 ? 'bad' : 'plain')}</span></div>
      ${history.length > 1 ? h`<figure>${lineChart(history, 'Rating by week', (v) => v.toFixed(1), [lowest, 5])}</figure>` : ''}</div>`)}
    ${top.length ? section('Complaints', h`<ul class="o-causes">${top.map(([cause, n]) => h`<li data-tip="${CAUSES[cause].fix}">${causeGlyph(cause)}<strong>${CAUSES[cause].name}</strong><i><u style="width:${(n / most) * 100}%"></u></i>${num(n)}</li>`)}</ul>`) : ''}
    ${hasSystem(b, 'review-replies') ? section('Your answer', policyFields(b, CARE_FIELDS)) : ''}
    ${section('Reviews', listed.length ? h`<div class="o-stack">${listed.slice(0, SHOWN).map((r) => card(r))}</div>${listed.length > SHOWN ? h`<p class="muted">Showing the latest ${SHOWN} of ${listed.length}.</p>` : ''}` : empty('No reviews yet.'))}`;

  function card(r: Review): Html {
    const branch = findBranch(b, r.branchId);
    const why = `${CAUSES[r.cause].name}. ${r.drink ? `${RECIPES[r.drink].name}. ` : ''}${r.clue}`;
    const answer = r.reply ? `${REPLIES[r.reply].name}. ${r.replyResult ?? 'No answer yet.'}${r.stars !== r.originalStars ? ` Score changed from ${r.originalStars} to ${r.stars}.` : ''}` : '';
    return h`<article class="o-ask o-review ${r.removed ? 'removed' : ''}" data-testid="review-${r.id}" data-key="${r.id}">${talk({
      look: stranger(r.author), name: r.author, mood: r.stars >= 4 ? 'happy' : r.stars === 3 ? 'worried' : r.stars === 2 ? 'sad' : 'angry', line: r.text,
      below: h`<div class="o-facts">${stars(r.stars)}<span class="o-chip" role="img" aria-label="${why}" data-tip="${why}">${causeGlyph(shownCause(r.cause))}${r.drink ? drinkArt(r.drink) : ''}</span>
        ${r.viral ? h`<span class="o-tag">Viral</span>` : ''}${r.critic ? h`<span class="o-tag">Critic</span>` : ''}${r.removed ? h`<span class="o-tag">Removed</span>` : ''}
        ${answer ? h`<span class="o-chip" role="img" aria-label="${answer}" data-tip="${answer}">${glyph('talk')}${r.stars !== r.originalStars ? h`<b class="num">${r.originalStars}→${r.stars}★</b>` : ''}</span>` : ''}
        <small data-tip="Week ${r.week}${branch ? `, ${branch.name}` : ''}">wk ${r.week}</small></div>`,
    })}</article>`;
  }
}
