import type { Branch, BusinessState, CafeLayout, DistrictState, EquipmentKind, GameState, MinifigLook, ShiftSetup, Staff, StaffRole, StockId, StockLot } from '../../contract';
import {
  CURRENCY, CUSTOMER_TYPES, DEFAULT_POLICIES, DISTRICTS, DRINK_IDS, EMPIRE, EQUIPMENT, MONEY, ORDERS_PER_CUSTOMER, RECIPES, ROLES, SHIFT, STOCK, STOCK_IDS,
} from '../../data';
import { ambienceOf, defaultLayout } from '../../floor';
import { randomLook, randomName, staffLook } from '../../looks';
import { nextRandom } from '../../rng';
import {
  baristaSkill, branchCost, branchId, branchQuality, districtMultiplier, emptyCapex, homeBranch, matchaStockId, menuFor, missingRoles, orderWeight, ownedCapex, policiesFor,
  seasonOf, stockOnHand, wageFor, zeroStock,
} from '../../selectors';

type Counter = Pick<BusinessState, 'rng' | 'nextId'>;
export const newId = (b: Counter, prefix: string): string => `${prefix}-${b.nextId++}`;

export function createStaff(b: Counter, district: number, role: StaffRole, week: number, skill?: number): Staff {
  const rand = () => nextRandom(b);
  return {
    id: newId(b, 's'), name: randomName(rand), look: staffLook(rand), role,
    skill: skill ?? 0.5 + rand() * 0.2, speed: 0.5 + rand() * 0.3, morale: 0.7 + rand() * 0.1,
    wage: wageFor(district, DEFAULT_POLICIES), hiredWeek: week, settledWeek: week, absent: false,
  };
}
export const createLot = (qty: number, unitCost: number, week: number, expiresWeek: number | null): StockLot =>
  ({ qty, unitCost, qualityDelta: 0, supplier: 'morning-leaf', arrivedWeek: week, expiresWeek });
export const emptyLots = (): Record<StockId, StockLot[]> => Object.fromEntries(STOCK_IDS.map((id) => [id, []])) as unknown as Record<StockId, StockLot[]>;

/** Fully staffed and unstocked. Does not add itself to the state. */
export function createBranch(b: Counter, district: number, site: number, week: number, serial: number): Branch {
  const staff = ROLES.map((role) => createStaff(b, district, role, week));
  return {
    id: branchId(district, site), name: `${DISTRICTS[district - 1].name} ${site + 1}`, district, site, openedWeek: week, serial,
    cost: branchCost(district), status: 'open', closedUntilWeek: null, closedReason: null, staff, stock: emptyLots(),
    rating: MONEY.startRating, drinkQuality: branchQuality(0.7, 0.6), cleanliness: 0.9,
    equipment: (Object.keys(EQUIPMENT) as EquipmentKind[]).map((kind) => ({ kind, condition: 1, broken: false, lastServiceWeek: week })),
    health: 'green', healthReason: 'Doing well.', lastProfit: 0, rivalNearby: false, lastInspectionWeek: week,
  };
}
export function createDistricts(): DistrictState[] {
  return Array.from({ length: EMPIRE.districts }, (_, i) => ({ id: i + 1, status: i === 0 ? 'open' : 'locked', attempts: 0, manager: null, policyOverride: null }));
}
export const copyLayout = (layout: CafeLayout): CafeLayout => ({ ...layout, items: layout.items.map((i) => ({ ...i })) });
export const defaultAvatar = (): MinifigLook => ({
  skin: 0xf3c6a2, top: 0x1b1c1c, bottom: 0x232524, hair: 'bun', hairColor: 0x1c1714, hat: 'none', hatColor: 0x1b1c1c, apron: 0x6fa547, scarf: null, bag: null,
});
export function createBusinessState(seed: number): BusinessState {
  const b: BusinessState = {
    rng: seed | 0, nextId: 1, week: 1, cash: MONEY.startCash, loan: null, negativeWeeks: 0, profitableWeeks: 0,
    branches: [], homeBranchId: branchId(1, 0), districts: createDistricts(), houseStandard: 0.7, qualityHistory: [0.7, 0.7],
    policies: { ...DEFAULT_POLICIES }, currency: CURRENCY, systems: ['core'], recipes: ['usucha', 'matcha-latte'], courses: 0, upgrades: [], layout: defaultLayout(), avatar: defaultAvatar(), capex: { total: emptyCapex(), week: emptyCapex() }, contracts: [], orders: [], till: null, jar: { have: 0, filled: 0 },
    warehouse: false, market: Object.fromEntries(Object.keys(zeroStock()).map((id) => [id, 1])) as Record<StockId, number>,
    reviews: [], rating: MONEY.startRating, trust: 0.8, weather: 'clear', forecast: 'cloudy', events: [], inbox: [], applicants: [],
    regulars: [], repeatSituations: {}, rival: null, milestones: [1], endingSeen: false, reports: [], history: [], overrides: {},
  };
  const first = createBranch(b, 1, 0, 1, 1);
  // The founding cafe is established, so it skips the opening ramp.
  first.openedWeek = -1;
  first.cost = branchCost(1);
  first.stock['matcha-daily'] = [createLot(2200, STOCK['matcha-daily'].cost, 1, 9)];
  first.stock.packaging = [createLot(2200, STOCK.packaging.cost, 1, null)];
  // Milk keeps for one week, so "two weeks of stock" is one crate now and one already paid for.
  first.stock.milk = [createLot(1000, STOCK.milk.cost, 1, 2)];
  b.branches.push(first);
  b.capex.total = ownedCapex(b);
  b.orders.push({ id: newId(b, 'o'), branchId: first.id, item: 'milk', qty: 1000, unitCost: 0, supplier: 'morning-leaf', placedWeek: 1, arrivesWeek: 2, emergency: false, late: false, qualityDelta: 0 });
  const rand = () => nextRandom(b);
  for (let i = 0; i < 2; i++) b.regulars.push({ id: newId(b, 'r'), name: randomName(rand), look: randomLook(rand), favourite: i ? 'usucha' : 'matcha-latte', lastQuality: 0.75, visits: 3 });
  return b;
}
/** A neutral shift: base demand, no difficult customers. */
export function createSetup(state: GameState): ShiftSetup {
  const b = state.business;
  const branch = homeBranch(b);
  const season = seasonOf(b.week);
  const { menu, soldOut } = menuFor(b, branch);
  const multiplier = districtMultiplier(branch.district);
  const by = <K extends string, V>(keys: readonly K[], fn: (k: K) => V) => Object.fromEntries(keys.map((k) => [k, fn(k)])) as Record<K, V>;
  return {
    seed: Math.floor(nextRandom(b) * 2 ** 31), week: b.week, branchId: branch.id, district: branch.district, season, weather: b.weather,
    grandOpening: branch.status === 'pending', customerCount: SHIFT.baseCustomers, menu, soldOut,
    orderWeights: by(menu, (d) => orderWeight(d, season)),
    typeWeights: by(Object.keys(CUSTOMER_TYPES) as (keyof typeof CUSTOMER_TYPES)[], (t) => CUSTOMER_TYPES[t].weight),
    prices: by(DRINK_IDS, (d) => RECIPES[d].price * multiplier),
    stock: by(STOCK_IDS, (id) => stockOnHand(branch, id, b.week) / ORDERS_PER_CUSTOMER),
    matchaStock: matchaStockId(policiesFor(b, branch.district)), qualityBonus: 0, baristaSkill: baristaSkill(b), upgrades: [...b.upgrades],
    staff: branch.staff.filter((s) => !s.absent).map(({ id, name, role, skill, speed, morale, look }) => ({ id, name, role, skill, speed, morale, look })),
    missingRoles: missingRoles(branch), difficultRate: 0, regulars: b.regulars, startCleanliness: branch.cleanliness,
    layout: copyLayout(b.layout), ambience: ambienceOf(b.layout), avatar: { ...b.avatar },
    activeEvents: b.events.map((e) => e.kind), brokenEquipment: branch.equipment.filter((e) => e.broken).map((e) => e.kind), overrides: b.overrides,
  };
}
