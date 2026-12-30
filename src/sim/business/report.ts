/** Plain-language reasons for the weekly report. */
import type { BranchReport, BusinessState, ChangeReason, PnL, PnLLine, ShiftResult } from '../../contract';
import { ORDERS_PER_CUSTOMER, SEASONS, WEATHER } from '../../data';
import { calendar, clamp, formatMoney, pnlTotal, seasonOf } from '../../selectors';
import type { DemandFactors } from './books';
import type { BranchWeek } from './week';

const NORMAL: DemandFactors = { rating: 1, season: 1, weather: 1, ramp: 1, events: 1, rival: 1, room: 1, menu: 1, stock: 1, staff: 1 };
/** The demand factor that moved most, in the direction sales moved. */
function salesReason(b: BusinessState, row: BranchReport, now: DemandFactors | undefined, before: DemandFactors | undefined, up: boolean, ordersBefore?: number): string {
  if (!now) return row.orders ? 'Sales changed.' : 'It was closed.';
  const old = before ?? NORMAL;
  const moved = (Object.keys(now) as (keyof DemandFactors)[]).map((key) => ({ key, by: Math.log(Math.max(0.01, now[key]) / Math.max(0.01, old[key])) })).filter((x) => x.by > 0 === up).sort((x, y) => Math.abs(y.by) - Math.abs(x.by))[0];
  if (ordersBefore !== undefined && row.orders > 0 && (up ? row.orders <= ordersBefore : row.orders >= ordersBefore)) return up ? 'Guests chose dearer drinks.' : 'Guests chose cheaper drinks.';
  if (!moved || Math.abs(moved.by) < 0.015) return up ? (row.handMade ? 'You served more people.' : 'More people came by.') : row.handMade ? 'You served fewer people.' : 'Fewer people came by.';
  const { season, weekOfSeason } = calendar(b.week);
  const event = b.events.find((e) => e.demand !== 1 && (e.demand > 1) === up && (e.branchId === null || e.branchId === row.branchId))?.title;
  switch (moved.key) {
    case 'rating': return up ? 'A better rating brought people in.' : 'A lower rating kept people away.';
    case 'season': return season === 'monsoon' && weekOfSeason >= 2 && weekOfSeason <= 5 ? 'The holiday rush.' : season === 'monsoon' && weekOfSeason >= 6 ? 'January is quiet.' : `${SEASONS[season].name} trade.`;
    case 'weather': return up ? 'The weather got better.' : `${WEATHER[b.weather].name} kept people at home.`;
    case 'ramp': return 'A new branch is finding its customers.';
    case 'events': return event ? `${event.replace(/[.!]$/, '')}.` : up ? 'Local events helped.' : 'The boost from last week ended.';
    case 'rival': return up ? 'The rival lost interest.' : 'The rival next door took customers.';
    case 'room': return up ? row.handMade ? 'More seats and a nicer room.' : b.districts[Number(row.branchId.split('-')[1]) - 1]?.perks ? 'The district upgrade.' : 'More guests.' : 'Fewer seats, fewer guests.';
    case 'menu': return up ? 'The menu suits more people.' : 'A dearer menu brings fewer people, who spend more.';
    case 'stock': return up ? 'Everything was in stock again.' : 'Drinks were sold out.';
    case 'staff': return up ? 'The team was complete.' : row.handMade ? 'People gave up waiting.' : 'There were not enough hands.';
  }
}
function lineReason(line: PnLLine, up: boolean, sales: string): string {
  switch (line) {
    case 'sales': return sales;
    case 'tips': return up ? 'Happy guests left tips.' : 'Tips were lower.';
    case 'refunds': return up ? 'Fewer refunds.' : 'More refunds and free drinks.';
    case 'ingredients': return up ? 'Less spent on ingredients.' : 'Ingredients cost more.';
    case 'waste': return up ? 'Less stock was thrown away.' : 'Expired or spoiled stock was thrown away.';
    case 'wages': return up ? 'A smaller wage bill.' : 'A bigger wage bill.';
    case 'training': return up ? 'Less spent on training and hiring.' : 'Training and hiring.';
    case 'rent': return up ? 'Less rent.' : 'More rent.';
    case 'overheads': return up ? 'Lower bills.' : 'Higher bills for power, water and cards.';
    case 'equipment': return up ? 'No big repairs this week.' : 'Machines needed work.';
    case 'managers': return up ? 'Fewer managers.' : 'District managers.';
    case 'events': return up ? 'No one-off costs this week.' : 'One-off costs from decisions.';
    case 'interest': return up ? 'Less interest.' : 'Loan interest.';
    case 'tax': return up ? 'Less tax.' : 'More profit means more tax.';
  }
}
function differences(now: PnL, before: PnL, sales: (up: boolean) => string): ChangeReason[] {
  return (Object.keys(now) as PnLLine[]).map((line) => ({ line, amount: Math.round(now[line] - before[line]) })).filter((x) => Math.abs(x.amount) >= 20)
    .sort((x, y) => Math.abs(y.amount) - Math.abs(x.amount)).map((x) => ({ ...x, text: lineReason(x.line, x.amount > 0, sales(x.amount > 0)) }));
}
const BASE: PnL = { sales: 10_800, tips: 0, refunds: 0, ingredients: -3150, waste: 0, wages: -1385, training: 0, rent: -3000, overheads: -1200, equipment: 0, managers: 0, events: 0, interest: 0, tax: 0 };

const NORMAL_ORDERS = 900;

/** Cost lines that only follow sales are not a cause, so sales or an odd cost wins. */
export function explainBranch(b: BusinessState, row: BranchReport, before: BranchReport | undefined, now: DemandFactors | undefined, old: DemandFactors | undefined): void {
  if (!before) return;
  row.biggestChange = differences(row.pnl, before.pnl, (up) => salesReason(b, row, now, old, up, before.orders)).find((c) => c.line !== 'ingredients') ?? null;
}
export function explainCompany(b: BusinessState, company: PnL, before: PnL | undefined, rows: BranchReport[], rowsBefore: BranchReport[] | undefined, bought: number, factors: Record<string, DemandFactors>, old: Record<string, DemandFactors>): ChangeReason[] {
  const first = !before;
  const sales = (up: boolean) => {
    if (bought > 0 && up) return bought === 1 ? 'A new branch opened.' : `${bought} new branches opened.`;
    const moved = rows.filter((r) => factors[r.branchId]).sort((x, y) => Math.abs(y.biggestChange?.amount ?? 0) - Math.abs(x.biggestChange?.amount ?? 0)).find((r) => r.biggestChange?.line === 'sales' && r.biggestChange.amount > 0 === up) ?? rows[0];
    return moved ? salesReason(b, moved, factors[moved.branchId], old[moved.branchId], up, first ? NORMAL_ORDERS : rowsBefore?.find((x) => x.branchId === moved.branchId)?.orders) : 'Sales changed.';
  };
  const list = differences(company, before ?? BASE, sales).filter((c) => !first || !['rent', 'overheads', 'wages'].includes(c.line));
  const [ingredients, others] = [list.filter((c) => c.line === 'ingredients'), list.filter((c) => c.line !== 'ingredients')];
  const isNew = (r: BranchReport) => !rowsBefore?.some((x) => x.branchId === r.branchId), added = first ? [] : rows.filter(isNew);
  const oldHome = rowsBefore?.find((r) => r.handMade), left = oldHome && rows.find((r) => r.branchId === oldHome.branchId && !r.handMade);
  if (added.length || left) {
    const was = (r: BranchReport) => rowsBefore!.find((x) => x.branchId === r.branchId)!, kept = rows.filter((r) => !isNew(r));
    const fresh = Math.round(added.reduce((n, r) => n + r.profit, 0)), tax = Math.round(company.tax - before!.tax), missed = left ? Math.round(left.profit - was(left).profit) : 0;
    const rest = Math.round(pnlTotal(company) - pnlTotal(before!)) - fresh - tax - missed, others = kept.filter((r) => r !== left);
    const list: ChangeReason[] = [
      { line: 'sales', amount: fresh, text: added.length === 1 ? `Profit of ${added[0].name}.` : `Profit of ${added.length} new cafes.` },
      { line: 'sales', amount: missed, text: left ? (missed < 0 ? `${left.name} misses your head barista.` : `${left.name} does fine alone.`) : '' },
      { line: 'sales', amount: rest, text: others.length === 1 ? `${others[0].name}. ${others[0].biggestChange && others[0].biggestChange.amount > 0 === rest > 0 && Math.abs(others[0].biggestChange.amount) > Math.abs(rest) * 0.6 ? others[0].biggestChange.text : ''}`.trim() : 'Your other cafes.' },
      { line: 'tax', amount: tax, text: tax < 0 ? 'More profit means more tax.' : 'Less tax.' },
    ];
    return list.filter((c) => c.amount !== 0);
  }
  if (first) return [{ line: 'sales' as const, amount: Math.round(company.sales + company.tips), text: 'Everything your guests paid.' }, { line: 'wages' as const, amount: Math.round(company.wages + company.rent + company.overheads), text: 'The team and the room.' }, ...ingredients.map((c) => ({ ...c, amount: Math.round(company.ingredients + company.waste), text: 'Milk, leaf and cups.' }))];
  return [...others, ...ingredients].slice(0, 5);
}

/** Worst first. */
export function writeNotes(b: BusinessState, result: ShiftResult, weeks: BranchWeek[], staffNotes: string[]): string[] {
  const bad: string[] = [], good: string[] = [];
  const { totals } = result;
  const people = (n: number) => `${(n * ORDERS_PER_CUSTOMER).toLocaleString('en-US')} guests`;
  const outOf = result.experiences.filter((e) => e.causes.includes('out-of-stock')).length;
  if (totals.walkedOut > 0) bad.push(`${people(totals.walkedOut)} left your cafe without a drink.`);
  if (totals.turnedAway > 0) bad.push(`${people(totals.turnedAway)} found every seat taken and walked on.`);
  if (outOf > 0) bad.push(`${people(outOf)} wanted something you had run out of.`);
  if (totals.sentBack > 0) bad.push(`${(totals.sentBack * ORDERS_PER_CUSTOMER).toLocaleString('en-US')} drinks were sent back.`);
  const flaws = new Map<string, number>();
  for (const d of result.drinks) for (const f of d.flaws) flaws.set(f, (flaws.get(f) ?? 0) + 1);
  const worst = [...flaws].sort((x, y) => y[1] - x[1])[0];
  if (worst) bad.push(`The bar's most common mistake: ${worst[0].replaceAll('-', ' ')}, ${worst[1] === 1 ? 'once' : `${worst[1]} times`}.`);
  bad.push(...staffNotes.slice(0, 3));
  if (staffNotes.length > 3) bad.push(`${staffNotes.length - 3} more people quit.`);
  const losing = weeks.filter((w) => w.row.profit < 0 && w.branch.status === 'open');
  if (losing.length) bad.push(losing.length === 1 ? `${losing[0].branch.name} lost money.` : `${losing.length} branches lost money. ${losing.sort((x, y) => x.row.profit - y.row.profit)[0].branch.name} was the worst.`);
  const dry = weeks.filter((w) => !w.row.handMade && w.lostShare > 0.1);
  if (dry.length) bad.push(dry.length === 1 ? `${dry[0].branch.name} ran out of stock.` : `${dry.length} branches ran out of stock.`);
  const binned = -weeks.reduce((s, w) => s + w.row.pnl.waste, 0);
  if (binned > 250) bad.push(`The team threw away stock worth ${formatMoney(Math.round(binned))}.`);
  if (totals.served > 0 && result.averageQuality >= 0.9) good.push(`Your drinks averaged ${Math.round(result.averageQuality * 100)}%. The whole company copies you.`);
  if (totals.served > 0 && !totals.walkedOut && !totals.turnedAway) good.push('Nobody left your cafe without a drink.');
  if (seasonOf(b.week + 1) !== seasonOf(b.week)) good.push(`${SEASONS[seasonOf(b.week + 1)].name} starts next week.`);
  return [...bad, ...good];
}
export function branchNote(w: BranchWeek): string {
  const { row, branch } = w;
  if (row.handMade) return row.orders ? 'Run by your head barista.' : 'Your head barista served nobody.';
  if (row.note) return row.note;
  if (w.lostShare > 0.1) return 'Some drinks were sold out.';
  if (branch.staff.length < 3) return 'A role is empty.';
  if (branch.equipment.some((e) => e.broken)) return 'A machine is broken.';
  if (row.profit < 0) return row.drinkQuality < 0.65 ? 'Weak drinks, few guests, no profit.' : 'Costs were higher than sales.';
  return clamp(row.rating) && row.rating >= 4.3 ? 'A happy neighbourhood.' : 'A steady week.';
}
