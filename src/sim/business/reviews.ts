import type { ActionResult, Branch, BusinessState, CustomerExperience, DrinkId, Emit, FlawId, Review, ReviewCause, ReviewReply, ShiftResult } from '../../contract';
import { content, criticText } from '../../content';
import { CUSTOMER_TYPES, REVIEWS } from '../../data';
import { defaultLayout, seatsOf } from '../../floor';
import { pick, pickWeighted } from '../../rng';
import { averageSkill, clamp, districtMultiplier, fail, findBranch, hasSystem, missingRoles, OK, policiesFor, seasonOf, stockOnHand, drinkStockIds } from '../../selectors';
import { charge } from './books';
import { roll } from './dice';
import { isBroken } from './equipment';
import { newId } from './factory';
import { averageMorale, averageSpeed } from './labor';
import { visitScore } from './score';
import { TUNING } from './tuning';
import type { BranchWeek } from './week';

const FLAWS: readonly string[] = ['wrong-vessel', 'weak', 'lumpy', 'watery', 'too-little-water', 'lukewarm', 'scalded', 'thin-foam', 'over-whisked', 'too-little-pour', 'too-much-pour', 'missing-item', 'wrong-item'] satisfies FlawId[];
const POSITIVE: readonly ReviewCause[] = ['great-drink', 'good-drink', 'friendly', 'fast'];
export const isPositive = (cause: ReviewCause): boolean => POSITIVE.includes(cause);
/** Company rating: branches count by how many people they serve. */
export function refreshRating(b: BusinessState): void {
  const open = b.branches.filter((x) => x.status !== 'pending');
  const rows = open.length ? open : b.branches;
  const orders = b.reports.at(-1)?.branches ?? [];
  const weight = (x: Branch) => Math.max(100, orders.find((r) => r.branchId === x.id)?.orders ?? 900);
  b.rating = rows.reduce((s, x) => s + x.rating * weight(x), 0) / rows.reduce((s, x) => s + weight(x), 0);
}
interface Draft { branch: Branch; author: string; stars: number; cause: ReviewCause; drink: DrinkId | null; fake?: boolean; critic?: boolean; text?: string }
export function postReview(b: BusinessState, d: Draft, week: number, emit: Emit): Review {
  const ctx = { drink: d.drink, branchName: d.branch.name, stars: d.stars, season: seasonOf(week) };
  let text = d.text ?? content.reviewText(d.cause, ctx, roll(b));
  // The same joke twice on one page reads as a bug, so try again a few times.
  for (let i = 0; i < 4 && !d.text && b.reviews.slice(-25).some((r) => r.text === text); i++) text = content.reviewText(d.cause, ctx, roll(b));
  const review: Review = {
    id: newId(b, 'v'), week, branchId: d.branch.id, author: d.author, stars: d.stars, originalStars: d.stars, cause: d.cause, drink: d.drink, text,
    fake: d.fake ?? false, clue: content.reviewClue(d.fake ?? false, ctx, roll(b)), reply: null, replyResult: null, removed: false, viral: false, critic: d.critic ?? false,
  };
  b.reviews.push(review);
  emit({ type: 'reviewPosted', reviewId: review.id });
  return review;
}

/** What a guest writes about: the talk they had, then what they saw, then what the drink got wrong. */
export function causeOf(e: CustomerExperience, score: number): ReviewCause {
  if (e.forcedCause) return e.forcedCause;
  if (e.causes.length) return e.causes[0];
  if (e.outcome === 'turned-away') return 'queue-full';
  if (e.outcome === 'walked-out') return 'walked-out';
  const q = e.quality ?? 0;
  if (e.flaws.length && q < 0.8) return e.flaws[0];
  if (score < 3.6) return e.patienceLeft < 0.3 ? 'long-wait' : e.flaws[0] ?? 'poor-drink';
  if (e.starsDelta >= 0.5) return 'friendly';
  if (e.patienceLeft > 0.8 && q < 0.95) return 'fast';
  return q >= 0.88 ? 'great-drink' : 'good-drink';
}
export function guestReviews(b: BusinessState, branch: Branch, result: ShiftResult, emit: Emit): Review[] {
  const posted: Review[] = [];
  for (const e of result.experiences) {
    const base = REVIEWS.chance * CUSTOMER_TYPES[e.type].reviewChance * (e.angry ? REVIEWS.angryFactor : 1) * Math.max(0, e.reviewReach);
    if (roll(b) >= (b.overrides.reviewChance ?? Math.min(1, base))) continue;
    const score = visitScore(e, result.cleanliness);
    const cause = causeOf(e, score);
    const whole = Math.floor(score + roll(b));
    const stars = clamp(isPositive(cause) ? Math.max(4, whole) : Math.min(3, whole), 1, 5);
    const review = postReview(b, { branch, author: e.name, stars, cause, drink: e.drink }, b.week, emit);
    if (e.reviewReach >= 2.5 && b.overrides.eventChance !== 0 && roll(b) < (e.reviewReach - 1) / 6) review.viral = true;
    posted.push(review);
  }
  return posted;
}

const SKILL_FLAWS: ReviewCause[] = ['thin-foam', 'lumpy', 'weak', 'lukewarm', 'watery', 'too-much-pour', 'over-whisked', 'scalded', 'too-little-pour', 'poor-drink'];
/** Reviews of a staff-run branch come from what really went on there that week. */
export function branchReviews(b: BusinessState, w: BranchWeek, emit: Emit): Review[] {
  const { branch, row, score } = w;
  if (score === null) return [];
  const chance = b.overrides.reviewChance ?? Math.min(0.9, TUNING.maxBranchReviews / b.branches.length);
  if (roll(b) >= chance) return [];
  const p = policiesFor(b, branch.district);
  const missing = missingRoles(branch).length, morale = averageMorale(branch);
  const felt = clamp(score + (roll(b) - 0.5) * 1.8, 1, 5);
  let stars = clamp(Math.round(felt), 1, 5);
  let cause: ReviewCause;
  if (stars >= 4) {
    cause = pickWeighted<ReviewCause>({ 'great-drink': row.drinkQuality > 0.82 ? 3 : 0, 'good-drink': 2, friendly: morale, fast: averageSpeed(branch) }, roll(b))!;
  } else {
    stars = Math.min(3, stars);
    const bad = pickWeighted<ReviewCause>({
      'poor-drink': Math.max(0.1, 0.92 - row.drinkQuality) * 6, 'short-staffed': missing * 1.6, 'long-wait': 0.2 + missing * 0.8 + (p.roster === 'lean' ? 1.5 : 0),
      'dirty-table': branch.cleanliness < 0.75 ? 1.5 : 0.1, 'rude-reply': morale < 0.45 ? 1.5 : 0.05, 'out-of-stock': w.lostShare * 8, 'stale-stock': w.staleLeaf ? 2.5 : 0,
      'broken-equipment': branch.equipment.some((e) => e.broken) ? 1.5 : 0, lukewarm: isBroken(branch, 'kettle') ? 2 : 0,
    }, roll(b))!;
    cause = bad === 'poor-drink' ? pick(SKILL_FLAWS, roll(b)) : bad;
  }
  const drink = cause === 'out-of-stock' && w.soldOut.length ? pick(w.soldOut, roll(b)) : w.topDrinks.length ? pick(w.topDrinks, roll(b)) : null;
  return [postReview(b, { branch, author: content.author(roll(b)), stars, cause, drink }, b.week, emit)];
}
export function criticReview(b: BusinessState, branch: Branch, quality: number, drink: DrinkId | null, emit: Emit): Review {
  const stars = quality >= 0.85 ? 5 : quality >= 0.75 ? 4 : quality >= 0.6 ? 2 : 1;
  const good = stars >= 4;
  branch.rating = clamp(branch.rating + (good ? 0.15 : -0.2), 1, 5);
  return postReview(b, { branch, author: 'A. Smith, critic', stars, cause: good ? 'great-drink' : 'poor-drink', drink, critic: true, text: criticText(good, drink, branch.name, roll(b)) }, b.week, emit);
}
export function plantFakes(b: BusinessState, branch: Branch, count: number, emit: Emit): void {
  for (let i = 0; i < count; i++) {
    postReview(b, { branch, author: content.author(roll(b)), stars: roll(b) < 0.8 ? 1 : 2, cause: 'fake-claim', drink: pick(b.recipes, roll(b)), fake: true }, Math.max(1, b.week - 1), emit);
    branch.rating = clamp(branch.rating - 0.05, 1, 5);
  }
}

/** Has the cause gone since the review was written? Decides whether "sorry" is believed. */
export function causeIsFixed(b: BusinessState, branch: Branch, review: Review): boolean {
  const p = policiesFor(b, branch.district);
  if (FLAWS.includes(review.cause) || review.cause === 'poor-drink') {
    if (review.branchId === b.homeBranchId) return (b.qualityHistory.at(-1) ?? 0) >= 0.75;
    return branch.drinkQuality >= 0.72 || averageSkill(branch) >= 0.7;
  }
  switch (review.cause) {
    case 'long-wait': case 'walked-out': case 'short-staffed': case 'queue-jumping':
      return missingRoles(branch).length === 0 && p.roster !== 'lean';
    case 'queue-full': case 'no-seat': return seatsOf(b.layout).length > seatsOf(defaultLayout()).length || b.reports.at(-1)?.shift.totals.turnedAway === 0;
    case 'out-of-stock': return review.drink === null || drinkStockIds(review.drink, p).every((id) => stockOnHand(branch, id, b.week) >= 100);
    case 'stale-stock': return !branch.stock[p.matchaGrade === 'premium' ? 'matcha-premium' : 'matcha-daily'].some((l) => l.qualityDelta < -0.08);
    case 'dirty-table': return branch.cleanliness >= 0.78;
    case 'broken-equipment': return !branch.equipment.some((e) => e.broken);
    case 'rude-reply': case 'refused-refund': return averageMorale(branch) >= 0.55;
    case 'wrong-order': return true;
    default: return false;
  }
}
export const refundCost = (branch: Branch): number => Math.round(TUNING.refundReply * districtMultiplier(branch.district));

function applyReply(b: BusinessState, review: Review, reply: ReviewReply, emit: Emit): void {
  const branch = findBranch(b, review.branchId);
  const rate = (by: number) => { if (branch) branch.rating = clamp(branch.rating + by, 1, 5); };
  const trust = (by: number) => { b.trust = clamp(b.trust + by); };
  const raise = (by: number) => { review.stars = clamp(review.stars + by, 1, 5); rate(0.012 * by * (6 - review.originalStars)); };
  const negative = review.stars <= 3;
  let good = true;
  switch (reply) {
    case 'apologise':
      good = !negative || (!review.fake && branch !== undefined && causeIsFixed(b, branch, review));
      if (good) { if (negative) raise(1); trust(0.01); } else trust(-0.004);
      break;
    case 'refund':
      if (branch) charge(b, 'refunds', refundCost(branch), branch.id);
      good = !review.fake && roll(b) < 0.7;
      if (good) { raise(review.stars <= 2 ? 2 : 1); trust(0.01); }
      break;
    case 'report':
      good = review.fake;
      if (good) { review.removed = true; rate(0.05); }
      else { rate(-0.06); trust(-0.06); }
      break;
    case 'argue':
      good = roll(b) < (review.fake ? 0.35 : 0.12);
      if (good) raise(1);
      else {
        const viral = roll(b) < 0.2;
        review.viral ||= viral;
        rate(viral ? -0.12 : -0.03);
        trust(viral ? -0.04 : -0.015);
      }
      break;
    case 'ignore':
      good = !negative;
      if (negative) trust(-0.012);
      break;
  }
  review.reply = reply;
  review.replyResult = content.replyResult(reply, good, roll(b));
  refreshRating(b);
  emit({ type: 'reviewReplied', reviewId: review.id, reply, good });
}
export function replyReview(b: BusinessState, reviewId: string, reply: ReviewReply, emit: Emit): ActionResult {
  const review = b.reviews.find((r) => r.id === reviewId);
  if (!hasSystem(b, 'review-replies')) return fail('You can reply from week 2.');
  if (!review || review.removed) return fail('This review is gone.');
  if (review.reply) return fail('You already replied.');
  const branch = findBranch(b, review.branchId);
  if (reply === 'refund' && branch && b.cash < refundCost(branch)) return fail('Not enough cash.');
  applyReply(b, review, reply, emit);
  return OK;
}
/** Complaints that nobody answered during the week follow the reply policy. Before the policies unlock they count as ignored. */
export function settleReplies(b: BusinessState, emit: Emit): void {
  if (!hasSystem(b, 'review-replies')) return;
  for (const review of b.reviews) {
    if (review.reply || review.removed || review.stars > 3) continue;
    const branch = findBranch(b, review.branchId);
    applyReply(b, review, branch ? policiesFor(b, branch.district).reviewReply : 'ignore', emit);
  }
}
export function trimReviews(b: BusinessState): void {
  b.reviews = b.reviews.slice(-TUNING.maxReviews);
}
