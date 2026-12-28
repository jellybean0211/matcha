import type { Action, FurnitureKind, GameEvent, GameState } from '../../contract';
import type { Tool } from './decor';
import type { Html } from './html';

export type Tab = 'supply' | 'staff' | 'equipment' | 'decorate' | 'reviews' | 'books' | 'city';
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
  | { type: 'ui/trend'; trend: 'profit' | 'cash' }
  /** null = the whole company. */
  | { type: 'ui/reportBranch'; branchId: string | null }
  | { type: 'ui/loan'; amount: number }
  | { type: 'ui/batch'; actions: Action[] }
  | { type: 'ui/decorate'; part: 'room' | 'you' }
  /** Buys it and puts it in the first free spot. */
  | { type: 'ui/buyPiece'; kind: FurnitureKind }
  | { type: 'ui/turn' }
  | { type: 'ui/sell' }
  | { type: 'ui/putDown' };
export type Command = Action | UiCommand;

export interface Bought { what: Extract<GameEvent, { type: 'purchase' }>['what']; id: string; name: string; art: Html }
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
  trend: 'profit' | 'cash';
  reportBranch: string | null;
  loan: number;
  /** Tabs with something new that nobody has opened yet. */
  fresh: Tab[];
  decorate: 'room' | 'you';
  tool: Tool | null;
  /** A new cafe shows itself on the map for a moment. */
  trip: number;
  /** The same moment for many cafes at once: the whole map. */
  wide: boolean;
  /** Bought since the doors last opened, and what is at work this week. */
  bought: Bought[];
  working: Bought[];
  /** Why the last click was refused. Cleared when the piece moves. */
  refusal: string | null;
}
export const createUiState = (): UiState => ({
  tab: 'supply', closed: true, branchId: null, site: null, buyCount: 1, confirm: null, open: {}, trend: 'profit',
  reportBranch: null, loan: 5000, fresh: [], decorate: 'room', tool: null, refusal: null, trip: 0, wide: false, bought: [], working: [],
});
export interface ViewContext { state: Readonly<GameState>; ui: UiState }
