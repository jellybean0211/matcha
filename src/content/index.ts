/** Every line of text the game can say about customers, reviews and events. Pure. */
import type { Content, DrinkId, StockId } from '../contract';
import { RIVAL_NAME, SEASONS } from '../data';
import { pick } from '../rng';
import { EVENT_TEXTS } from './events';
import { REPLY_RESULTS } from './replies';
import { AUTHORS, CRITIC_TEXTS, FAKE_CLUES, REAL_CLUES, REVIEW_TEXTS } from './reviews';
import { buildCase } from './situations';
import { drinkName } from './situations/types';

const fill = (text: string, values: Record<string, string>): string => text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
/** Text that starts with a filled-in name still starts with a capital letter. */
const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const ITEM_WORDS: Record<StockId, string> = {
  'matcha-daily': 'matcha', 'matcha-premium': 'premium matcha', hojicha: 'hojicha', milk: 'milk', strawberry: 'strawberries', sesame: 'black sesame', packaging: 'cups',
};
export const itemWord = (item: StockId): string => ITEM_WORDS[item];
const reviewValues = (drink: DrinkId | null, branch: string) => ({ drink: drink ? drinkName(drink) : 'matcha', branch, rival: RIVAL_NAME });

export const criticText = (good: boolean, drink: DrinkId | null, branch: string, roll: number): string =>
  sentence(fill(pick(CRITIC_TEXTS[good ? 'good' : 'bad'], roll), reviewValues(drink, branch)));

export const content: Content = {
  situation: buildCase,
  reviewText: (cause, ctx, roll) => sentence(fill(pick(REVIEW_TEXTS[cause], roll), reviewValues(ctx.drink, ctx.branchName))),
  reviewClue: (fake, _ctx, roll) => pick(fake ? FAKE_CLUES : REAL_CLUES, roll),
  replyResult: (reply, good, roll) => pick(REPLY_RESULTS[reply][good ? 'good' : 'bad'], roll),
  event(kind, ctx, roll) {
    const text = pick(EVENT_TEXTS[kind], roll);
    const values = {
      branch: ctx.branchName ?? 'one of your cafes', staff: ctx.staffName ?? 'someone on the team', item: ctx.item ? ITEM_WORDS[ctx.item] : 'supplies',
      amount: (ctx.amount ?? 100).toLocaleString('en-US'), season: SEASONS[ctx.season].name.toLowerCase(), rival: RIVAL_NAME,
    };
    return { title: sentence(fill(text.title, values)), body: sentence(fill(text.body, values)) };
  },
  author: (roll) => pick(AUTHORS, roll),
};
