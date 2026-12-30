/** Closes one week and opens the next. */
import type { BusinessState, Emit, GameState, ShiftResult, WeeklyReport } from '../../contract';
import { EMPIRE, MONEY } from '../../data';
import { ambienceOf, DECOR } from '../../floor';
import { capexTotal, clamp, districtMultiplier, emptyPnL, findBranch, homeBranch, newestBranch, pnlTotal, seasonOf, shiftStandard } from '../../selectors';
import { fixedBills } from './outlook';
import { addPnL, books, openWeek, paidEntries } from './books';
import { judgeOpening, pickHome, removeBranch, unlockSystems } from './empire';
import { ageEquipment } from './equipment';
import { equipmentNews, expireEvents, fillInbox, goViral, lateNews, quitNews, randomNews, WeekNews } from './events';
import { loanInstalment, payDividend } from './finance';
import { rememberGuests } from './guests';
import { refreshHealth } from './health';
import { closeStaffWeek, type Quit, refreshApplicants, runAutoHire } from './labor';
import { branchNote, explainBranch, explainCompany, writeNotes } from './report';
import { branchReviews, criticReview, guestReviews, refreshRating, settleReplies, trimReviews } from './reviews';
import { driftMarket, receiveOrders, runAutoOrders, shareStock } from './supply';
import { closeTill } from './till';
import { TUNING } from './tuning';
import { turnWeather } from './weather';
import { type BranchWeek, closedWeek, handMadeWeek, staffRunWeek } from './week';

const MOST_OWED = 0.3;
/** Cash never drops at closing without a purchase, unless the week really was that bad. */
function postpone(b: BusinessState, shown: number): void {
  const most = MOST_OWED * fixedBills(b, homeBranch(b)), extra = clamp(shown - b.cash, 0, Math.max(0, most - (b.owed ?? 0)));
  b.cash += extra;
  b.owed = (b.owed ?? 0) + extra;
}
function learnStandard(b: BusinessState, result: ShiftResult): void {
  const quality = shiftStandard(result);
  if (quality === null) return;
  b.qualityHistory = [...b.qualityHistory, quality].slice(-EMPIRE.standardShifts);
  // What the team learned sticks: only a week that ignores its guests costs quality.
  const served = result.drinks.length >= result.experiences.length * EMPIRE.fullShiftServed;
  b.houseStandard = Math.max(served ? b.houseStandard : 0, b.qualityHistory.reduce((s, v) => s + v, 0) / b.qualityHistory.length);
}
function rateBranch(b: BusinessState, w: BranchWeek, posted: { stars: number }[]): void {
  if (w.score !== null) {
    const { postedReviewShare: share, ratingSpeed } = TUNING;
    const score = posted.length && w.row.handMade ? w.score * (1 - share) + (posted.reduce((s, r) => s + r.stars, 0) / posted.length) * share : w.score;
    const room = w.row.handMade ? (DECOR.ratingBonus * ambienceOf(b.layout)) / DECOR.maxAmbience : 0;
    w.branch.rating = clamp(w.branch.rating + (score + room - w.branch.rating) * ratingSpeed, 1, 5);
  }
}

export function finishShift(state: GameState, result: ShiftResult, emit: Emit): void {
  const b = state.business, shown = b.cash;
  closeTill(b);
  b.cash -= b.owed ?? 0;
  b.owed = 0;
  const ledger = books(b);
  const week = b.week;
  const home = findBranch(b, result.branchId) ?? b.branches[0];
  const ratingBefore = b.rating, oldFactors = ledger.factors;
  const last = b.reports.at(-1);
  ledger.factors = {};
  learnStandard(b, result);
  settleReplies(b, emit);

  const weeks = b.branches.map((branch) => {
    if (branch.id === home.id && branch.status !== 'closed') return handMadeWeek(b, branch, result);
    return branch.status === 'open' ? staffRunWeek(b, branch) : closedWeek(b, branch);
  });
  const firstNew = b.reviews.length;
  for (const w of weeks) {
    const posted = w.row.handMade ? guestReviews(b, w.branch, result, emit) : branchReviews(b, w, emit);
    rateBranch(b, w, posted);
    const critic = b.events.find((e) => e.kind === 'food-critic' && e.branchId === w.branch.id && e.startWeek === week);
    // The paid practice day is stored as a small lift on the event.
    if (critic && w.row.orders > 0) criticReview(b, w.branch, w.row.drinkQuality + (critic.demand > 1 ? 0.07 : 0), w.topDrinks[0] ?? null, emit);
    w.row.rating = w.branch.rating;
    if (b.districts[w.branch.district - 1].manager) {
      w.row.pnl.managers = -MONEY.managerPerBranch;
      w.row.profit = w.branch.lastProfit = pnlTotal(w.row.pnl);
    }
    w.row.note = branchNote(w);
    explainBranch(b, w.row, last?.branches.find((x) => x.branchId === w.row.branchId), ledger.factors[w.branch.id], oldFactors[w.branch.id]);
  }
  const newReviews = b.reviews.slice(firstNew);
  rememberGuests(b, result);
  const grandOpening = result.grandOpening && home.status === 'pending' ? judgeOpening(b, home, shiftStandard(result) ?? 0, emit) : null;

  const rows = weeks.map((w) => w.row);
  const company = emptyPnL();
  for (const row of rows) addPnL(company, row.pnl);
  addPnL(company, paidEntries(b, null));
  const loan = loanInstalment(b);
  company.interest = -loan.interest;
  company.tax = -Math.max(0, pnlTotal(company)) * MONEY.taxRate;
  const profit = pnlTotal(company);
  // Ingredients were paid for when they were ordered, sundries were not. Entries were paid during the week.
  const sundries = weeks.reduce((s, w) => s + (w.row.handMade ? result.stockUsed.packaging * 100 : w.row.orders) * TUNING.sundriesPerOrder * districtMultiplier(w.branch.district), 0);
  const paid = ledger.entries.filter((e) => e.line !== 'waste').reduce((s, e) => s + e.amount, 0);
  b.cash += profit - company.ingredients - company.waste - sundries - paid - loan.principal;
  const dividend = payDividend(b, profit);
  if (profit > 0) b.profitableWeeks++;
  postpone(b, shown);

  let soldBranch: string | null = null, over = false;
  b.negativeWeeks = b.cash < 0 ? b.negativeWeeks + 1 : 0;
  if (b.negativeWeeks >= MONEY.negativeWeeksAllowed) {
    if (b.branches.length === 1) over = true;
    else {
      const newest = newestBranch(b);
      soldBranch = newest.id;
      removeBranch(b, newest, true, emit);
      b.negativeWeeks = 0;
    }
  }
  const quits = closeStaffWeek(b, result.moraleDelta, emit);
  const bought = last ? rows.filter((r) => !last.branches.some((x) => x.branchId === r.branchId)).length : rows.length - 1;
  const invested = capexTotal(b.capex.week);
  const report: WeeklyReport = {
    week, season: seasonOf(week), weather: b.weather, branches: rows, company, profit, cashBefore: ledger.cashAtStart, cashAfter: b.cash - (b.owed ?? 0), loanPayment: loan.principal, capitalSpend: invested, dividend,
    ratingBefore: last?.ratingAfter ?? ratingBefore, ratingAfter: b.rating, houseStandard: b.houseStandard, changes: explainCompany(b, company, last?.company, rows, last?.branches, bought, ledger.factors, oldFactors),
    notes: writeNotes(b, result, weeks, quits.map((q) => `${q.staff.name} quit at ${q.branch.name}. ${q.why}`)), newReviewIds: newReviews.map((r) => r.id), soldBranch, grandOpening, shift: result,
  };
  b.reports = [...b.reports, report].slice(-8);
  refreshRating(b);
  report.ratingAfter = b.rating;
  b.history.push({ week, sales: company.sales, profit, cash: b.cash, branches: b.branches.length, rating: b.rating, quality: result.averageQuality, capex: invested });
  emit({ type: 'weekClosed', week, profit });
  if (over) {
    b.week++;
    state.phase = 'gameover';
    emit({ type: 'gameOver' });
    return;
  }
  const closed = b.cash, start = ledger.shownAtStart ?? ledger.cashAtStart, raised = ledger.raised ?? 0;
  openNextWeek(b, newReviews.filter((r) => r.viral).map((r) => r.id), quits, emit);
  postpone(b, closed);
  report.cashShown = { before: shown, after: b.cash };
  const step = { start, profit, spent: -invested, loan: -loan.principal, investor: -dividend, raised }, end = b.cash;
  ledger.shownAtStart = b.cash;
  report.cashSteps = { ...step, end, stock: end - Object.values(step).reduce((s, v) => s + v, 0) };
  b.history.at(-1)!.cash = b.cash;
  report.ratingAfter = b.rating;
  state.phase = 'report';
}

function openNextWeek(b: BusinessState, viral: string[], quits: Quit[], emit: Emit): void {
  openWeek(b);
  const failures = ageEquipment(b, emit);
  b.week++;
  for (const branch of b.branches) {
    if (branch.status === 'closed' && (branch.closedUntilWeek ?? 0) <= b.week) Object.assign(branch, { status: 'open', closedUntilWeek: null, closedReason: null });
    // The deep clean after a failed inspection.
    if (branch.closedUntilWeek === null && branch.lastInspectionWeek === b.week - 1) branch.cleanliness = Math.max(branch.cleanliness, 0.9);
  }
  unlockSystems(b, emit);
  turnWeather(b);
  driftMarket(b);
  b.trust = clamp(b.trust + (b.trust < TUNING.trustNormal ? TUNING.trustRecovery : 0));
  b.contracts = b.contracts.filter((c) => c.endWeek >= b.week);
  expireEvents(b);
  const slipped = receiveOrders(b, emit);
  runAutoOrders(b, emit);
  shareStock(b);
  runAutoHire(b, emit);

  const news = new WeekNews(b, emit);
  equipmentNews(b, news, failures);
  lateNews(b, news, slipped);
  quitNews(b, news, quits);
  for (const id of viral) goViral(b, news, id);
  randomNews(b, news, emit);
  fillInbox(b, news, emit);
  refreshApplicants(b);
  trimReviews(b);
  refreshRating(b);
  refreshHealth(b);
  pickHome(b);
}
