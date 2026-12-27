import type { Review, ReviewCause } from '../../../contract';
import { REVIEWS, RECIPES } from '../../../data';
import { findBranch, hasSystem } from '../../../selectors';
import { lineChart } from '../charts';
import { h, type Html } from '../html';
import { percent } from '../model';
import { empty, num, section, stars } from '../parts';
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
  const top = [...causes].sort((x, y) => y[1] - x[1]).slice(0, 4), most = top[0]?.[1] ?? 1;
  const history = b.history.slice(-26).map((w) => ({ week: w.week, value: w.rating }));
  const lowest = Math.min(3, ...history.map((p) => Math.floor(p.value)));
  return h`
    ${section(REVIEWS.app, h`<div class="o-split"><div class="o-rating"><span class="o-big num">${b.rating.toFixed(1)}</span>${stars(b.rating)}<p>Each 0.1 star moves demand by about 2.5%.</p><p>Public trust <span class="num ${b.trust < 0.5 ? 'o-warn' : ''}">${percent(b.trust)}</span></p></div>
      ${history.length > 1 ? h`<figure>${lineChart(history, 'Rating by week', (v) => v.toFixed(1), [lowest, 5])}<figcaption>Rating by week</figcaption></figure>` : ''}</div>`)}
    ${top.length ? section('What people complain about', h`<ul class="o-causes">${top.map(([cause, n]) => h`<li><strong>${CAUSES[cause].name}</strong><i><u style="width:${(n / most) * 100}%"></u></i>${num(n)}<p>${CAUSES[cause].fix}</p></li>`)}</ul>`, 'Last 4 weeks') : ''}
    ${hasSystem(b, 'review-replies') ? section('What your team does about them', policyFields(b, null, CARE_FIELDS)) : ''}
    ${section('Reviews', listed.length ? h`<div class="o-stack">${listed.slice(0, SHOWN).map((r) => card(r))}</div>${listed.length > SHOWN ? h`<p class="muted">Showing the latest ${SHOWN} of ${listed.length}.</p>` : ''}` : empty('No reviews yet. About one guest in three leaves one.'))}`;

  function card(r: Review): Html {
    const branch = findBranch(b, r.branchId);
    return h`<article class="o-card o-review ${r.removed ? 'removed' : ''}" data-testid="review-${r.id}" data-key="${r.id}">
      <header>${stars(r.stars)}<strong>${r.author}</strong>${r.viral ? h`<span class="o-tag">Viral</span>` : ''}${r.critic ? h`<span class="o-tag">Food critic</span>` : ''}<span class="muted">Week ${r.week}${b.branches.length > 1 && branch ? `, ${branch.name}` : ''}</span></header>
      <p class="o-quote">${r.text}</p>
      <p class="o-facts"><span>${CAUSES[r.cause].name}</span>${r.drink ? h`<span>${RECIPES[r.drink].name}</span>` : ''}<span>${r.clue}</span></p>
      ${r.reply ? h`<p class="o-result"><b>${REPLIES[r.reply].name}</b> ${r.replyResult ?? 'No answer yet.'}${r.stars !== r.originalStars ? ` Score changed from ${r.originalStars} to ${r.stars}.` : ''}${r.removed ? ' The review is gone.' : ''}</p>`
        : r.removed ? h`<p class="o-result">Removed.</p>` : ''}</article>`;
  }
}
