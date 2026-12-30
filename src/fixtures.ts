/** Prepared states for tests and for building one module without the others. Load with ?fixture=<name>. */
import type { Customer, CustomerStage, DrinkId, GameState, PnL, Review, ShiftState, StockId, WeeklyReport } from './contract';
import { EMPIRE, METERS, RECIPES, SHIFT, STOCK, STOCK_IDS, SYSTEM_UNLOCKS } from './data';
import { randomLook, randomName, staffLook } from './looks';
import { makeRandom } from './rng';
import { emptyPnL, homeBranch, meterBand, ownedCapex, pnlTotal, seasonOf } from './selectors';
import { createBranch, createBusinessState, createLot, createSetup, newId } from './sim/business/factory';
import { buildResult, createShiftState } from './sim/shift/factory';
import { createGameState } from './state';

export const FIXTURES = [
  'fresh', 'office-rich', 'report', 'shift-busy', 'shift-dialogue', 'shift-night', 'district-full', 'empire-12', 'empire-99', 'empire-100',
  'negative-cash', 'gameover', 'ending', 'title', 'dry', 'rainy', 'monsoon',
] as const;
export type FixtureName = (typeof FIXTURES)[number];

/** Keeps `weeks` weeks of every ingredient at every branch. Fresh goods last one week, so there is only what a week can use. */
export function restock(state: GameState, weeks = 4): void {
  const b = state.business;
  for (const branch of b.branches) {
    for (const id of STOCK_IDS) {
      const shelf = STOCK[id].shelfWeeks;
      const used = id !== 'strawberry' || b.recipes.includes('strawberry-matcha');
      branch.stock[id] = [createLot(!used ? 0 : shelf === 1 ? 1000 : 1500 * weeks, STOCK[id].cost, b.week, shelf === null ? null : b.week + shelf)];
    }
  }
}
/** Adds open, staffed branches in site order until there are `count`. */
export function growTo(state: GameState, count: number): void {
  const b = state.business;
  for (let district = 1; district <= EMPIRE.districts; district++) {
    for (let site = 0; site < EMPIRE.sitesPerDistrict; site++) {
      if (b.branches.length >= count) break;
      if (!b.branches.some((x) => x.district === district && x.site === site)) {
        const branch = createBranch(b, district, site, Math.max(1, b.week - 6), b.branches.length + 1);
        branch.lastProfit = 1100;
        b.branches.push(branch);
      }
    }
    const owned = b.branches.filter((x) => x.district === district).length;
    const previousFull = district === 1 || b.branches.filter((x) => x.district === district - 1).length === EMPIRE.sitesPerDistrict;
    b.districts[district - 1].status = owned > 0 || district === 1 ? 'open' : previousFull ? 'available' : 'locked';
  }
  b.milestones = EMPIRE.milestones.filter((m) => m <= b.branches.length);
  b.warehouse = b.branches.length >= 10;
  b.capex.total = ownedCapex(b);
}
export function atWeek(state: GameState, week: number): void {
  const b = state.business;
  const shift = week - b.week;
  b.week = week;
  b.profitableWeeks = Math.max(b.profitableWeeks, week - 1);
  b.systems = SYSTEM_UNLOCKS.filter((s) => (s.week && week >= s.week) || (s.branches && b.branches.length >= s.branches)).map((s) => s.system);
  if (week >= 2 && !b.recipes.includes('iced-matcha-latte')) b.recipes.push('iced-matcha-latte');
  for (const branch of b.branches) branch.lastInspectionWeek += shift;
  restock(state);
}

const REVIEW_SAMPLES: Pick<Review, 'stars' | 'cause' | 'drink' | 'text' | 'fake' | 'clue'>[] = [
  { stars: 5, cause: 'great-drink', drink: 'usucha', fake: false, clue: 'The till shows this order.', text: 'Foam like velvet. Best bowl on the street.' },
  { stars: 2, cause: 'lukewarm', drink: 'matcha-latte', fake: false, clue: 'The till shows this order.', text: 'The water was lukewarm and so was my mood.' },
  { stars: 1, cause: 'fake-claim', drink: 'kuro-latte', fake: true, clue: 'This drink was not on the menu that week.', text: 'Terrible kuro latte. Go anywhere else.' },
  { stars: 3, cause: 'long-wait', drink: 'iced-matcha-latte', fake: false, clue: 'The till shows this order.', text: 'Nice cup, but I aged a year in that queue.' },
];
export function sampleReview(state: GameState, index: number, patch: Partial<Review> = {}): Review {
  const b = state.business;
  const sample = REVIEW_SAMPLES[index % REVIEW_SAMPLES.length];
  return {
    ...sample, id: newId(b, 'v'), week: Math.max(1, b.week - 1), branchId: homeBranch(b).id, author: randomName(makeRandom(b.nextId * 77)),
    originalStars: sample.stars, reply: null, replyResult: null, removed: false, viral: false, critic: false, ...patch,
  };
}

function fillOffice(state: GameState): void {
  const b = state.business;
  const home = homeBranch(b);
  const rand = makeRandom(state.seed + 5);
  b.reviews = [0, 1, 2, 3].map((i) => sampleReview(state, i));
  b.applicants = [0, 1, 2].map((i) => ({
    id: newId(b, 'a'), name: randomName(rand), look: staffLook(rand), skill: 0.4 + i * 0.15, speed: 0.5 + rand() * 0.3, wage: 435 + i * 25,
    note: ['Quick, a bit clumsy.', 'Worked at a bakery.', 'Calm with angry customers.'][i], expiresWeek: b.week + 2,
  }));
  b.inbox = [
    { id: newId(b, 'i'), kind: 'raise-request', title: `${home.staff[0].name} wants a raise`, body: 'A cafe nearby pays more. They ask for RM40 a week.', stake: 900, branchId: home.id, staffId: home.staff[0].id, district: null, defaultChoiceId: 'refuse', choices: [{ id: 'agree', label: 'Agree', detail: 'Wage +RM40 a week', cost: 40 }, { id: 'refuse', label: 'Refuse', detail: 'Morale drops', cost: 0 }] },
    { id: newId(b, 'i'), kind: 'bad-batch', title: 'A dull batch of matcha', body: 'The new tin looks yellow. The supplier offers 30% off.', stake: 700, branchId: home.id, staffId: null, district: null, defaultChoiceId: 'send-back', choices: [{ id: 'accept', label: 'Accept it', detail: 'Cheaper, lower quality', cost: 0 }, { id: 'send-back', label: 'Send it back', detail: 'A new tin comes next week', cost: 0 }] },
    { id: newId(b, 'i'), kind: 'street-festival', title: 'Street festival next week', body: 'The committee sells stall permits.', stake: 400, branchId: null, staffId: null, district: 1, defaultChoiceId: 'skip', choices: [{ id: 'join', label: 'Buy a permit', detail: 'More walk-ins', cost: 300 }, { id: 'skip', label: 'Skip it', detail: 'Normal trade', cost: 0 }] },
  ];
  b.events = [{ id: newId(b, 'e'), kind: 'roadworks', title: 'Roadworks in TTDI', detail: 'Fewer walk-ins this week.', startWeek: b.week, endWeek: b.week, branchId: null, district: 1, demand: 0.92 }];
  b.orders.push({ id: newId(b, 'o'), branchId: home.id, item: 'matcha-daily', qty: 1500, unitCost: STOCK['matcha-daily'].cost, supplier: 'dockside', placedWeek: b.week - 1, arrivesWeek: b.week + 1, emergency: false, late: true, qualityDelta: 0 });
  b.contracts = [{ supplier: 'morning-leaf', item: 'milk', unitPrice: 0.82, startWeek: b.week - 3, endWeek: b.week + 9, bulk: false }];
  home.staff[1].morale = 0.3;
  home.equipment[0].condition = 0.35;
  b.history = Array.from({ length: b.week - 1 }, (_, i) => ({ week: i + 1, sales: 9600 + i * 290, profit: 500 + Math.round(Math.sin(i * 1.3) * 860) + i * 150, cash: 17_000 + i * 1060, branches: b.branches.length, rating: 4.2 + (i % 5) * 0.06, quality: 0.7 + (i % 4) * 0.04 }));
  b.rating = 4.3;
  for (const x of b.branches) x.rating = 4.1 + ((x.site * 3) % 5) / 10;
  b.qualityHistory = [0.74, 0.8, 0.83];
  b.houseStandard = 0.79;
}
export function samplePnL(scale = 1): PnL {
  const p = { ...emptyPnL(), sales: 10_800, tips: 870, refunds: -100, ingredients: -2950, waste: -150, wages: -1385, rent: -3000, overheads: -1200, equipment: -140 };
  for (const key of Object.keys(p) as (keyof PnL)[]) p[key] = Math.round(p[key] * scale);
  return p;
}
function sampleReport(state: GameState): WeeklyReport {
  const b = state.business;
  const week = b.week - 1;
  const shift = createShiftState({ ...createSetup(state), week });
  const rows = b.branches.map((x) => {
    const pnl = samplePnL((x.site % 4 === 3 ? 0.4 : 1) * (1 + 0.5 * (x.district - 1)));
    if (x.site % 4 === 3) pnl.wages = Math.round(pnl.wages * 2.2);
    return {
      branchId: x.id, name: x.name, orders: 900, pnl, profit: pnlTotal(pnl), drinkQuality: x.drinkQuality, staffSkill: 0.6, rating: x.rating, ratingBefore: x.rating - 0.05,
      handMade: x.id === b.homeBranchId, biggestChange: { line: 'ingredients' as const, amount: -140, text: 'Milk was dearer.' }, note: 'Steady week.',
    };
  });
  const company = emptyPnL();
  for (const row of rows) for (const key of Object.keys(company) as (keyof PnL)[]) company[key] += row.pnl[key];
  company.tax = -Math.round(Math.max(0, pnlTotal(company)) * 0.2);
  const profit = pnlTotal(company);
  return {
    week, season: seasonOf(week), weather: 'rain', branches: rows, company, profit, cashBefore: b.cash - profit, cashAfter: b.cash, loanPayment: 0, capitalSpend: 0,
    ratingBefore: b.rating - 0.05, ratingAfter: b.rating, houseStandard: b.houseStandard, changes: [{ line: 'ingredients', amount: -140, text: 'Milk was dearer.' }, { line: 'sales', amount: 320, text: 'Warmer weather brought people out.' }],
    notes: ['Two people left because of the wait.', 'A lukewarm latte cost you a star.'], newReviewIds: b.reviews.map((r) => r.id), soldBranch: null, grandOpening: null,
    shift: { ...buildResult(shift), averageQuality: 0.83, averagePatience: 0.61, totals: { ...shift.totals, served: 8, walkedOut: 1, sales: 63, tips: 6.1 } },
  };
}
function busyShift(state: GameState, dialogue: boolean): ShiftState {
  const b = state.business;
  b.upgrades = ['second-tray', 'terrace', 'neon'];
  const rand = makeRandom(state.seed + 9);
  const s = createShiftState({ ...createSetup(state), missingRoles: ['wash'] });
  s.time = 70;
  s.hour = SHIFT.openHour + (s.time / SHIFT.seconds) * (SHIFT.closeHour - SHIFT.openHour);
  const person = (stage: CustomerStage, order: DrinkId, patch: Partial<Customer>): Customer => ({
    id: s.nextId++, name: randomName(rand), type: 'regular', look: randomLook(rand, s.setup.season), regularId: null, stage, resumeStage: null, stageTime: 1, stageLength: 0,
    slot: null, tableId: null, order, revealedSteps: RECIPES[order].steps.length, patience: 30, patienceMax: 45, expression: 'neutral', situation: null, servedQuality: null,
    remakes: 0, paid: 0, tip: 0, ...patch,
  });
  s.customers = [
    person('waiting', 'matcha-latte', { tableId: 0, patience: 34, expression: 'happy' }),
    person('waiting', 'usucha', { tableId: 3, type: 'tea-master', patience: 22 }),
    person('waiting', 'iced-matcha-latte', { tableId: 4, type: 'commuter', patience: 9, patienceMax: 33.75, expression: 'worried' }),
    person('arriving', 'usucha', { tableId: 5, type: 'tourist', stageTime: 1.5, stageLength: SHIFT.walkInSeconds }),
    person('seated', 'usucha', { tableId: 1, servedQuality: 0.9, paid: 6, tip: 1, expression: 'happy' }),
  ];
  for (const c of s.customers) s.tables[c.tableId!].customerId = c.id;
  s.tables[2].dirty = true;
  const latte = RECIPES['matcha-latte'].steps;
  const water = meterBand('water', []);
  s.trays[0].drink = {
    customerId: 1, drink: 'matcha-latte', steps: latte, stepIndex: 2, vessel: 'cup', added: [], waterTemp: null, quality: 0.95,
    results: [{ step: latte[0], score: 1, flaw: null }, { step: latte[1], score: 0.9, flaw: null }],
    meter: { kind: 'water', value: 0.4, bandLow: water.low, bandHigh: water.high, active: true },
  };
  const usucha = RECIPES.usucha.steps;
  s.trays[1].drink = {
    customerId: 2, drink: 'usucha', steps: usucha, stepIndex: 3, vessel: 'bowl', added: [], waterTemp: 81, quality: 1,
    results: usucha.slice(0, 3).map((step) => ({ step, score: 1, flaw: null })),
    meter: { kind: 'whisk', value: 0.5, bandLow: METERS.whisk.center - METERS.whisk.half, bandHigh: METERS.whisk.center + METERS.whisk.half, active: false },
  };
  s.kettle.temp = 79;
  s.cleanVessels = 2;
  s.chores = [{ id: 90, kind: 'wash-up', customerId: null, tableId: null, progress: 0.4, duration: SHIFT.choreSeconds, active: true }];
  s.totals = { served: 3, walkedOut: 1, turnedAway: 0, sentBack: 0, binned: 0, sales: 21, tips: 2.4, refunds: 0, compensation: 0 };
  if (dialogue) {
    Object.assign(s.customers[2], { stage: 'dialogue', resumeStage: 'waiting', situation: 'changes-order', expression: 'angry' });
    s.dialogue = {
      id: 91, customerId: 3, situation: 'changes-order', caseId: 'fixture', line: 'Actually, make that a hot one. You have not started, right?',
      facts: ['Ticket: iced matcha latte', 'Drink not started'],
      options: [{ id: 'switch', label: 'Switch the order' }, { id: 'persuade', label: 'Suggest the iced one' }, { id: 'refuse', label: 'Orders are final' }],
      outcomes: { switch: { line: 'Lovely.', effect: 'change-order', changeTo: 'matcha-latte' }, persuade: { line: 'Hm, fine.' }, refuse: { line: 'Wow.', stars: -1 } },
    };
  }
  return s;
}

export function makeFixture(name: FixtureName, seed = 1): GameState {
  const state = createGameState(seed, createBusinessState(seed));
  const b = state.business;
  const enrich = (week: number) => {
    atWeek(state, week);
    fillOffice(state);
  };
  const empire = (count: number, week: number, cash: number) => {
    growTo(state, count);
    b.cash = cash;
    enrich(week);
    b.branches.forEach((x, i) => {
      if (i % 9 === 4) Object.assign(x, { health: 'amber', healthReason: 'One role is empty.' });
      if (i % 17 === 8) Object.assign(x, { health: 'red', healthReason: 'Losing money.', lastProfit: -300 });
    });
  };
  switch (name) {
    case 'fresh': break;
    case 'title': state.phase = 'title'; break;
    case 'office-rich': b.cash = 14_250; enrich(8); b.reports = [sampleReport(state)]; break;
    case 'report': growTo(state, 3); enrich(9); b.reports = [sampleReport(state)]; state.phase = 'report'; break;
    case 'shift-busy': case 'shift-dialogue': case 'shift-night':
      enrich(8);
      state.phase = 'shift';
      state.view.camera = 'counter';
      state.shift = busyShift(state, name === 'shift-dialogue');
      if (name === 'shift-night') Object.assign(state.shift, { time: 165, hour: 19 });
      break;
    case 'district-full':
      empire(10, 16, 60_000);
      // What a player really owns by now.
      Object.assign(b, { courses: 2, upgrades: ['sieve', 'whisk'] });
      if (!b.recipes.includes('hojicha-latte')) b.recipes.push('hojicha-latte');
      b.layout = { floor: 'dark-oak', wall: 'black-brick', items: [...b.layout.items, { id: 'f-20', kind: 'table-two', col: 8, row: 7, rot: 0 }, { id: 'f-21', kind: 'booth-four', col: 5, row: 5, rot: 0 }, { id: 'f-22', kind: 'paper-lamp', col: 12, row: 6, rot: 0 }, { id: 'f-23', kind: 'bonsai', col: 0, row: 5, rot: 0 }] };
      restock(state);
      b.reports = [sampleReport(state)]; break;
    case 'empire-12': empire(12, 22, 48_000); break;
    case 'empire-99': empire(99, 60, 1_000_000); break;
    case 'empire-100': case 'ending':
      empire(100, 61, 250_000);
      if (name === 'ending') Object.assign(state, { phase: 'ending', view: { camera: 'flyover', selectedSite: null, ghost: null } });
      else b.endingSeen = true;
      break;
    case 'negative-cash': atWeek(state, 6); b.cash = -40_000; b.negativeWeeks = 1; break;
    case 'gameover': atWeek(state, 6); b.cash = -4000; b.negativeWeeks = 2; state.phase = 'gameover'; break;
    case 'dry': enrich(17); break;
    case 'rainy': enrich(30); break;
    case 'monsoon': enrich(43); break;
  }
  return state;
}
export const stockTotal = (state: GameState, item: StockId): number => homeBranch(state.business).stock[item].reduce((s, l) => s + l.qty, 0);
