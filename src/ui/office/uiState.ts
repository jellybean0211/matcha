import type { Action, FurnitureKind, GameEvent, GameState, GridCell, StaffRole, StockId } from '../../contract';
import type { Tool } from './decor';
import type { Html } from './html';

/** Each has its own design. `staff` and `look` open from the people in the room, `bank` from the cash. */
export type Tab = 'shop' | 'menu' | 'bank' | 'supply' | 'staff' | 'look' | 'reviews' | 'books' | 'city';
/** What was clicked in the room. Furniture goes to `tool` instead. */
export type Pick = ({ kind: 'cell' } & GridCell) | { kind: 'staff'; role: StaffRole } | { kind: 'barista' };
export interface Site { district: number; site: number }
export type UiCommand =
  | { type: 'ui/tab'; tab: Tab; branchId?: string }
  | { type: 'ui/close' }
  | { type: 'ui/branch'; branchId: string }
  | { type: 'ui/site'; district: number; site: number }
  | { type: 'ui/buyCount'; count: number }
  /** First click arms a costly action, the second one runs it. */
  | { type: 'ui/confirm'; key: string }
  | { type: 'ui/toggle'; key: string; open: boolean }
  | { type: 'ui/reportDetails' }
  | { type: 'ui/trend'; trend: 'profit' | 'cash' | 'invested' }
  /** null = the whole company. */
  | { type: 'ui/reportBranch'; branchId: string | null }
  | { type: 'ui/loan'; amount: number }
  | { type: 'ui/batch'; actions: Action[] }
  | { type: 'ui/pick'; pick: Pick }
  /** Buys it and puts it on the chosen floor tile. */
  | { type: 'ui/build'; kind: FurnitureKind }
  /** Buys it and puts it in the first free spot. */
  | { type: 'ui/buyPiece'; kind: FurnitureKind }
  | { type: 'ui/turn' }
  | { type: 'ui/sell' }
  | { type: 'ui/putDown' }
  /** One step along the shelves of the shop. */
  | { type: 'ui/roll'; by: number };
export type Command = Action | UiCommand;

export interface Bought { what: Extract<GameEvent, { type: 'purchase' }>['what']; id: string; name: string; art: Html; gain: string }
export interface UiState {
  tab: Tab;
  /** The panel is folded away, so the whole cafe shows. */
  closed: boolean;
  /** Branch shown on the staff and supply tabs. null = the one on screen. */
  branchId: string | null;
  site: Site | null;
  buyCount: number;
  confirm: string | null;
  open: Record<string, boolean>;
  trend: 'profit' | 'cash' | 'invested';
  reportBranch: string | null;
  loan: number;
  /** Tabs with something new that nobody has opened yet. */
  fresh: Tab[];
  pick: Pick | null;
  /** Piece under the pointer in the build bar. It shows in the room before it is bought. */
  peek: FurnitureKind | null;
  tool: Tool | null;
  /** A new cafe shows itself on the map for a moment. */
  trip: number;
  /** The same moment for many cafes at once: the whole map. */
  wide: boolean;
  /** Bought since the last report. */
  working: Bought[];
  /** First-week pointers that were followed. */
  seen: Partial<Record<'floor' | 'team' | 'barista', boolean>>;
  /** What ran out in the week on screen. */
  out: StockId[];
  /** Why the last click was refused. Cleared when the piece moves. */
  refusal: string | null;
}
export const createUiState = (): UiState => ({
  tab: 'shop', closed: true, branchId: null, site: null, buyCount: 1, confirm: null, open: {}, trend: 'profit',
  reportBranch: null, loan: 0, fresh: [], pick: null, peek: null, tool: null, refusal: null, trip: 0, wide: false, working: [], seen: {}, out: [],
});
export interface ViewContext { state: Readonly<GameState>; ui: UiState }
