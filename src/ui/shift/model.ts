/** Facts the room labels need, read from the shift. No DOM. */
import type { Customer, DrinkInProgress, ShiftState } from '../../contract';

export const isComplete = (d: DrinkInProgress): boolean => d.stepIndex >= d.steps.length;
export const customerOf = (s: ShiftState, id: number): Customer | undefined => s.customers.find((c) => c.id === id);
export const trayOf = (s: ShiftState, customerId: number): number => s.trays.findIndex((t) => t.drink?.customerId === customerId);
export const stageOf = (c: Customer): Customer['stage'] => (c.stage === 'dialogue' ? c.resumeStage ?? 'waiting' : c.stage);
export const patienceLeft = (c: Customer): number => Math.min(1, Math.max(0, c.patience / (c.patienceMax || 1)));
