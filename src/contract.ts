/**
 * The only shared vocabulary of the game. Types only; numbers live in data.ts and derived rules in selectors.ts.
 *
 * Conventions
 * - GameState is plain JSON: no classes, Maps, undefined-dependent logic or functions.
 * - Rates, scores, morale, skill, patience and conditions are 0..1. Stars are 1..5.
 * - Shift money is PER CUP. Business money is PER WEEK. One on-screen customer is 100 orders
 *   (ORDERS_PER_CUSTOMER), so the business side multiplies shift money by 100.
 * - Stock in ShiftSetup/ShiftState/ShiftResult is in on-screen PORTIONS (1 portion = 100 servings).
 *   Stock in BusinessState is in SERVINGS (1 serving = 1 order).
 * - `week` is 1-based and names the week about to be played or being played.
 */
import type * as THREE from 'three';

// ───────────────────────── ids ─────────────────────────
export type Phase = 'title' | 'office' | 'shift' | 'report' | 'ending' | 'gameover';
export type Season = 'bloom' | 'dry' | 'rainy' | 'monsoon';
export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'heatwave' | 'storm';
export type DrinkId = 'usucha' | 'matcha-latte' | 'iced-matcha-latte' | 'hojicha-latte' | 'strawberry-matcha' | 'kuro-latte';
export type VesselId = 'bowl' | 'cup' | 'glass';
export type FinishItemId = 'ice' | 'sesame';
export type PourItemId = 'milk' | 'strawberry';
export type PowderId = 'matcha' | 'hojicha';
export type StockId = 'matcha-daily' | 'matcha-premium' | 'hojicha' | 'milk' | 'strawberry' | 'sesame' | 'packaging';
export type UpgradeId = 'whisk' | 'sieve' | 'gooseneck' | 'insulated' | 'second-tray' | 'terrace' | 'neon';
export type SupplierId = 'morning-leaf' | 'dockside' | 'green-hollow';
export type SystemId =
  | 'core' | 'difficult-customers' | 'review-replies' | 'hiring' | 'suppliers' | 'contracts' | 'equipment'
  | 'policies' | 'district-managers' | 'inspections' | 'warehouse' | 'bulk-contracts' | 'rival';
export type ChanceKind = 'tour' | 'film' | 'meeting' | 'music' | 'birthday' | 'break' | 'wedding' | 'school' | 'painter' | 'market' | 'runner' | 'chef' | 'gran' | 'dog';
export type StaffRole = 'till' | 'floor' | 'wash';
export type EquipmentKind = 'fridge' | 'kettle' | 'dishwasher';
export type PayLevel = 'below' | 'market' | 'above';
export type RosterLevel = 'lean' | 'normal' | 'full';
export type StockLevel = 'low' | 'normal' | 'deep';
export type CustomerType = 'regular' | 'commuter' | 'tea-master' | 'tourist';
export type SituationId =
  | 'sent-back' | 'not-my-order' | 'changes-order' | 'demands-refund' | 'threatens-review' | 'cuts-queue'
  | 'on-phone' | 'camps-table' | 'free-drink' | 'shouts-at-staff' | 'allergy';
export type ReviewReply = 'apologise' | 'refund' | 'report' | 'argue' | 'ignore';
export type ViewId = 'street' | 'counter' | 'map' | 'flyover';

// ───────────────────────── the room (rules in floor.ts) ─────────────────────────
export type StationId = 'sink' | 'shelf' | 'powder' | 'kettle' | 'whisk' | 'pour' | 'finish' | 'bin';
export type FurnitureKind =
  | 'table-one' | 'table-two' | 'booth-four' | 'bamboo-pot' | 'bonsai' | 'stone-lantern' | 'paper-lamp' | 'tea-shelf'
  | 'zen-garden' | 'koi-tank' | 'record-player' | 'cat-tree';
export type FloorId = 'charcoal' | 'sage' | 'sand' | 'dark-oak' | 'checker' | 'tatami';
export type WallId = 'black-brick' | 'navy-brick' | 'plum-brick' | 'forest-brick' | 'slat-wood' | 'matcha-tile' | 'moss-wall';
export interface GridCell { col: number; row: number }
/** col and row are the smallest cell of the turned footprint. rot is in quarter turns. */
export interface PlacedItem { id: string; kind: FurnitureKind; col: number; row: number; rot: 0 | 1 | 2 | 3; /** 1 to FURNITURE_LEVELS. Missing means 1. */ level?: number }
/** One house design, used at every branch the player works. */
export interface CafeLayout { items: PlacedItem[]; floor: FloorId; wall: WallId }

/** What a drink got wrong. Each maps to a review cause of the same name. */
export type FlawId =
  | 'wrong-vessel' | 'weak' | 'lumpy' | 'watery' | 'too-little-water' | 'lukewarm' | 'scalded'
  | 'thin-foam' | 'over-whisked' | 'too-little-pour' | 'too-much-pour' | 'missing-item' | 'wrong-item';
export type ReviewCause =
  | FlawId | 'great-drink' | 'good-drink' | 'friendly' | 'fast' | 'long-wait' | 'walked-out' | 'queue-full' | 'rude-reply'
  | 'out-of-stock' | 'dirty-table' | 'no-seat' | 'wrong-order' | 'allergy-scare' | 'queue-jumping' | 'refused-refund'
  | 'stale-stock' | 'broken-equipment' | 'short-staffed' | 'poor-drink' | 'fake-claim';

// ───────────────────────── appearance ─────────────────────────
export type HairStyle = 'bald' | 'short' | 'side-part' | 'long' | 'bun' | 'ponytail' | 'curly';
export type HatStyle = 'none' | 'cap' | 'beanie' | 'sunhat' | 'tudung';
export type Expression = 'happy' | 'neutral' | 'worried' | 'angry';
export type FigurePose = 'idle' | 'walk' | 'wave' | 'angry' | 'sit' | 'hold' | 'phone' | 'work';
/** Colours are 0xRRGGBB. A null accessory is absent. */
export interface MinifigLook {
  skin: number; top: number; bottom: number;
  hair: HairStyle; hairColor: number;
  hat: HatStyle; hatColor: number;
  apron: number | null; scarf: number | null; bag: number | null;
}

// ───────────────────────── recipes ─────────────────────────
export type RecipeStep =
  | { kind: 'vessel'; item: VesselId }
  | { kind: 'sift'; item: PowderId }
  | { kind: 'water' }
  | { kind: 'whisk' }
  | { kind: 'pour'; item: PourItemId }
  | { kind: 'finish'; item: FinishItemId };
export type StepKind = RecipeStep['kind'];
export interface Recipe {
  id: DrinkId; name: string; price: number; steps: RecipeStep[]; iced: boolean;
  /** 0 with unlockWeek 1 means owned at the start. */
  unlockCost: number; unlockWeek: number;
}

// ───────────────────────── shift state (owner: src/sim/shift) ─────────────────────────
/** Everything a shift needs, built by BusinessSim.prepareShift. Never changes during the shift. */
export interface ShiftSetup {
  /** 0..1. Bought with courses. */
  baristaSkill: number;
  seed: number; week: number; branchId: string; district: number; season: Season; weather: WeatherKind;
  grandOpening: boolean;
  /** Includes demand, opening ramp and the neon sign, already rounded and clamped. */
  customerCount: number;
  /** Unlocked drinks that have stock now. May be empty. */
  menu: DrinkId[];
  /** Unlocked drinks with no stock now, for the menu board. */
  soldOut: DrinkId[];
  /** Relative order chance per drink, seasonal weights included. */
  orderWeights: Partial<Record<DrinkId, number>>;
  typeWeights: Record<CustomerType, number>;
  /** Per cup, district multiplier included. */
  prices: Record<DrinkId, number>;
  stock: Record<StockId, number>;
  matchaStock: 'matcha-daily' | 'matcha-premium';
  /** Added to final drink quality, then clamped to 1. Premium matcha, harvest and bad batches. */
  qualityBonus: number;
  upgrades: UpgradeId[];
  staff: ShiftStaff[];
  /** Roles nobody covers. Each one turns its automatic work into chores for the player. */
  missingRoles: StaffRole[];
  /** Chance that a customer is difficult. 0 in week 1. */
  difficultRate: number;
  regulars: RegularMemory[];
  startCleanliness: number;
  layout: CafeLayout;
  /** 0..100. The sim turns it into extra patience with DECOR.patienceBonus. */
  ambience: number;
  avatar: MinifigLook;
  activeEvents: EventKind[];
  brokenEquipment: EquipmentKind[];
  overrides: TestOverrides;
}
export interface ShiftStaff { id: string; name: string; role: StaffRole; skill: number; speed: number; morale: number; look: MinifigLook }
export interface RegularMemory { id: string; name: string; look: MinifigLook; favourite: DrinkId; lastQuality: number; visits: number }

/**
 * queueing : every seat is taken, so waiting outside in DOOR_QUEUE[slot], patience running at half speed
 * arriving : walking to the reserved seat tableId, patience frozen
 * ordering : seated, patience running, order not taken yet
 * waiting  : seated, ticket is open, patience running
 * dialogue : owns the open dialogue; own patience is frozen, everybody else's keeps running
 * seated   : served, drinking at tables[tableId]
 * leaving  : walking out
 * gone     : removed at the end of the tick that sets it
 */
export type CustomerStage = 'queueing' | 'arriving' | 'ordering' | 'waiting' | 'dialogue' | 'seated' | 'leaving' | 'gone';
export interface Customer {
  id: number; name: string; type: CustomerType; look: MinifigLook; regularId: string | null;
  stage: CustomerStage;
  /** Stage to return to when the dialogue closes. */
  resumeStage: CustomerStage | null;
  /** Seconds in the current stage, and its planned length (0 = open-ended). World code interpolates walks with stageTime / stageLength. */
  stageTime: number; stageLength: number;
  /** Index in DOOR_QUEUE while queueing, else null. */
  slot: number | null;
  /** The seat, reserved from `arriving` until the guest leaves. Index in seatsOf(setup.layout). */
  tableId: number | null;
  order: DrinkId;
  /** How many recipe steps the ticket shows. Below the total only for phone orders and slow tourists. */
  revealedSteps: number;
  /** Seconds left and total, terrace and commuter modifiers included. */
  patience: number; patienceMax: number;
  expression: Expression;
  situation: SituationId | null;
  servedQuality: number | null;
  /** Times a drink was sent back. */
  remakes: number;
  paid: number; tip: number;
}
export interface ArrivalPlan { at: number; customer: Customer }

export interface DrinkStepResult { step: RecipeStep; score: number; flaw: FlawId | null }
export interface Meter {
  kind: 'sift' | 'water' | 'whisk' | 'pour';
  /** 0..1 fill. Above 1 cannot happen; overfill is above bandHigh. */
  value: number;
  /** Full score inside [bandLow, bandHigh], upgrades included. */
  bandLow: number; bandHigh: number;
  active: boolean;
}
export interface Tray {
  index: number;
  /** null = empty tray. */
  drink: DrinkInProgress | null;
}
export interface DrinkInProgress {
  customerId: number; drink: DrinkId; steps: RecipeStep[];
  /** Equals steps.length when complete. */
  stepIndex: number;
  results: DrinkStepResult[];
  vessel: VesselId | null;
  /** Finish items actually added, for the props. */
  added: FinishItemId[];
  /** Present on sift, water, whisk and pour steps. */
  meter: Meter | null;
  /** Mean kettle temperature while pouring water, or null. */
  waterTemp: number | null;
  /** Average of results so far, missing steps not counted. */
  quality: number;
}
export interface Kettle { temp: number; heating: boolean; heatLeft: number; heatTarget: number }
/** One chair. id is the index in seatsOf(setup.layout). */
export interface Table { id: number; customerId: number | null; dirty: boolean }
/** take-order: subject is a customer. clear-table: subject is a table. wash-up: subject is null. */
export interface Chore { id: number; kind: 'take-order' | 'clear-table' | 'wash-up'; customerId: number | null; tableId: number | null; progress: number; duration: number; active: boolean }

export interface DialogueOption { id: string; label: string }
export interface Dialogue {
  id: number; customerId: number; situation: SituationId; caseId: string;
  line: string;
  /** Evidence the player can check. Always shown. */
  facts: string[];
  options: DialogueOption[];
  /** For the sim only. UI must never reveal it. */
  outcomes: Record<string, DialogueOutcome>;
}
/** Effects of one reply. Omitted fields mean no effect. Money is per cup; negative costs the player. */
export interface DialogueOutcome {
  /** What the customer says back, shown as a toast. */
  line: string;
  money?: number;
  /** Pays back this customer's full payment. */
  refundPaid?: boolean;
  /** Added to patience as a fraction of patienceMax. */
  patienceSelf?: number; patienceOthers?: number;
  /** Added to the average staff morale of this branch after the shift. */
  morale?: number;
  /** Added to the stars of this customer's review. */
  stars?: number;
  /** Forces a review with this cause. */
  reviewCause?: ReviewCause;
  /** Multiplies the review chance. An influencer uses a high value. */
  reviewReach?: number;
  /** remake: tray resets for the same order. change-order: order becomes changeTo and the drink restarts. leave: walks out without paying. */
  effect?: 'none' | 'remake' | 'change-order' | 'leave' | 'move-to-back' | 'free-table' | 'serve-free';
  changeTo?: DrinkId;
  /** Raises the chance of the same situation next weeks. */
  invitesRepeat?: boolean;
}

/** What the player does on arrival. The newest order replaces an older one. */
export type PlayerErrand =
  | { kind: 'station'; station: StationId; then: ShiftAction | null }
  | { kind: 'seat'; tableId: number; then: ShiftAction | null }
  | { kind: 'floor' };
export interface Player {
  x: number; z: number; heading: number;
  /** Points still to walk, next first. Empty when standing. */
  path: { x: number; z: number }[];
  errand: PlayerErrand | null;
  /** Set only while standing at it. */
  station: StationId | null;
  /** Tray index in hand. A started drink travels with the player. */
  carrying: number | null;
}
export interface ShiftState {
  player: Player;
  /** closing: past the duration, no new arrivals, queue finishes. done: result is set. */
  status: 'running' | 'closing' | 'done';
  setup: ShiftSetup;
  rng: number;
  nextId: number;
  /** Seconds since opening, and the same as an hour of day (8..20). */
  time: number; hour: number;
  arrivals: ArrivalPlan[];
  customers: Customer[];
  tables: Table[];
  /** 1 or 2 entries. */
  trays: Tray[];
  activeTray: number;
  /** Space or the mouse button is down. */
  holding: boolean;
  kettle: Kettle;
  /** Portions left. */
  stock: Record<StockId, number>;
  /** Clean vessels on the shelf. A drink cannot start at 0. */
  cleanVessels: number;
  chores: Chore[];
  dialogue: Dialogue | null;
  cleanliness: number;
  totals: ShiftTotals;
  drinks: DrinkRecord[];
  experiences: CustomerExperience[];
  result: ShiftResult | null;
}
export interface ShiftTotals {
  served: number; walkedOut: number; turnedAway: number; sentBack: number; binned: number;
  sales: number; tips: number; refunds: number; compensation: number;
}
export interface DrinkRecord { drink: DrinkId; quality: number; flaws: FlawId[]; customerId: number }
export interface CustomerExperience {
  customerId: number; name: string; type: CustomerType; regularId: string | null; look: MinifigLook;
  drink: DrinkId; outcome: 'served' | 'walked-out' | 'turned-away' | 'refunded' | 'left-angry';
  quality: number | null; flaws: FlawId[];
  /** Patience left when served, 0..1. */
  patienceLeft: number;
  angry: boolean;
  /** Extra causes from dialogues, dirty tables and missing items. Worst first. */
  causes: ReviewCause[];
  starsDelta: number; reviewReach: number; forcedCause: ReviewCause | null;
  invitesRepeat: SituationId | null;
}
/** The only thing a shift hands back to the business side. */
export interface ShiftResult {
  week: number; branchId: string; grandOpening: boolean;
  totals: ShiftTotals;
  /** Average over drinks handed over, 0 when none. */
  averageQuality: number;
  /** Average patience left at serving, 0..1. */
  averagePatience: number;
  cleanliness: number;
  /** Portions used, binned drinks included. */
  stockUsed: Record<StockId, number>;
  drinks: DrinkRecord[];
  experiences: CustomerExperience[];
  moraleDelta: number;
}

// ───────────────────────── business state (owner: src/sim/business) ─────────────────────────
export interface BusinessState {
  rng: number; nextId: number;
  week: number;
  cash: number;
  loan: Loan | null;
  /** Consecutive weeks closed below zero cash. Resets to 0 after a forced sale. */
  negativeWeeks: number;
  /** Total weeks closed with a profit. The second branch needs 2. */
  profitableWeeks: number;
  branches: Branch[];
  /** The branch you work next shift. */
  homeBranchId: string;
  /** Chosen while the doors were open. The head barista goes there when the week closes. */
  nextHomeId?: string;
  districts: DistrictState[];
  /** Mean of qualityHistory. */
  houseStandard: number;
  /** Last 3 shifts, newest last. */
  qualityHistory: number[];
  policies: Policies;
  /** A save without it is from before ringgit and is converted on load. */
  currency: string;
  systems: SystemId[];
  recipes: DrinkId[];
  /** Barista courses paid for so far. */
  courses: number;
  upgrades: UpgradeId[];
  layout: CafeLayout;
  /** The player's own figure. */
  avatar: MinifigLook;
  contracts: SupplyContract[];
  /** Investments, minus money back from sales. `week` is the open week only. */
  capex: { total: Capex; week: Capex };
  /** Bills that came on top of the week's costs. They join the next week, so cash only falls when the boss buys something. */
  owed?: number;
  /** Open week only. `paid` is already in `cash` before the week closes, `due` is what the week will cost, `share` the part of each sale that is kept,
   * `covered` what the costs already got, `kept` the rest, `others` what the other cafes hand over. */
  till: { paid: number; sales: number; rated: number[]; visits: number; due: number; share: number; covered: number; kept: number; others: number; chances: number; greeted: number[]; handed: number; known: number; /** Shift time at which the jar became full. */ jarSince?: number } | null;
  /** Somebody at the door with an offer. Gone when the shift clock reaches `until`. */
  chance?: { kind: ChanceKind; until: number } | null;
  /** What an investor owns, and what they were paid so far. */
  investor?: { share: number; paid: number };
  /** Stars from guests. A full jar pays out. */
  jar: { have: number; filled: number };
  /** The furniture bought last, until something else happens to it. */
  lastBought?: { itemId: string; week: number } | null;
  orders: PurchaseOrder[];
  /** Turns true on its own at 10 branches. */
  warehouse: boolean;
  /** Spot price multiplier per item, about 0.7..2. */
  market: Record<StockId, number>;
  reviews: Review[];
  /** Company rating, 1..5. Order-weighted mean of the branch ratings. */
  rating: number;
  /** 0..1. Falls with ignored complaints and wrong fake reports. */
  trust: number;
  weather: WeatherKind;
  /** For next week. May be wrong. */
  forecast: WeatherKind;
  events: ActiveEvent[];
  /** At most 3. */
  inbox: InboxItem[];
  applicants: Applicant[];
  regulars: RegularMemory[];
  repeatSituations: Partial<Record<SituationId, number>>;
  rival: Rival | null;
  milestones: number[];
  endingSeen: boolean;
  /** Last 8 full reports, newest last. */
  reports: WeeklyReport[];
  /** Every week, newest last. */
  history: WeekSummary[];
  overrides: TestOverrides;
}
export interface Loan { principal: number; balance: number; weeklyPayment: number; weeksLeft: number }
export interface Branch {
  /** `b-<district>-<site>` */
  id: string; name: string;
  /** 1..10 and 0..9. */
  district: number; site: number;
  openedWeek: number;
  /** Order of purchase. The highest is the newest. */
  serial: number;
  cost: number;
  /** pending: grand opening not passed yet, closed unless you work there. */
  status: 'open' | 'pending' | 'closed';
  closedUntilWeek: number | null;
  closedReason: string | null;
  staff: Staff[];
  stock: Record<StockId, StockLot[]>;
  rating: number;
  drinkQuality: number;
  cleanliness: number;
  equipment: Equipment[];
  health: 'green' | 'amber' | 'red';
  healthReason: string;
  helpedWeek?: number;
  /** How this cafe was decorated when it was last on screen. */
  style?: { floor: FloorId; wall: WallId };
  lastProfit: number;
  /** Rival chain cafe nearby. */
  rivalNearby: boolean;
  lastInspectionWeek: number;
}
export interface DistrictState {
  id: number;
  /** locked: earlier district not full. available: first site can be bought. pending: grand opening owed. open: all sites for sale. */
  status: 'locked' | 'available' | 'pending' | 'open';
  attempts: number;
  manager: string | null;
  policyOverride: Partial<Policies> | null;
  /** Upgrades for the whole district, bought in order. */
  perks?: number;
}
export interface Staff {
  /** The last week they came with a request. */
  askedWeek?: number;
  id: string; name: string; look: MinifigLook; role: StaffRole;
  skill: number; speed: number; morale: number;
  /** Per week. */
  wage: number;
  hiredWeek: number;
  /** Below full effect until this week. */
  settledWeek: number;
  absent: boolean;
  /** 1 to 3. Absent = 1. */
  level?: number;
}
export interface Applicant { id: string; name: string; look: MinifigLook; skill: number; speed: number; wage: number; note: string; expiresWeek: number }
export interface Policies {
  pay: PayLevel; training: boolean; roster: RosterLevel;
  stockLevel: StockLevel; autoOrder: boolean; supplier: SupplierId; matchaGrade: 'daily' | 'premium';
  reviewReply: ReviewReply; autoHire: boolean; autoService: boolean;
}
export interface StockLot { qty: number; unitCost: number; qualityDelta: number; supplier: SupplierId; arrivedWeek: number; /** First week it can no longer be used. */ expiresWeek: number | null }
export interface PurchaseOrder {
  id: string; branchId: string; item: StockId; qty: number; unitCost: number; supplier: SupplierId;
  placedWeek: number; arrivesWeek: number; emergency: boolean; late: boolean; qualityDelta: number;
}
export interface SupplyContract { supplier: SupplierId; item: StockId; unitPrice: number; startWeek: number; endWeek: number; bulk: boolean }
export interface Equipment { kind: EquipmentKind; condition: number; broken: boolean; lastServiceWeek: number }
export interface Rival { name: string; strength: number; cafes: { district: number; site: number }[] }

export interface Review {
  id: string; week: number; branchId: string; author: string; stars: number; originalStars: number;
  cause: ReviewCause; drink: DrinkId | null; text: string;
  /** For the sim only. UI must never reveal it; it shows `clue`. */
  fake: boolean;
  /** Checkable hint, for example "No order that day matches this drink." */
  clue: string;
  reply: ReviewReply | null;
  /** What happened after the reply. */
  replyResult: string | null;
  removed: boolean; viral: boolean; critic: boolean;
}
export type EventKind =
  | 'late-shipment' | 'poor-harvest' | 'price-spike' | 'bad-batch' | 'fridge-failure' | 'equipment-failure'
  | 'no-show' | 'raise-request' | 'poaching' | 'staff-conflict' | 'star-employee' | 'resignation'
  | 'street-festival' | 'roadworks' | 'transport-strike' | 'office-opening' | 'heatwave' | 'flood-delay' | 'holiday-rush'
  | 'viral-review' | 'food-critic' | 'fake-reviews' | 'inspection-failed' | 'inspection-passed' | 'rival-opens' | 'rival-price-cut'
  | 'review-dispute';
export interface ActiveEvent {
  id: string; kind: EventKind; title: string; detail: string;
  startWeek: number; endWeek: number;
  /** null = company-wide. */
  branchId: string | null; district: number | null;
  demand: number;
}
export interface InboxItem {
  id: string; kind: EventKind; title: string; body: string;
  /** Ringgit at stake. Decides which 3 are shown. */
  stake: number;
  branchId: string | null; staffId: string | null; district: number | null;
  choices: InboxChoice[];
  /** Used when the week starts without an answer. */
  defaultChoiceId: string;
}
export interface InboxChoice { id: string; label: string; detail: string; cost: number }

/** Signed ringgit per week: income positive, costs negative, so profit is the sum. */
export interface PnL {
  sales: number; tips: number; refunds: number; ingredients: number; waste: number; wages: number; training: number;
  rent: number; overheads: number; equipment: number; managers: number; events: number; interest: number; tax: number;
}
export type PnLLine = keyof PnL;
/** What one-off spending went into. Weekly rent and repairs are costs, not investments. */
export type CapexLine = 'renovation' | 'deposit' | 'equipment' | 'menu' | 'decor';
export type Capex = Record<CapexLine, number>;
export interface ChangeReason { line: PnLLine; amount: number; text: string }
export interface BranchReport {
  branchId: string; name: string; orders: number; pnl: PnL; profit: number;
  drinkQuality: number; staffSkill: number; rating: number; ratingBefore: number;
  handMade: boolean; biggestChange: ChangeReason | null; note: string;
}
export interface WeeklyReport {
  week: number; season: Season; weather: WeatherKind;
  branches: BranchReport[];
  /** Tax and loan interest appear only here. */
  company: PnL; profit: number;
  cashBefore: number; cashAfter: number; loanPayment: number; capitalSpend: number;
  /** Paid to the investor out of the profit. */
  dividend?: number;
  /** Cash on screen when the doors closed, and after everything was settled. */
  cashShown?: { before: number; after: number };
  /** From the cash at the start of the week to the cash now. `stock`: goods used that were paid for earlier, minus goods and bills paid for later. The steps add up. */
  cashSteps?: { start: number; profit: number; stock: number; spent: number; loan: number; investor: number; raised: number; end: number };
  ratingBefore: number; ratingAfter: number;
  /** The house standard used for every branch row. It already includes this week's shift. */
  houseStandard: number;
  changes: ChangeReason[];
  /** Plain statements of what went wrong or right, worst first. */
  notes: string[];
  newReviewIds: string[];
  soldBranch: string | null;
  grandOpening: 'passed' | 'failed' | null;
  shift: ShiftResult;
}
export interface WeekSummary { week: number; sales: number; profit: number; cash: number; branches: number; rating: number; quality: number; /** Absent for weeks closed before investments were tracked. */ capex?: number }

/** Set only by tests. An absent field means normal play. */
export interface TestOverrides {
  /** Replaces the generated arrivals. */
  customers?: ForcedCustomer[];
  /** Picks this case from content when a situation opens. */
  caseId?: string;
  reviewChance?: number;
  /** 1 makes every person who can quit (morale below QUIT_MORALE) quit. */
  quitChance?: number;
  /** 1 makes every order due next week slip once, by exactly one week. */
  lateChance?: number;
  /** The barista stands still, so a test can work the bar step by step. */
  manualBar?: boolean;
  /** 0 stops random events. */
  /** Midday offers stay away while `eventChance` is 0, unless this is set. */
  chances?: boolean;
  eventChance?: number;
}
export interface ForcedCustomer { type?: CustomerType; drink?: DrinkId; situation?: SituationId | null; at?: number }

// ───────────────────────── root ─────────────────────────
/** itemId is set when moving an item that is already placed. */
/** kind null = only the chosen floor tile. */
export interface DecorGhost { kind: FurnitureKind | null; col: number; row: number; rot: PlacedItem['rot']; valid: boolean; itemId: string | null }
export interface Settings { muted: boolean; speed: number }
export interface GameState {
  version: number; seed: number;
  /** Owner: business sim, except title which main sets at boot. */
  phase: Phase;
  /** Owner: main. */
  clock: { tick: number; paused: boolean; speed: number };
  /** Owner: main. */
  settings: Settings;
  /** Owner: main. Seconds until the next week opens or the report closes. It waits while held, and while a request is open. */
  auto: { left: number; held: boolean; /** The office UI has a menu or a choice open, so the week neither opens nor closes. */ busy?: boolean };
  /** Owner: main. For the title screen and notices. `notice` is shown by the shell, not by UI modules. */
  boot: { hasSave: boolean; canSave: boolean; notice: string | null };
  /** Owner: main. `selectedSite` is for the map highlight. */
  view: { camera: ViewId; selectedSite: { district: number; site: number; closeUp?: boolean } | null; ghost: DecorGhost | null; /** Lights up under the pointer in the room. */ hover?: PickId | null; portrait?: boolean };
  /** Owner: shift sim. null outside the shift phase. */
  shift: ShiftState | null;
  /** Owner: business sim. */
  business: BusinessState;
}

// ───────────────────────── actions ─────────────────────────
/**
 * Every action below that belongs to a station or a guest makes the player walk there first and takes effect on arrival.
 * It returns ok when the walk starts. When a step finishes, the player walks to the station of the next step without being asked.
 * A finished drink is served and paid by itself, so there is no serve action. startTicket goes to the shelf at once; replies need no walk.
 */
export type ShiftAction =
  /** Click on free floor. Refused while a dialogue is open. */
  | { type: 'shift/walkTo'; cell: GridCell }
  /** Starts the order on `tray`, else on the active tray if empty, else on any empty tray. */
  | { type: 'shift/startTicket'; customerId: number; tray?: number }
  | { type: 'shift/selectTray'; tray: number }
  | { type: 'shift/switchTray' }
  /** Vessel step and finish step only. */
  | { type: 'shift/selectItem'; item: VesselId | FinishItemId }
  /** Fills the meter of a sift, water or pour step while down. Release commits the step if value > HOLD_MIN_COMMIT. */
  | { type: 'shift/hold'; down: boolean }
  /** One part of a sweep. Credit per direction is capped at 1 stroke until `dir` flips. The step commits after WHISK.settleSeconds without a stroke. */
  | { type: 'shift/whisk'; dir: -1 | 1; amount: number }
  | { type: 'shift/reheat' }
  | { type: 'shift/bin'; tray?: number }
  | { type: 'shift/reply'; dialogueId: number; optionId: string }
  /** One click starts it; it finishes on its own after `duration`. One chore at a time. */
  | { type: 'shift/chore'; choreId: number };

export type BusinessAction =
  /** Costs FURNITURE[kind].cost. Refused with layoutProblem's text. */
  | { type: 'office/placeItem'; kind: FurnitureKind; col: number; row: number; rot: PlacedItem['rot'] }
  /** Free. */
  | { type: 'office/moveItem'; itemId: string; col: number; row: number; rot: PlacedItem['rot'] }
  /** Pays back DECOR.resale of the cost. */
  | { type: 'office/sellItem'; itemId: string }
  | { type: 'office/setFloor'; floor: FloorId }
  | { type: 'office/setWall'; wall: WallId }
  | { type: 'office/setAvatar'; look: MinifigLook }
  | { type: 'office/startShift' }
  | { type: 'office/chooseBranch'; branchId: string }
  | { type: 'office/buyUpgrade'; upgrade: UpgradeId }
  | { type: 'office/sellUpgrade'; upgrade: UpgradeId }
  | { type: 'office/buyRecipe'; drink: DrinkId }
  /** The next course in COURSES. */
  | { type: 'office/buyCourse' }
  /** The first site in an available district opens as pending and becomes homeBranchId. */
  | { type: 'office/buyBranch'; district: number; site: number }
  /** The team visits a struggling cafe: cover, practice and a clean-up. */
  | { type: 'office/helpBranch'; branchId: string }
  | { type: 'office/takeChance'; choice: number }
  | { type: 'office/buyPerk'; district: number }
  /** The boss waves at a guest. One star each. */
  | { type: 'office/greet'; customerId: number }
  | { type: 'office/openJar' }
  /** Finer wood and a rug: more ambience on the same spot. */
  | { type: 'office/upgradeItem'; itemId: string }
  /** Takes back the piece bought last, for the full price. */
  | { type: 'office/returnItem'; itemId: string }
  | { type: 'office/sellBranch'; branchId: string }
  | { type: 'office/takeLoan'; amount: number }
  | { type: 'office/repayLoan' }
  /** One slice of the company for cash now. */
  | { type: 'office/sellShares' }
  | { type: 'office/buyBackShares' }
  | { type: 'office/hire'; applicantId: string; branchId: string; role: StaffRole }
  | { type: 'office/fire'; branchId: string; staffId: string }
  /** One-off fee, higher wage, more skill. */
  | { type: 'office/promote'; branchId: string; staffId: string }
  /** Higher wage, better morale. */
  | { type: 'office/raise'; branchId: string; staffId: string }
  /** district null = company-wide. A null patch with a district clears the override. */
  | { type: 'office/setPolicy'; district: number | null; patch: Partial<Policies> | null }
  | { type: 'office/hireManager'; district: number }
  | { type: 'office/fireManager'; district: number }
  | { type: 'office/orderStock'; branchId: string; item: StockId; qty: number; supplier: SupplierId; emergency: boolean }
  | { type: 'office/signContract'; supplier: SupplierId; item: StockId; bulk: boolean }
  | { type: 'office/serviceEquipment'; branchId: string; kind: EquipmentKind }
  | { type: 'office/repairEquipment'; branchId: string; kind: EquipmentKind }
  | { type: 'office/replyReview'; reviewId: string; reply: ReviewReply }
  | { type: 'office/resolveInbox'; itemId: string; choiceId: string }
  /** report -> office */
  | { type: 'office/closeReport' }
  /** ending -> office */
  | { type: 'office/continueAfterEnding' };

/** Handled by main.ts. */
export type ShellAction =
  /** Preview while decorating. null clears it. */
  | { type: 'shell/setGhost'; ghost: DecorGhost | null }
  | { type: 'shell/setHover'; id: PickId | null }
  | { type: 'shell/setBusy'; busy: boolean }
  /** The room camera moves in on the head barista. */
  | { type: 'shell/setPortrait'; on: boolean }
  | { type: 'shell/newGame' }
  | { type: 'shell/continue' }
  | { type: 'shell/setPaused'; paused: boolean }
  | { type: 'shell/setMuted'; muted: boolean }
  | { type: 'shell/setSpeed'; speed: number }
  /** Also starts the countdown again, so nothing moves on under the boss's hands. */
  | { type: 'shell/setAuto'; held: boolean }
  | { type: 'shell/setCamera'; camera: ViewId }
  | { type: 'shell/selectSite'; district: number; site: number; closeUp?: boolean }
  | { type: 'shell/clearSite' };
export type Action = ShiftAction | BusinessAction | ShellAction;
/** `reason` is a short sentence the UI can show. */
export type ActionResult = { ok: true } | { ok: false; reason: string };

// ───────────────────────── events ─────────────────────────
export type GameEvent =
  // shift sim (shiftStarted comes from main, after create)
  | { type: 'shiftStarted'; week: number; branchId: string }
  | { type: 'customerArrived'; customerId: number }
  | { type: 'customerTurnedAway'; customerId: number }
  | { type: 'orderTaken'; customerId: number }
  | { type: 'ticketStarted'; customerId: number; tray: number }
  | { type: 'holdStarted'; kind: Meter['kind']; tray: number }
  | { type: 'holdEnded'; kind: Meter['kind']; tray: number }
  | { type: 'whiskStroke'; tray: number; value: number }
  | { type: 'stepFinished'; tray: number; step: RecipeStep; score: number; flaw: FlawId | null }
  | { type: 'drinkFinished'; tray: number; quality: number }
  | { type: 'drinkBinned'; tray: number }
  | { type: 'kettleHeating' }
  | { type: 'kettleReady' }
  | { type: 'drinkServed'; customerId: number; quality: number; paid: number; tip: number }
  | { type: 'drinkSentBack'; customerId: number; quality: number }
  | { type: 'patienceLow'; customerId: number }
  | { type: 'customerLeft'; customerId: number; reason: 'happy' | 'impatient' | 'angry' | 'refunded' }
  | { type: 'dialogueOpened'; customerId: number; situation: SituationId }
  | { type: 'dialogueClosed'; customerId: number; situation: SituationId; optionId: string; line: string; money: number }
  | { type: 'choreAdded'; choreId: number; kind: Chore['kind'] }
  | { type: 'choreDone'; choreId: number; kind: Chore['kind'] }
  | { type: 'itemOut'; item: StockId }
  | { type: 'shiftClosing' }
  | { type: 'shiftDone' }
  // business sim
  | { type: 'purchase'; what: 'upgrade' | 'course' | 'furniture' | 'surface' | 'recipe' | 'branch' | 'stock' | 'service' | 'manager' | 'help' | 'perk' | 'raise'; id: string; cost: number }
  /** The sales of this week have paid for all its costs. */
  | { type: 'costsCovered'; amount: number }
  | { type: 'guestRated'; customerId: number; stars: number }
  /** `cafes`: how many cafes sent this together. */
  | { type: 'branchTill'; branchId: string; amount: number; cafes: number }
  | { type: 'greeted'; customerId: number }
  | { type: 'chanceTaken'; kind: ChanceKind; choice: number }
  | { type: 'tipJar'; cash: number }
  | { type: 'jarFull' }
  | { type: 'furnitureSold'; id: string; cash: number }
  | { type: 'furnitureUpgraded'; id: string; level: number }
  /** A promotion or a raise. */
  | { type: 'staffCheered'; branchId: string; role: StaffRole; big: boolean }
  | { type: 'branchOpened'; branchId: string; count: number }
  | { type: 'branchSold'; branchId: string; forced: boolean; refund: number }
  | { type: 'grandOpening'; district: number; passed: boolean; quality: number }
  | { type: 'districtUnlocked'; district: number }
  | { type: 'milestone'; branches: number }
  | { type: 'systemUnlocked'; system: SystemId }
  | { type: 'staffHired'; staffId: string; branchId: string }
  | { type: 'staffQuit'; staffId: string; name: string; branchId: string; why: string }
  | { type: 'stockArrived'; branchId: string; item: StockId; qty: number }
  | { type: 'stockLate'; branchId: string; item: StockId }
  | { type: 'reviewPosted'; reviewId: string }
  | { type: 'reviewReplied'; reviewId: string; reply: ReviewReply; good: boolean }
  | { type: 'newsEvent'; kind: EventKind; title: string }
  | { type: 'weekClosed'; week: number; profit: number }
  | { type: 'ending' }
  | { type: 'gameOver' }
  // main
  /** A save or fixture replaced the whole state. Drop every cached id, figure and element. */
  | { type: 'stateReplaced' }
  | { type: 'phaseChanged'; from: Phase; to: Phase }
  | { type: 'cameraChanged'; to: ViewId }
  | { type: 'actionRejected'; action: Action['type']; reason: string }
  | { type: 'saved' }
  | { type: 'saveFailed' };
export type Emit = (event: GameEvent) => void;

// ───────────────────────── sim modules: no DOM, no Three.js, no Date or Math.random ─────────────────────────
/** src/sim/shift/index.ts must export `const shiftSim: ShiftSim`. Functions mutate the state they receive. */
export interface ShiftSim {
  /** Generates every arrival up front, so `arrivals` is the full guest list of the shift. Same setup, same shift. */
  create(setup: ShiftSetup): ShiftState;
  act(shift: ShiftState, action: ShiftAction, emit: Emit): ActionResult;
  /** Takes over what the boss changed in the room. Chairs in use, and pieces whose removal would renumber the chairs, wait for closing. */
  relayout(shift: ShiftState, layout: CafeLayout): void;
  /** dt is always TICK. When it sets status 'done' it must also set result and emit shiftDone. */
  tick(shift: ShiftState, dt: number, emit: Emit): void;
}
/** src/sim/business/index.ts must export `const businessSim: BusinessSim`. Functions mutate the state they receive. */
export interface BusinessSim {
  createInitialState(seed: number): BusinessState;
  act(state: GameState, action: Exclude<BusinessAction, { type: 'office/startShift' }>, emit: Emit): ActionResult;
  /** Applies unanswered inbox defaults, then describes the shift. main then creates the shift and sets phase 'shift'. */
  prepareShift(state: GameState, emit: Emit): ShiftSetup;
  /** Pays the week's bills when the doors open. */
  /** `advance`: deliveries already paid this morning. They join the week's costs instead of draining the cash. */
  openTill(b: BusinessState, homeId: string, advance?: number): void;
  /** Runs after every shift tick: takings, stars and the other branches. */
  runTill(b: BusinessState, shift: ShiftState, emit: Emit): void;
  closeTill(b: BusinessState): void;
  /**
   * Closes the week: house standard, all branches, supply, labor, reviews, cash, loan, forced sale, events and next inbox.
   * Pushes a WeeklyReport, advances `week`, sets phase to 'report' or 'gameover'.
   */
  finishShift(state: GameState, result: ShiftResult, emit: Emit): void;
}

/** src/content/index.ts must export `const content: Content`. Pure. `roll` is 0..1 and picks the variant. */
export interface Content {
  situation(id: SituationId, ctx: SituationContext, roll: number, caseId?: string): SituationCase;
  reviewText(cause: ReviewCause, ctx: ReviewContext, roll: number): string;
  reviewClue(fake: boolean, ctx: ReviewContext, roll: number): string;
  replyResult(reply: ReviewReply, good: boolean, roll: number): string;
  event(kind: EventKind, ctx: EventContext, roll: number): { title: string; body: string };
  /** Display name for a review author. */
  author(roll: number): string;
}
export interface SituationContext {
  customerName: string; customerType: CustomerType; order: DrinkId; price: number;
  /** null before a drink was served. */
  quality: number | null; flaws: FlawId[];
  menu: DrinkId[]; staffName: string | null;
}
/** Option ids and their order come from SITUATION_OPTIONS in data.ts. `outcomes` has one entry per option. */
export interface SituationCase { id: string; line: string; facts: string[]; options: DialogueOption[]; outcomes: Record<string, DialogueOutcome> }
export interface ReviewContext { drink: DrinkId | null; branchName: string; stars: number; season: Season }
export interface EventContext { branchName: string | null; staffName: string | null; item: StockId | null; amount: number | null; season: Season }

// ───────────────────────── presentation modules ─────────────────────────
/** Derived once per frame by src/view.ts, so every module agrees on light and season. */
export interface WorldView {
  camera: ViewId;
  /** 0..24. */
  hour: number;
  /** 0 day .. 1 full night. Lamps and windows follow this. */
  night: number;
  /** 0 sunrise .. 1 sunset, clamped. */
  sun: number;
  season: Season; weather: WeatherKind;
  /** District of the home branch. */
  district: number;
  /** Seconds of real time since boot, frozen while paused. For idle animation. */
  time: number;
  /** ?test or a slow device: skip heavy extras. */
  lowDetail: boolean;
}
export interface CameraAnchor {
  position: THREE.Vector3; target: THREE.Vector3; fov: number;
  /** Screen height kept sharp (0 bottom..1 top) and blur amount 0..1. */
  tilt: { focus: number; blur: number };
}
/**
 * Click ids. Put one on `object.userData.pick`, or an array on `userData.picks` for an InstancedMesh (index = instanceId).
 * An ancestor's id also works.
 */
export type PickId =
  | `customer:${number}` | `chore:${number}` | `table:${number}` | `tray:${number}`
  | `item:${VesselId | FinishItemId}` | 'kettle' | 'whisk' | 'bin' | `powder:${PowderId}` | `pour:${PourItemId}`
  | `station:${StationId}` | `cell:${number}:${number}` | `furniture:${string}` | 'player' | `staff:${StaffRole}`
  | `district:${number}`
  /** The extra hand of a full roster, the menu board on the wall and the fridge under the bar. */
  | 'helper' | 'board' | 'fridge' | 'parcel'
  | `site:${number}:${number}` | `branch:${string}`;
export interface WorldContext { renderer: THREE.WebGLRenderer; lowDetail: boolean }
/**
 * city exports `createCity`, map `createMap`, cafe `createCafe`, each a `(ctx: WorldContext) => WorldModule`.
 * Build everything into `group` in the factory. Never change GameState.
 */
export interface WorldModule {
  group: THREE.Group;
  /** city must supply 'street'. cafe must supply 'counter', which is the tilted view into the open room. map must supply 'map' and 'flyover'. */
  anchors: Partial<Record<ViewId, CameraAnchor>>;
  update(state: Readonly<GameState>, view: WorldView, dt: number): void;
  onEvent(event: GameEvent, state: Readonly<GameState>): void;
  /** World position for a HUD label such as a ticket above a head. */
  getPoint?(id: PickId): THREE.Vector3 | null;
  dispose(): void;
}
export interface ScreenPoint { x: number; y: number; visible: boolean }
export interface UiContext {
  /** Fixed full-window layer with pointer-events none. Set pointer-events auto on your own panels. */
  root: HTMLElement;
  dispatch(action: Action): ActionResult;
  /** CSS pixels. null when no such object exists. */
  project(id: PickId): ScreenPoint | null;
  /** Slides the picture left and up by this many pixels, so nothing on top hides what matters. Returns the slide on screen right now. */
  pan(x: number, y: number): { x: number; y: number };
  testMode: boolean;
}
/** shift UI exports `createShiftUi`, office UI `createOfficeUi`, each `() => UiModule`. */
export interface UiModule {
  mount(ctx: UiContext): void;
  /** Called every rendered frame in every phase. Show or hide by state.phase and only touch the DOM when a value changed. */
  update(state: Readonly<GameState>, view: WorldView, dt: number): void;
  onEvent(event: GameEvent, state: Readonly<GameState>): void;
  /** A 3D object was pressed, released or hovered. 'up' has the id of the object pressed. A hover of null means nothing. */
  onPick(id: PickId | null, kind: 'down' | 'up' | 'hover', state: Readonly<GameState>): void;
  dispose(): void;
}
/** src/audio/index.ts exports `createAudio: () => AudioModule`. */
export interface AudioModule {
  /** Called on the first user gesture. Create the AudioContext here, not earlier. */
  unlock(): void;
  update(state: Readonly<GameState>, view: WorldView, dt: number): void;
  onEvent(event: GameEvent, state: Readonly<GameState>): void;
  dispose(): void;
}
