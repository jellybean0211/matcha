/** Running notes for the open week, stored inside the saved business state next to the contract fields. */
import type { BusinessState, CapexLine, PnL, PnLLine } from '../../contract';
import { emptyCapex, emptyPnL } from '../../selectors';

export interface BookEntry { branchId: string | null; line: PnLLine; amount: number }
export interface DemandFactors { rating: number; season: number; weather: number; ramp: number; events: number; rival: number; room: number; menu: number; stock: number; staff: number }
export interface Books {
  cashAtStart: number;
  /** The amount in the header when the week began. It includes bills that were put off. */
  shownAtStart?: number;
  /** Loans, shares and sold cafes this week, minus what was paid back. */
  raised?: number;
  /** Costs already taken from cash that still have to appear in this week's P&L. */
  entries: BookEntry[];
  factors: Record<string, DemandFactors>;
}
type WithBooks = BusinessState & { books?: Books };

export function books(b: BusinessState): Books {
  const holder = b as WithBooks;
  holder.books ??= { cashAtStart: b.cash, entries: [], factors: {} };
  return holder.books;
}
export function charge(b: BusinessState, line: PnLLine, cost: number, branchId: string | null): void {
  if (cost === 0) return;
  const { entries } = books(b);
  b.cash -= cost;
  entries.push({ branchId, line, amount: -cost });
}
/** A loss of goods that were paid for earlier: it belongs in the P&L but moves no cash. */
export function writeOff(b: BusinessState, cost: number, branchId: string): void {
  if (cost > 0) books(b).entries.push({ branchId, line: 'waste', amount: -cost });
}
export function spendCapital(b: BusinessState, line: CapexLine, cost: number): void {
  books(b);
  b.cash -= cost;
  b.capex.week[line] += cost;
  b.capex.total[line] += cost;
}
/** Money that is neither earned nor spent: loans and shares. */
export function raise(b: BusinessState, amount: number): void {
  const ledger = books(b);
  b.cash += amount;
  ledger.raised = (ledger.raised ?? 0) + amount;
}
/** Entries of one branch, or with null everything that has no living branch. */
export function paidEntries(b: BusinessState, branchId: string | null): PnL {
  const sum = emptyPnL();
  const known = new Set(b.branches.map((x) => x.id));
  for (const e of books(b).entries) if (branchId === null ? e.branchId === null || !known.has(e.branchId) : e.branchId === branchId) sum[e.line] += e.amount;
  return sum;
}
export function addPnL(target: PnL, extra: PnL): void {
  for (const key of Object.keys(target) as PnLLine[]) target[key] += extra[key];
}
export function openWeek(b: BusinessState): void {
  Object.assign(books(b), { cashAtStart: b.cash - (b.owed ?? 0), raised: 0, entries: [] });
  b.capex.week = emptyCapex();
}
