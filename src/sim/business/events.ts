/** News and decisions for the week that starts now. */
import { CALM_WEEKS } from './prepare';
import type { ActiveEvent, Branch, BusinessState, Emit, EquipmentKind, EventKind, InboxChoice, InboxItem, PurchaseOrder, Staff, StockId } from '../../contract';
import { content } from '../../content';
import { EMPIRE, RIVAL_NAME } from '../../data';
import { pick, pickWeighted } from '../../rng';
import { calendar, clamp, districtMultiplier, findBranch, formatMoney, hasSystem, matchaStockId, policiesFor, seasonOf, stockOnHand, unitPrice, weeklyUse } from '../../selectors';
import { MANAGER_CHOICE, STAFF_CHOICE, resolveDefault } from './decisions';
import { eventHappens, roll } from './dice';
import { equipmentCost } from './equipment';
import { newId } from './factory';
import { mult, type Quit } from './labor';
import { plantFakes, refreshRating } from './reviews';
import { autoOrders, supplierFor } from './supply';
import { TUNING } from './tuning';

type Text = { branch?: Branch; staff?: Pick<Staff, 'id' | 'name'>; item?: StockId; amount?: number };
interface News { demand?: number; weeks?: number; branch?: Branch; district?: number }
const choice = (id: string, label: string, detail: string, cost = 0): InboxChoice => ({ id, label, detail, cost: Math.round(cost) });
const weeklyProfit = (branch: Branch) => 2100 * districtMultiplier(branch.district);

export class WeekNews {
  readonly items: InboxItem[] = [];
  readonly notes: string[] = [];
  constructor(private readonly b: BusinessState, private readonly emit: Emit) {}

  private text(kind: EventKind, t: Text) {
    return content.event(kind, { branchName: t.branch?.name ?? null, staffName: t.staff?.name ?? null, item: t.item ?? null, amount: t.amount ?? null, season: seasonOf(this.b.week) }, roll(this.b));
  }
  tell(kind: EventKind, t: Text, n: News = {}): ActiveEvent {
    const { title, body } = this.text(kind, t);
    const event: ActiveEvent = {
      id: newId(this.b, 'e'), kind, title, detail: body, startWeek: this.b.week, endWeek: this.b.week + (n.weeks ?? 1) - 1, branchId: n.branch?.id ?? null, district: n.district ?? null, demand: n.demand ?? 1,
    };
    this.b.events.push(event);
    this.emit({ type: 'newsEvent', kind, title });
    return event;
  }
  ask(kind: EventKind, t: Text, stake: number, choices: InboxChoice[], defaultChoiceId: string, from?: ActiveEvent, district: number | null = null): void {
    const { title, body } = from ? { title: from.title, body: from.detail } : this.text(kind, t);
    this.items.push({
      id: `${newId(this.b, 'i')}${kind === 'late-shipment' ? `:${t.item}` : ''}`, kind, title, body, stake: Math.round(stake), branchId: t.branch?.id ?? null, staffId: t.staff?.id ?? null, district, choices, defaultChoiceId,
    });
    if (!from) this.emit({ type: 'newsEvent', kind, title });
  }
}

type Maker = (b: BusinessState, news: WeekNews, emit: Emit) => void;
const openBranches = (b: BusinessState) => b.branches.filter((x) => x.status === 'open');
const anyBranch = (b: BusinessState): Branch => pick(openBranches(b).length ? openBranches(b) : b.branches, roll(b));
/** Nobody comes with a request twice in a row. */
const REST_WEEKS = 6;
const anyStaff = (b: BusinessState, branch: Branch, good = false): Staff | undefined => {
  const list = [...branch.staff].filter((s) => !s.absent && b.week - (s.askedWeek ?? -REST_WEEKS) >= REST_WEEKS).sort((x, y) => y.skill - x.skill);
  const who = good ? list[0] : list.length ? pick(list, roll(b)) : undefined;
  if (who) who.askedWeek = b.week;
  return who;
};
const NASTY: EventKind[] = ['roadworks', 'transport-strike', 'viral-review', 'review-dispute', 'staff-conflict', 'no-show', 'bad-batch'];
const MAKERS: Partial<Record<EventKind, { weight: number; when: (b: BusinessState) => boolean; make: Maker }>> = {
  'street-festival': {
    weight: 0.9, when: () => true,
    make(b, news) {
      const { district } = anyBranch(b);
      const here = openBranches(b).filter((x) => x.district === district);
      const cost = 380 * districtMultiplier(district) * Math.max(1, here.length);
      const event = news.tell('street-festival', { amount: Math.round(cost) }, { demand: 1.06, district });
      news.ask('street-festival', {}, cost * 3, [choice('join', 'Buy the permits', 'Much more trade this week', cost), choice('skip', 'Skip it', 'A few extra walk-ins')], 'skip', event, district);
    },
  },
  roadworks: { weight: 0.8, when: () => true, make(b, news) { news.tell('roadworks', {}, { demand: 0.9, weeks: 2, district: anyBranch(b).district }); } },
  'transport-strike': { weight: 0.45, when: () => true, make(_, news) { news.tell('transport-strike', {}, { demand: 0.93 }); } },
  'office-opening': {
    weight: 0.6, when: () => true,
    make(b, news) {
      const branch = anyBranch(b), cost = 430 * mult(branch);
      const event = news.tell('office-opening', { branch }, { demand: 1.04, weeks: 4, branch });
      news.ask('office-opening', { branch }, 1500 * mult(branch), [choice('flyers', 'Flyers on every desk', 'Clearly more trade for 4 weeks', cost), choice('wait', 'Let them find you', 'A little more trade')], 'wait', event);
    },
  },
  'price-spike': {
    weight: 0.6, when: (b) => b.week >= 4,
    make(b, news) {
      const item = pick((['milk', 'strawberry', 'packaging', 'sesame', 'hojicha', 'matcha-daily'] as StockId[]).filter((id) => b.branches.some((x) => weeklyUse(b, x, id) > 0)), roll(b));
      b.market[item] = Math.min(TUNING.market.high, b.market[item] * 1.5);
      news.tell('price-spike', { item }, { weeks: 2 });
    },
  },
  'poor-harvest': {
    weight: 0.2, when: (b) => b.week >= 6,
    make(b, news) {
      for (const id of ['matcha-daily', 'matcha-premium', 'hojicha'] as const) b.market[id] = Math.min(TUNING.market.high, b.market[id] * 1.35);
      news.tell('poor-harvest', {}, { weeks: 4 });
    },
  },
  'bad-batch': {
    weight: 0.6, when: (b) => hasSystem(b, 'suppliers'),
    make(b, news) {
      const fresh = openBranches(b).filter((x) => x.stock[matchaStockId(policiesFor(b, x.district))].some((l) => l.arrivedWeek === b.week));
      if (!fresh.length) return;
      const branch = pick(fresh, roll(b)), item = matchaStockId(policiesFor(b, branch.district));
      const lot = branch.stock[item].find((l) => l.arrivedWeek === b.week)!;
      const enough = stockOnHand(branch, item, b.week) - lot.qty >= weeklyUse(b, branch, item);
      news.ask('bad-batch', { branch, item, staff: anyStaff(b, branch) }, lot.qty * lot.unitCost, [
        choice('accept', 'Keep it for 30% less', 'Drinks taste worse until it is used up'), choice('send-back', 'Send it back', enough ? 'You have enough until the new tin comes' : 'You may run out before the new tin comes'),
      ], enough ? 'send-back' : 'accept');
    },
  },
  'no-show': {
    weight: 0.8, when: (b) => hasSystem(b, 'hiring'),
    make(b, news) {
      const branch = anyBranch(b), staff = anyStaff(b, branch);
      if (!staff) return;
      staff.absent = true;
      news.ask('no-show', { branch, staff }, 940 * mult(branch), [choice('agency', 'Call the agency', 'Somebody covers the role this week', TUNING.agencyCost * mult(branch)), choice('manage', 'Manage without', branch.id === b.homeBranchId ? 'You do their job during the shift' : 'Slower service and fewer orders')], 'manage');
    },
  },
  'raise-request': {
    weight: 1.1, when: (b) => hasSystem(b, 'hiring'),
    make(b, news) {
      const branch = anyBranch(b), staff = anyStaff(b, branch, roll(b) < 0.6);
      if (!staff) return;
      const amount = Math.round((staff.wage * 0.08) / 5) * 5;
      news.ask('raise-request', { branch, staff, amount }, 1200 * mult(branch), [
        choice('agree', 'Agree', `Wage +${formatMoney(amount)} a week. They will not forget it`, amount), choice('bonus', 'One-off bonus', 'Helps a bit', amount * 3), choice('refuse', 'Refuse', 'Morale drops. They may leave'),
      ], 'refuse');
    },
  },
  'staff-conflict': {
    weight: 0.8, when: (b) => hasSystem(b, 'hiring'),
    make(b, news) {
      const branch = anyBranch(b);
      news.ask('staff-conflict', { branch, staff: anyStaff(b, branch) }, 860 * mult(branch), [choice('mediate', 'Close early and talk it out', 'Pizza helps. The whole team feels better', 240 * mult(branch)), choice('ignore', 'They are adults', 'Morale drops for everybody there')], 'ignore');
    },
  },
  'star-employee': {
    weight: 0.6, when: (b) => hasSystem(b, 'hiring'),
    make(b, news) {
      const branch = anyBranch(b), staff = anyStaff(b, branch, true);
      if (!staff || (staff.level ?? 1) > 1 || staff.skill < 0.6) return;
      const amount = Math.round((staff.wage * 0.12) / 5) * 5;
      news.ask('star-employee', { branch, staff, amount }, 1100 * mult(branch), [choice('promote', 'Promote to team lead', `Wage +${formatMoney(amount)} a week. More skill, and the team follows`, amount), choice('thank', 'Say thank you', 'Nice, but it is not a promotion')], 'thank');
    },
  },
  poaching: {
    weight: 1, when: (b) => b.rival !== null,
    make(b, news) {
      const near = openBranches(b).filter((x) => x.rivalNearby);
      const branch = near.length ? pick(near, roll(b)) : anyBranch(b), staff = anyStaff(b, branch, true);
      if (!staff) return;
      const amount = Math.round((staff.wage * 0.12) / 5) * 5;
      news.ask('poaching', { branch, staff, amount }, 1500 * mult(branch), [choice('match', 'Match the offer', `Wage +${formatMoney(amount)} a week`, amount), choice('talk', 'Ask them to stay', `Works if they are happy here. Morale is ${Math.round(staff.morale * 100)}%`), choice('let-go', 'Let them go', 'The role is empty')], 'talk');
    },
  },
  'food-critic': {
    weight: 0.35, when: (b) => b.week >= 4,
    make(b, news) {
      const branch = anyBranch(b);
      const event = news.tell('food-critic', { branch }, { branch });
      news.ask('food-critic', { branch }, 1900 * mult(branch), [choice('prepare', 'A day of extra practice', 'The drinks that day are clearly better', 480 * mult(branch)), choice('act-normal', 'Change nothing', branch.id === b.homeBranchId ? 'He judges what you make' : `This branch makes drinks at ${Math.round(branch.drinkQuality * 100)}%`)], 'act-normal', event);
    },
  },
  'viral-review': {
    weight: 0.35, when: (b) => b.reviews.some((r) => fresh(b, r.week) && !r.removed && !r.viral),
    make(b, news) {
      const review = pick(b.reviews.filter((r) => fresh(b, r.week) && !r.removed && !r.viral && findBranch(b, r.branchId)), roll(b));
      if (review) goViral(b, news, review.id);
    },
  },
  'review-dispute': {
    weight: 0.7, when: (b) => b.reviews.some((r) => fresh(b, r.week) && r.stars <= 2 && !r.fake),
    make(b, news) {
      const review = pick(b.reviews.filter((r) => fresh(b, r.week) && r.stars <= 2 && !r.fake), roll(b));
      const branch = review && findBranch(b, review.branchId);
      if (!branch) return;
      const amount = Math.round(190 * mult(branch));
      news.ask('review-dispute', { branch, amount }, 600 * mult(branch), [choice('compensate', 'Pay for the trousers', 'They let it go', amount), choice('decline', 'Decline politely', 'They tell people. The rating slips')], 'decline');
    },
  },
  'fake-reviews': {
    weight: 0.45, when: (b) => b.week >= 5,
    make(b, news, emit) {
      const near = openBranches(b).filter((x) => x.rivalNearby);
      const branch = near.length ? pick(near, roll(b)) : anyBranch(b);
      plantFakes(b, branch, b.rival ? 3 : 2, emit);
      news.tell('fake-reviews', { branch }, { branch });
    },
  },
  'rival-price-cut': {
    weight: 0.8, when: (b) => b.branches.some((x) => x.rivalNearby && x.status === 'open'),
    make(b, news) {
      const branch = pick(openBranches(b).filter((x) => x.rivalNearby), roll(b));
      const event = news.tell('rival-price-cut', { branch }, { branch, demand: 0.86, weeks: 2 });
      news.ask('rival-price-cut', { branch }, 2200 * mult(branch), [choice('vouchers', 'Hand out vouchers', 'Holds most of your regulars', 770 * mult(branch)), choice('hold', 'Hold your nerve', 'Fewer orders for 2 weeks')], 'hold', event);
    },
  },
};
const fresh = (b: BusinessState, week: number) => week >= b.week - 2;

/** The public already decided: good reviews pull people in, bad ones keep them away. */
export function goViral(b: BusinessState, news: WeekNews, reviewId: string): void {
  const review = b.reviews.find((r) => r.id === reviewId);
  const branch = review && findBranch(b, review.branchId);
  // The first month is for finding your feet.
  if (!review || !branch || (b.week < CALM_WEEKS && review.stars < 4)) return;
  review.viral = true;
  const good = review.stars >= 4;
  const event = news.tell('viral-review', { branch }, { branch, demand: good ? 1.15 : 0.85, weeks: 2 });
  event.detail += ` It gives you ${review.stars} star${review.stars === 1 ? '' : 's'}: "${review.text}"`;
  news.ask('viral-review', { branch }, 2400 * mult(branch), good
    ? [choice('celebrate', 'Print it and put it in the window', 'Rides the wave for 2 weeks', 310 * mult(branch)), choice('enjoy', 'Enjoy it quietly', 'More trade for 2 weeks')]
    : [choice('respond', 'Answer in public and invite them back', 'Takes most of the sting out', 510 * mult(branch)), choice('stay-quiet', 'Wait until it blows over', 'Fewer people for 2 weeks')], good ? 'enjoy' : 'stay-quiet', event);
}

export function equipmentNews(b: BusinessState, news: WeekNews, failures: { branch: Branch; kind: EquipmentKind }[]): void {
  for (const { branch, kind } of failures) {
    const cost = equipmentCost(branch, kind, 'repair');
    news.ask(kind === 'fridge' ? 'fridge-failure' : 'equipment-failure', { branch, staff: anyStaff(b, branch) }, 1700 * mult(branch), [
      choice('repair', 'Repair it properly', 'As good as nearly new', cost), choice('patch', 'Patch it', 'Works, but it may fail again soon', cost * 0.45), choice('wait', 'Not this week', 'Waste, worse drinks or slow washing up'),
    ], 'repair');
  }
}
/** One story a week is enough. The weekly report lists everybody who left. */
export function quitNews(b: BusinessState, news: WeekNews, quits: Quit[]): void {
  const quit = quits.find((q) => q.branch.id === b.homeBranchId) ?? quits[0];
  if (quit && findBranch(b, quit.branch.id)) news.tell('resignation', quit, { branch: quit.branch });
}
export function lateNews(b: BusinessState, news: WeekNews, slipped: PurchaseOrder[]): void {
  for (const o of slipped) {
    const branch = findBranch(b, o.branchId);
    if (!branch || autoOrders(b, branch) || b.warehouse) continue;
    const use = weeklyUse(b, branch, o.item);
    if (use === 0 || stockOnHand(branch, o.item, b.week) >= use) continue;
    const qty = Math.ceil(use / 50) * 50;
    const cost = qty * unitPrice(b, branch, o.item, supplierFor(b, branch, o.item), true);
    news.ask('late-shipment', { branch, item: o.item }, weeklyProfit(branch) * 2, [choice('emergency', 'Emergency order', `${qty.toLocaleString('en-US')} servings today, at double price`, cost), choice('wait', 'Wait for the truck', 'Some drinks are off the menu this week')], 'wait');
  }
}
function inspections(b: BusinessState, news: WeekNews): void {
  if (!hasSystem(b, 'inspections')) return;
  let done = 0;
  for (const branch of openBranches(b)) {
    if (done >= TUNING.maxInspections || b.week - branch.lastInspectionWeek < 8 || !eventHappens(b, TUNING.inspectionChance)) continue;
    done++;
    branch.lastInspectionWeek = b.week;
    const oldStock = Object.values(branch.stock).flat().some((l) => l.qty > 100 && l.expiresWeek !== null && l.expiresWeek - l.arrivedWeek > 1 && l.expiresWeek - b.week <= 1);
    const fridgeBroken = branch.equipment.some((e) => e.kind === 'fridge' && (e.broken || e.condition < 0.25));
    const risk = clamp((0.8 - branch.cleanliness) * 2.5, 0, 0.8) + (fridgeBroken ? 0.6 : 0) + (oldStock ? 0.2 : 0) + 0.02;
    if (roll(b) < risk) {
      Object.assign(branch, { status: 'closed', closedUntilWeek: b.week + 1, closedReason: `Closed by the inspector: ${fridgeBroken ? 'the fridge was warm' : branch.cleanliness < 0.8 ? 'the kitchen was dirty' : 'there was old stock on the shelf'}.` });
      branch.rating = clamp(branch.rating - 0.05, 1, 5);
      news.tell('inspection-failed', { branch }, { branch });
    } else news.tell('inspection-passed', { branch }, { branch });
  }
}
function rivalMoves(b: BusinessState, news: WeekNews): void {
  if (!hasSystem(b, 'rival')) return;
  b.rival ??= { name: RIVAL_NAME, strength: 0.3, cafes: [] };
  b.rival.strength = clamp(b.rival.strength + 0.004);
  if (b.rival.cafes.length >= TUNING.rivalMaxCafes || !eventHappens(b, TUNING.rivalOpenChance)) return;
  const weak = openBranches(b).filter((x) => !x.rivalNearby).sort((x, y) => x.rating - y.rating).slice(0, 5);
  if (!weak.length) return;
  const branch = pick(weak, roll(b));
  branch.rivalNearby = true;
  b.rival.cafes.push({ district: branch.district, site: branch.site });
  const event = news.tell('rival-opens', { branch }, { branch, demand: 0.94, weeks: 6 });
  news.ask('rival-opens', { branch }, 2600 * mult(branch), [choice('loyalty', 'Loyalty cards', 'Your regulars stay for the next 6 weeks', 860 * mult(branch)), choice('ignore', 'Let them try', 'They take some of your customers')], 'ignore', event);
}
function calendarNews(b: BusinessState, news: WeekNews): void {
  if (b.overrides.eventChance === 0) return;
  const { season, weekOfSeason } = calendar(b.week);
  if (b.weather === 'heatwave') news.tell('heatwave', {});
  if (b.weather === 'storm') news.tell('flood-delay', {});
  // The demand itself comes from the calendar, so this is only the announcement.
  if (season === 'monsoon' && weekOfSeason === 2) news.tell('holiday-rush', {}, { weeks: 4 });
}
export function randomNews(b: BusinessState, news: WeekNews, emit: Emit): void {
  calendarNews(b, news);
  if (b.week >= 2) {
    const slots = Math.min(TUNING.maxSlots, 1 + Math.floor(b.branches.length / TUNING.branchesPerSlot));
    for (let i = 0; i < slots; i++) {
      if (!eventHappens(b, TUNING.eventSlotChance)) continue;
      const possible = Object.entries(MAKERS).filter(([kind, m]) => m.when(b) && (b.week >= CALM_WEEKS || !NASTY.includes(kind as EventKind))) as [EventKind, NonNullable<(typeof MAKERS)[EventKind]>][];
      const kind = pickWeighted(Object.fromEntries(possible.map(([k, m]) => [k, m.weight])) as Partial<Record<EventKind, number>>, roll(b));
      if (kind) MAKERS[kind]!.make(b, news, emit);
    }
  }
  inspections(b, news);
  rivalMoves(b, news);
  refreshRating(b);
}
/** District managers take the small things, the owner sees the three dearest, and policy answers the rest. */
export function fillInbox(b: BusinessState, news: WeekNews, emit: Emit): void {
  const own: InboxItem[] = [];
  for (const item of news.items) {
    const district = item.branchId ? findBranch(b, item.branchId)?.district : item.district;
    const managed = !!district && (!!b.districts[district - 1].manager || b.branches.length >= TUNING.bigCompany);
    const answer = MANAGER_CHOICE[item.kind], routine = STAFF_CHOICE[item.kind];
    if (routine !== undefined) resolveDefault(b, item, emit, routine ?? item.defaultChoiceId);
    else if (managed && answer && item.stake < Math.max(2100 * districtMultiplier(district!), (b.history.at(-1)?.profit ?? 0) * 0.02)) resolveDefault(b, item, emit, answer);
    else own.push(item);
  }
  own.sort((x, y) => y.stake - x.stake);
  b.inbox = own.slice(0, EMPIRE.maxInbox);
  for (const item of own.slice(EMPIRE.maxInbox)) resolveDefault(b, item, emit);
}
export function expireEvents(b: BusinessState): void {
  b.events = b.events.filter((e) => e.endWeek >= b.week && (e.branchId === null || findBranch(b, e.branchId)));
}
