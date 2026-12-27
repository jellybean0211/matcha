import type { Action, FurnitureKind, GameState, SystemId } from '../../contract';
import type { Tool } from './decor';

export type Tab = 'inbox' | 'staff' | 'supply' | 'reviews' | 'books' | 'shop' | 'decorate' | 'city' | 'policies';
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
  | { type: 'ui/scope'; district: number | null }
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
  scope: number | null;
  reportBranch: string | null;
  loan: number;
  unlocked: SystemId[];
  decorate: 'room' | 'you';
  tool: Tool | null;
  /** Why the last click was refused. Cleared when the piece moves. */
  refusal: string | null;
}
export const createUiState = (): UiState => ({
  tab: 'inbox', closed: false, branchId: null, site: null, buyCount: 1, confirm: null, open: {}, scope: null,
  reportBranch: null, loan: 5000, unlocked: [], decorate: 'room', tool: null, refusal: null,
});
export interface ViewContext { state: Readonly<GameState>; ui: UiState }
