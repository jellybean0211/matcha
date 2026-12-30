/** Plain names and advice for ids. */
import type { EventKind, PnLLine, ReviewCause, ReviewReply } from '../../contract';
import type { GlyphId } from './art';

export const CAUSES: Record<ReviewCause, { name: string; fix: string }> = {
  'wrong-vessel': { name: 'Wrong vessel', fix: 'Pay for a barista course.' },
  weak: { name: 'Weak matcha', fix: 'Pay for a barista course or a fine sieve.' },
  lumpy: { name: 'Lumpy matcha', fix: 'Pay for a barista course or a fine sieve.' },
  watery: { name: 'Watery', fix: 'Pay for a course or a gooseneck kettle.' },
  'too-little-water': { name: 'Too little water', fix: 'Pay for a course or a gooseneck kettle.' },
  lukewarm: { name: 'Lukewarm water', fix: 'An insulated kettle holds the heat.' },
  scalded: { name: 'Scalded matcha', fix: 'Pay for a barista course.' },
  'thin-foam': { name: 'Thin foam', fix: 'Pay for a barista course.' },
  'over-whisked': { name: 'Over-whisked', fix: 'Pay for a barista course.' },
  'too-little-pour': { name: 'Short on milk', fix: 'Pay for a course or a gooseneck kettle.' },
  'too-much-pour': { name: 'Too milky', fix: 'Pay for a course or a gooseneck kettle.' },
  'missing-item': { name: 'Missing topping', fix: 'Pay for a barista course.' },
  'wrong-item': { name: 'Wrong topping', fix: 'Pay for a barista course.' },
  'great-drink': { name: 'Great drink', fix: '' }, 'good-drink': { name: 'Good drink', fix: '' },
  friendly: { name: 'Friendly service', fix: '' }, fast: { name: 'Fast service', fix: '' },
  'long-wait': { name: 'Long wait', fix: 'Pay for a full roster or a second tray.' },
  'walked-out': { name: 'Gave up waiting', fix: 'Pay for a full roster or a second tray.' },
  'queue-full': { name: 'Queue was full', fix: 'Buy more seats on the Equipment tab.' },
  'rude-reply': { name: 'Rude reply', fix: 'Better trained baristas stay calm.' },
  'out-of-stock': { name: 'Out of stock', fix: 'Choose a deeper stock level or a more reliable supplier.' },
  'dirty-table': { name: 'Dirty table', fix: 'Pay for a full roster.' },
  'no-seat': { name: 'No free seat', fix: 'Buy more seats on the Equipment tab.' },
  'wrong-order': { name: 'Wrong order', fix: 'Pay for a barista course.' },
  'allergy-scare': { name: 'Allergy scare', fix: 'Better trained baristas check first.' },
  'queue-jumping': { name: 'Queue jumping', fix: 'Better trained baristas deal with it.' },
  'refused-refund': { name: 'Refund refused', fix: 'Better trained baristas know when to refund.' },
  'stale-stock': { name: 'Stale ingredients', fix: 'Choose a lower stock level.' },
  'broken-equipment': { name: 'Broken equipment', fix: 'Machines get serviced when there is cash. Keep some.' },
  'short-staffed': { name: 'Short-staffed', fix: 'Raise pay so people stay.' },
  'poor-drink': { name: 'Poor drink', fix: 'Pay for barista courses and staff training.' },
  'fake-claim': { name: 'Poor drink', fix: 'Pay for barista courses and staff training.' },
};
/** A label of its own would give a fake review away, so it reads and counts as a poor drink. */
export const shownCause = (cause: ReviewCause): ReviewCause => (cause === 'fake-claim' ? 'poor-drink' : cause);
export const GOOD_CAUSES: ReviewCause[] = ['great-drink', 'good-drink', 'friendly', 'fast'];
export const REPLIES: Record<ReviewReply, { name: string; effect: string }> = {
  apologise: { name: 'Apologise', effect: 'Helps if you really fix the cause' },
  refund: { name: 'Refund', effect: 'Costs money. The score may go up' },
  report: { name: 'Report as fake', effect: 'Removes a fake. Backfires on a real one' },
  argue: { name: 'Argue', effect: 'Rarely works. Can go viral' },
  ignore: { name: 'Ignore', effect: 'Free. Repeated silence lowers trust' },
};
export const PNL_LINES: [PnLLine, string][] = [
  ['sales', 'Sales'], ['tips', 'Tips'], ['refunds', 'Refunds'], ['ingredients', 'Ingredients'], ['waste', 'Waste'], ['wages', 'Wages'],
  ['training', 'Training and help'], ['rent', 'Rent'], ['overheads', 'Bills'], ['equipment', 'Equipment'], ['managers', 'District managers'],
  ['events', 'Events'], ['interest', 'Loan interest'], ['tax', 'Tax'],
];
export const LINE_GLYPHS: Record<PnLLine, GlyphId> = {
  sales: 'cup', tips: 'coin', refunds: 'talk', ingredients: 'leaf', waste: 'bin', wages: 'guest', training: 'skill', rent: 'house', overheads: 'bolt', equipment: 'wrench', managers: 'star', events: 'calendar', interest: 'clock', tax: 'desk',
};
export const LINE_NAMES = Object.fromEntries(PNL_LINES) as Record<PnLLine, string>;
export interface Line { who: string; mood: 'happy' | 'worried' | 'sad' | 'angry'; say: (x: { amount: string; item: string }) => string }
/** What the person in front of you says. `who` is used when it is nobody on the team. */
export const LINES: Partial<Record<EventKind, Line>> = {
  'raise-request': { who: 'Your team', mood: 'worried', say: (x) => `Do you have a minute? Rent went up. Could I get ${x.amount} more a week?` },
  poaching: { who: 'Your team', mood: 'worried', say: (x) => `Beanline offered me ${x.amount} more a week. And a scooter.` },
  'staff-conflict': { who: 'Your team', mood: 'angry', say: () => 'Somebody ate my yoghurt. We are not speaking.' },
  'star-employee': { who: 'Your team', mood: 'happy', say: () => 'The regulars ask for me by name. I am ready for more!' },
  'no-show': { who: 'Your team', mood: 'sad', say: () => 'I cannot come in. I have a thing.' },
  'bad-batch': { who: 'Your team', mood: 'worried', say: () => 'This tin smells of cardboard. Keep it for 30% off?' },
  'fridge-failure': { who: 'Your team', mood: 'sad', say: () => 'The fridge died. The milk is chunky.' },
  'equipment-failure': { who: 'Your team', mood: 'worried', say: () => 'It went bang. Then it smelled.' },
  'late-shipment': { who: 'Driver', mood: 'worried', say: (x) => `Your ${x.item}? I am just around the corner!` },
  'street-festival': { who: 'Festival crew', mood: 'happy', say: () => 'Festival week! Want a stall?' },
  'office-opening': { who: 'New neighbour', mood: 'happy', say: () => '300 of us just moved in. Where is good?' },
  'viral-review': { who: 'Guest', mood: 'worried', say: () => 'That review of you is everywhere!' },
  'food-critic': { who: '"Mr. Smith"', mood: 'angry', say: () => 'A table for one. What water do you use?' },
  'rival-opens': { who: 'Regular', mood: 'worried', say: () => 'Beanline opened next door. The drinks were free.' },
  'rival-price-cut': { who: 'Bean costume', mood: 'happy', say: () => 'HALF OFF at Beanline! HALF OFF!' },
  'review-dispute': { who: 'Guest', mood: 'angry', say: (x) => `My trousers! ${x.amount} and we forget it.` },
};
