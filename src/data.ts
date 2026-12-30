/** Every number and name fixed by the spec. Balance-only tuning belongs in src/sim/business/tuning.ts. */
import type {
  CustomerType, DrinkId, EquipmentKind, PayLevel, Policies, Recipe, RosterLevel, Season, SituationId, StaffRole, StockId, StockLevel,
  SupplierId, SystemId, UpgradeId, WeatherKind,
} from './contract';

export const SAVE_VERSION = 2;
export const CURRENCY = 'RM';
export const SAVE_KEY = 'kuro-matcha-save';
export const TICK = 1 / 60;
/** Weeks follow each other on their own. These are the pauses in between, in real seconds. */
export const AUTO = { officeSeconds: 6, reportSeconds: 18, /** There is a lot to read in the first reports. */ slowReports: 3, slowSeconds: 25 } as const;
export const SPEEDS = [1, 2, 4, 8] as const;

export const SHIFT = {
  seconds: 180, openHour: 8, closeHour: 20, sunsetHour: 17.5,
  baseCustomers: 9, minCustomers: 5, maxCustomers: 14,
  queueSlots: 4, patienceSeconds: 45, walkInSeconds: 3, walkOutSeconds: 3,
  /** Time an employee needs to take an order, clear a table or wash a load, before speed. */
  staffTaskSeconds: 3,
  choreSeconds: 2, vessels: 6, seatedSeconds: 48,
  /** With people waiting outside, somebody who finished gets up after this long. */
  politeSeconds: 16,
  patienceLowAt: 0.3,
} as const;
export const ORDERS_PER_CUSTOMER = 100;
/** Extra guests in the cafe on screen: per seat above or below `seats`, and for full ambience. */
export const ROOM = { seats: 6, perSeat: 0.05, most: 0.4, least: -0.3, ambience: 0.3 } as const;
export const TIP_JAR = { first: 10, step: 1, most: 16, cash: 140, profitShare: 0.02 } as const;

export const QUALITY = { sendBackBelow: 0.4, teaMasterSendBackBelow: 0.7, premiumBonus: 0.05, tipRate: 0.2 } as const;

/** Meters run 0..1. Inside center ± half the step scores 1, then falls in a straight line to 0 at `falloff` beyond the band. */
export const METERS = {
  sift: { center: 0.7, half: 0.07, perSecond: 0.45, falloff: 0.3 },
  water: { center: 0.75, half: 0.06, perSecond: 0.4, falloff: 0.3 },
  pour: { center: 0.75, half: 0.06, perSecond: 0.45, falloff: 0.3 },
  /** perStroke instead of perSecond. */
  whisk: { center: 0.8, half: 0.08, perStroke: 0.05, falloff: 0.35 },
} as const;
export const HOLD_MIN_COMMIT = 0.03;
export const WHISK = { settleSeconds: 0.8, maxStrokesPerSecond: 10 } as const;
/** Water scores fill × temperature. The temperature part falls to 0 at `tempFalloff` °C outside the good range. */
export const KETTLE = {
  start: 85, coolPerSecond: 0.5, room: 20, goodLow: 75, goodHigh: 85, tempFalloff: 10,
  reheatSeconds: 3, reheatTo: 85,
  /** Reheating a kettle that is already hot boils it. This is how water gets too hot. */
  boilsIfAbove: 82, boilTo: 95,
} as const;

export const RECIPES: Record<DrinkId, Recipe> = {
  usucha: {
    id: 'usucha', name: 'Usucha', price: 10, iced: false, unlockCost: 0, unlockWeek: 1,
    steps: [{ kind: 'vessel', item: 'bowl' }, { kind: 'sift', item: 'matcha' }, { kind: 'water' }, { kind: 'whisk' }],
  },
  'matcha-latte': {
    id: 'matcha-latte', name: 'Matcha latte', price: 12, iced: false, unlockCost: 0, unlockWeek: 1,
    steps: [{ kind: 'vessel', item: 'cup' }, { kind: 'sift', item: 'matcha' }, { kind: 'water' }, { kind: 'whisk' }, { kind: 'pour', item: 'milk' }],
  },
  'iced-matcha-latte': {
    id: 'iced-matcha-latte', name: 'Iced matcha latte', price: 13, iced: true, unlockCost: 0, unlockWeek: 2,
    steps: [{ kind: 'vessel', item: 'glass' }, { kind: 'sift', item: 'matcha' }, { kind: 'water' }, { kind: 'whisk' }, { kind: 'finish', item: 'ice' }, { kind: 'pour', item: 'milk' }],
  },
  'hojicha-latte': {
    id: 'hojicha-latte', name: 'Hojicha latte', price: 13, iced: false, unlockCost: 1700, unlockWeek: 1,
    steps: [{ kind: 'vessel', item: 'cup' }, { kind: 'sift', item: 'hojicha' }, { kind: 'water' }, { kind: 'whisk' }, { kind: 'pour', item: 'milk' }],
  },
  'strawberry-matcha': {
    id: 'strawberry-matcha', name: 'Strawberry matcha', price: 16, iced: true, unlockCost: 3400, unlockWeek: 1,
    steps: [{ kind: 'vessel', item: 'glass' }, { kind: 'pour', item: 'strawberry' }, { kind: 'finish', item: 'ice' }, { kind: 'pour', item: 'milk' }, { kind: 'sift', item: 'matcha' }, { kind: 'water' }, { kind: 'whisk' }],
  },
  'kuro-latte': {
    id: 'kuro-latte', name: 'Kuro latte', price: 18, iced: false, unlockCost: 5100, unlockWeek: 1,
    steps: [{ kind: 'vessel', item: 'cup' }, { kind: 'sift', item: 'matcha' }, { kind: 'water' }, { kind: 'whisk' }, { kind: 'pour', item: 'milk' }, { kind: 'finish', item: 'sesame' }],
  },
};
export const DRINK_IDS = Object.keys(RECIPES) as DrinkId[];
export const VESSELS = ['bowl', 'cup', 'glass'] as const;
export const FINISH_ITEMS = ['ice', 'sesame'] as const;

/** 'matcha' stands for whichever grade the policy uses. */
export const DRINK_STOCK: Record<DrinkId, (StockId | 'matcha')[]> = {
  usucha: ['matcha', 'packaging'],
  'matcha-latte': ['matcha', 'milk', 'packaging'],
  'iced-matcha-latte': ['matcha', 'milk', 'packaging'],
  'hojicha-latte': ['hojicha', 'milk', 'packaging'],
  'strawberry-matcha': ['matcha', 'milk', 'strawberry', 'packaging'],
  'kuro-latte': ['matcha', 'milk', 'sesame', 'packaging'],
};
/** cost is per order at district multiplier 1. shelfWeeks null = never expires. An order placed in week N arrives for the shift of week N + leadWeeks. */
export const STOCK: Record<StockId, { name: string; cost: number; leadWeeks: number; shelfWeeks: number | null }> = {
  'matcha-daily': { name: 'Matcha, daily grade', cost: 1.2, leadWeeks: 2, shelfWeeks: 8 },
  'matcha-premium': { name: 'Matcha, premium grade', cost: 2.1, leadWeeks: 2, shelfWeeks: 8 },
  hojicha: { name: 'Hojicha', cost: 1.4, leadWeeks: 2, shelfWeeks: 8 },
  milk: { name: 'Milk', cost: 0.85, leadWeeks: 0, shelfWeeks: 1 },
  strawberry: { name: 'Strawberries', cost: 1.7, leadWeeks: 0, shelfWeeks: 1 },
  sesame: { name: 'Black sesame', cost: 1, leadWeeks: 1, shelfWeeks: 12 },
  packaging: { name: 'Cups and packaging', cost: 0.7, leadWeeks: 1, shelfWeeks: null },
};
export const STOCK_IDS = Object.keys(STOCK) as StockId[];
export const EMERGENCY_PRICE = 2;
export const CONTRACT_WEEKS = 13;
export const CONTRACT_PRICE = { premium: 1.02, bulk: 0.92 } as const;
export const SUPPLIERS: Record<SupplierId, { name: string; blurb: string; price: number; reliability: number; quality: number }> = {
  'morning-leaf': { name: 'Morning Leaf Co.', blurb: 'Rarely late. Average leaf, fair price.', price: 1, reliability: 0.97, quality: 0 },
  dockside: { name: 'Dockside Wholesale', blurb: 'Cheapest in town, when the truck turns up.', price: 0.88, reliability: 0.85, quality: -0.03 },
  'green-hollow': { name: 'Green Hollow Growers', blurb: 'The best leaf. You pay for it.', price: 1.15, reliability: 0.94, quality: 0.03 },
};
export const SUPPLIER_IDS = Object.keys(SUPPLIERS) as SupplierId[];
export const WAREHOUSE = { minBranches: 10, ingredientDiscount: 0.1 } as const;

export const MONEY = {
  startCash: 17_000, loanMax: 17_000, loanRate: 0.12, loanWeeks: 26, taxRate: 0.2,
  /** Weekly ringgit, at district multiplier 1. KL market: pay is RM2,000 a month, rent RM13,000 a month for a ground-floor shop lot. */
  rent: 3000, overheads: 1200, wagePerPerson: (2000 * 12) / 52, trainingPerPerson: 100, managerPerBranch: 100,
  forcedSaleShare: 0.5, negativeWeeksAllowed: 2, profitableWeeksForSecondBranch: 2,
  normalRating: 4.2, startRating: 3.7, demandPerTenthStar: 0.025,
} as const;

/** What the price of a new cafe pays for. The deposit is the landlord's and utilities' share. */
export const BRANCH_CAPEX = { renovation: 0.5, deposit: 0.3, equipment: 0.2 } as const;

/** The company is worth its cash and this many weeks of profit, averaged over `smooth` weeks. Buying shares back costs `premium` times the price. */
export const INVESTOR = { slice: 0.1, most: 0.4, weeks: 26, history: 3, smooth: 5, premium: 1.25 } as const;
export const STAFF_PER_BRANCH = 3;
export const ROLES: StaffRole[] = ['till', 'floor', 'wash'];
export const ROLE_NAMES: Record<StaffRole, string> = { till: 'Orders', floor: 'Tables', wash: 'Washing up' };
export const PAY: Record<PayLevel, { name: string; factor: number }> = {
  below: { name: 'Below market', factor: 0.85 }, market: { name: 'Market rate', factor: 1 }, above: { name: 'Above market', factor: 1.15 },
};
export const STAFF_LEVELS = ['Junior', 'Senior', 'Team lead'] as const;
/** `fee` is times the current level and the district multiplier. */
export const PROMOTION = { fee: 900, wage: 1.15, skill: 0.12, speed: 0.1, morale: 0.2 } as const;
export const RAISE = { wage: 1.05, morale: 0.35, enough: 0.95 } as const;
export const ROSTER: Record<RosterLevel, { name: string; wageFactor: number }> = {
  lean: { name: 'Lean', wageFactor: 2 / 3 }, normal: { name: 'Normal', wageFactor: 1 }, full: { name: 'Full', wageFactor: 1.2 },
};
/** Only people below this morale can quit. */
export const QUIT_MORALE = 0.35;
export const SETTLE_WEEKS = 3;
/** Weeks of cover that auto-ordering keeps, on top of lead time. */
export const STOCK_COVER: Record<StockLevel, number> = { low: 0.5, normal: 1, deep: 2 };
export const EQUIPMENT: Record<EquipmentKind, { name: string; service: number; repair: number }> = {
  fridge: { name: 'Fridge', service: 210, repair: 1500 },
  kettle: { name: 'Water boiler', service: 140, repair: 860 },
  dishwasher: { name: 'Dishwasher', service: 170, repair: 1200 },
};

export const UPGRADES: Record<UpgradeId, { name: string; effect: string; cost: number }> = {
  whisk: { name: 'Bamboo whisk', effect: 'Whisking takes 30% less time', cost: 2600 },
  sieve: { name: 'Fine sieve', effect: 'Powder comes out right far more often', cost: 2600 },
  gooseneck: { name: 'Gooseneck kettle', effect: 'Water and milk come out right more often', cost: 4300 },
  insulated: { name: 'Insulated kettle', effect: 'Less waiting for hot water', cost: 3400 },
  'second-tray': { name: 'Second tray', effect: 'Almost no pause between drinks', cost: 7700 },
  terrace: { name: 'Terrace seats', effect: 'Patience +15%', cost: 6900 },
  neon: { name: 'Neon sign', effect: '100 more guests a week, plus a rooftop sign', cost: 6900 },
};
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];
/** gooseneck widens both water and pour bands. */
export const UPGRADE_EFFECTS = { whiskSpeed: 1.3, sieveBand: 1.4, gooseneckBand: 1.3, insulatedCooling: 0.5, terracePatience: 1.15, neonCustomers: 1 } as const;

/** The measured gain in drink quality of the tools that improve the drink itself. */
export const TOOL_LIFT: Partial<Record<UpgradeId, number>> = { sieve: 0.02, gooseneck: 0.02 };
/** Taken in order. The barista trains every branch, so the house standard follows. */
export const COURSES: { name: string; detail: string; cost: number }[] = [
  { name: 'Whisking basics', detail: 'Steadier hands on every pour', cost: 2100 },
  { name: 'Water and temperature', detail: 'Fewer drinks sent back', cost: 5100 },
  { name: 'Tea ceremony school', detail: 'Tea masters start to nod', cost: 12000 },
  { name: 'A season in Uji', detail: 'Drinks most cafes cannot match', cost: 25700 },
  { name: 'Master certificate', detail: 'As good as it gets', cost: 51400 },
];
/** Offers during the open week, in shift seconds. The team lets them go when nobody answers. */
export const CHANCES = { at: [48, 112], stay: 44, bigWeek: 4300 } as const;
/** `lift`: the measured gain in drink quality per course. The house standard shows it at once and the next shifts confirm it. */
export const BARISTA = { baseSkill: 0.35, perCourse: 0.09, lift: 0.045 } as const;
/** Bought in order for one district. Each brings guests to every cafe there. `price` is in cafes of that district. */
export const PERKS = [{ name: 'Delivery bikes', price: 1.8 }, { name: 'Loyalty cards', price: 2.6 }, { name: 'Lantern square', price: 3.6 }] as const;
export const PERK = { guests: 0.08, minCafes: 5 } as const;
/** One paid visit a week gets a struggling cafe back on its feet. */
export const HELP = { cost: 850, skill: 0.05, morale: 0.2, stars: 0.2 } as const;

export const EMPIRE = {
  goal: 100, districts: 10, sitesPerDistrict: 10, firstCost: 7000, costGrowth: 1.71, multiplierStep: 0.05, spendStep: 0.13,
  ramp: [0.95, 1, 1], grandOpeningQuality: 0.7, houseWeight: 0.6, skillWeight: 0.4, standardShifts: 3,
  /** Serving a smaller share of the guests than this lowers what a shift counts for. */
  fullShiftServed: 0.5,
  milestones: [1, 5, 10, 25, 50, 75, 100], maxInbox: 3,
} as const;
/** `accent` and `walls` give each district its own street palette. */
export const DISTRICTS: { id: number; name: string; blurb: string; accent: number; walls: number[] }[] = [
  { id: 1, name: 'TTDI', blurb: 'Terrace houses and a leafy park', accent: 0xc8553d, walls: [0xf0b93f, 0x6fb7a8, 0xef8f7a, 0x7fb2dc, 0xf3e6c4] },
  { id: 2, name: 'Desa ParkCity', blurb: 'Townhouses by the water', accent: 0x3f88a5, walls: [0x74b3cf, 0xf1ddb0, 0xe28a64, 0x8cc3ae, 0xf0bd6c] },
  { id: 3, name: 'Petaling Street', blurb: 'Old shophouses and red lanterns', accent: 0xd8432f, walls: [0xd8644a, 0xe7b75f, 0x5f9f92, 0xf0d9b0, 0xb9574a] },
  { id: 4, name: 'Petaling Jaya', blurb: 'Libraries, bikes and late essays', accent: 0x4b7f52, walls: [0xe2bd8c, 0x8fb67c, 0xd98a64, 0xf1e4c6, 0x86acc2] },
  { id: 5, name: 'Chow Kit', blurb: 'Stalls, produce and crowds', accent: 0xe0a030, walls: [0xf0a93a, 0xe0705a, 0x76ad62, 0xf3dca2, 0x5f9cb8] },
  { id: 6, name: 'Port Klang', blurb: 'Warehouses, cranes and sea air', accent: 0x2f6f9f, walls: [0x34566f, 0xa8442f, 0x8c969c, 0xd8d2c0, 0x3f7a74] },
  { id: 7, name: 'Bukit Bintang', blurb: 'Neon, shows and late crowds', accent: 0xb3365b, walls: [0xb5476a, 0xe0ad55, 0x6f5fa0, 0xd0654f, 0x4a7f9f] },
  { id: 8, name: 'Mont Kiara', blurb: 'Pastel fronts and garden condos', accent: 0xe58fa5, walls: [0xe3b8a5, 0xa9c3a2, 0xe6d6a8, 0x9db7c9, 0xc98f84] },
  { id: 9, name: 'KL Sentral', blurb: 'Arches, trains and commuters', accent: 0xe07b2c, walls: [0xcf6a4c, 0x7f95a5, 0xe0aa66, 0xd8d0be, 0x5f8a9c] },
  { id: 10, name: 'KLCC', blurb: 'Glass, steel and serious rent', accent: 0x5fc0c8, walls: [0x3d4c5c, 0x8fa3b0, 0xc8c2b4, 0x2d3640, 0x6a7f8c] },
];

export const WEEKS_PER_YEAR = 52;
export const WEEKS_PER_SEASON = 13;
export const SEASON_ORDER: Season[] = ['bloom', 'dry', 'rainy', 'monsoon'];
export const SEASONS: Record<Season, { name: string; demand: number; icedWeight: number; hotWeight: number; hojichaWeight: number; strawberryCost: number; qualityBonus: number }> = {
  bloom: { name: 'Blossom season', demand: 1, icedWeight: 1, hotWeight: 1, hojichaWeight: 1, strawberryCost: 0.6, qualityBonus: 0.03 },
  dry: { name: 'Dry season', demand: 1.08, icedWeight: 3, hotWeight: 1, hojichaWeight: 1, strawberryCost: 1, qualityBonus: 0 },
  rainy: { name: 'Rainy season', demand: 0.98, icedWeight: 0.8, hotWeight: 1, hojichaWeight: 2, strawberryCost: 1.2, qualityBonus: 0 },
  monsoon: { name: 'Monsoon', demand: 0.94, icedWeight: 0.5, hotWeight: 1.4, hojichaWeight: 1.3, strawberryCost: 2, qualityBonus: 0 },
};
export const WEATHER: Record<WeatherKind, { name: string; demand: number }> = {
  clear: { name: 'Clear', demand: 1 }, cloudy: { name: 'Cloudy', demand: 1 }, rain: { name: 'Rain', demand: 0.88 },
  heatwave: { name: 'Heatwave', demand: 1.05 }, storm: { name: 'Storm', demand: 0.85 },
};
export const CUSTOMER_TYPES: Record<CustomerType, { name: string; patience: number; tip: number; reviewChance: number; weight: number }> = {
  regular: { name: 'Regular', patience: 1, tip: 1, reviewChance: 1, weight: 0.4 },
  commuter: { name: 'Commuter', patience: 0.75, tip: 2, reviewChance: 1, weight: 0.3 },
  'tea-master': { name: 'Tea master', patience: 1, tip: 3, reviewChance: 1, weight: 0.1 },
  tourist: { name: 'Tourist', patience: 1, tip: 1, reviewChance: 1.8, weight: 0.2 },
};
export const REVIEWS = { app: 'Brickly Reviews', chance: 1 / 3, angryFactor: 2, difficultRate: 1 / 6 } as const;

/** week: unlocked when that week starts. branches: unlocked when you own that many. */
export const SYSTEM_UNLOCKS: { system: SystemId; name: string; week?: number; branches?: number }[] = [
  { system: 'core', name: 'Drinks, stock, rent and reviews', week: 1 },
  { system: 'difficult-customers', name: 'Difficult customers', week: 2 },
  { system: 'review-replies', name: 'Review replies', week: 2 },
  { system: 'hiring', name: 'Hiring, pay and rosters', week: 3 },
  { system: 'suppliers', name: 'Supplier choice', week: 5 },
  { system: 'contracts', name: 'Contracts', week: 5 },
  { system: 'equipment', name: 'Equipment wear', week: 5 },
  { system: 'policies', name: 'Company policies', branches: 2 },
  { system: 'district-managers', name: 'District managers', branches: 5 },
  { system: 'inspections', name: 'Inspections', branches: 5 },
  { system: 'warehouse', name: 'Central warehouse', branches: 10 },
  { system: 'bulk-contracts', name: 'Bulk contracts', branches: 10 },
  { system: 'rival', name: 'Rival chain', branches: 10 },
];
export const DEFAULT_POLICIES: Policies = {
  pay: 'market', training: false, roster: 'normal', stockLevel: 'normal', autoOrder: true, supplier: 'morning-leaf',
  matchaGrade: 'daily', reviewReply: 'apologise', autoHire: true, autoService: true,
};
export const RIVAL_NAME = 'Beanline';

/** Option ids each situation offers, in display order. Content writes the labels, facts and outcomes; every case of a situation uses exactly these ids. */
export const SITUATION_OPTIONS: Record<SituationId, readonly string[]> = {
  'sent-back': ['remake', 'refund', 'argue'],
  'not-my-order': ['remake', 'show-ticket', 'discount'],
  'changes-order': ['switch', 'persuade', 'refuse'],
  'demands-refund': ['refund', 'credit', 'refuse'],
  'threatens-review': ['give-in', 'listen', 'stand-firm'],
  'cuts-queue': ['allow', 'send-back'],
  'on-phone': ['wait', 'interrupt'],
  'camps-table': ['let-stay', 'offer-drink', 'ask-to-leave'],
  'free-drink': ['give', 'half-price', 'decline'],
  'shouts-at-staff': ['back-staff', 'apologise'],
  allergy: ['safe', 'not-safe', 'dont-know'],
};
