import type { DialogueOutcome, DrinkId, SituationContext, StockId } from '../../contract';
import { DRINK_STOCK, RECIPES } from '../../data';

/** `facts` hold the evidence that tells a good reply from a bad one. The player always sees them. */
export interface CaseDef {
  id: string;
  when?: (c: SituationContext) => boolean;
  line: (c: SituationContext) => string;
  facts: (c: SituationContext) => string[];
  labels: Record<string, string>;
  outcomes: (c: SituationContext) => Record<string, DialogueOutcome>;
}
export const drinkName = (id: DrinkId): string => RECIPES[id].name.toLowerCase();
export const otherDrink = (c: SituationContext): DrinkId | null => c.menu.find((d) => d !== c.order) ?? null;
export const contains = (drink: DrinkId, item: StockId): boolean => DRINK_STOCK[drink].includes(item);
export const staff = (c: SituationContext): string => c.staffName ?? 'you';
export const percent = (v: number | null): string => `${Math.round((v ?? 0) * 100)}%`;
/** Nothing obviously wrong with the drink, so a complaint about it is weak. */
export const fineDrink = (c: SituationContext): boolean => c.quality !== null && c.quality >= 0.7;

const FLAW_FACTS: Record<string, string> = {
  'wrong-vessel': 'It is in the wrong vessel', weak: 'Too little powder went in', lumpy: 'There are lumps in it', watery: 'It was overfilled with water',
  'too-little-water': 'It got too little water', lukewarm: 'The water was below 75°C', scalded: 'The water was above 85°C', 'thin-foam': 'The foam is thin',
  'over-whisked': 'It was over-whisked', 'too-little-pour': 'The pour stopped short', 'too-much-pour': 'The pour went over the line',
  'missing-item': 'Something is missing from it', 'wrong-item': 'The wrong thing was added',
};
export const drinkFact = (c: SituationContext): string => (c.quality === null ? 'The drink is not finished yet' : `You scored this drink ${percent(c.quality)}`);
export const flawFacts = (c: SituationContext): string[] => {
  const found = [...new Set(c.flaws)].slice(0, 2).map((f) => FLAW_FACTS[f]);
  return found.length ? found : ['No step went wrong'];
};
