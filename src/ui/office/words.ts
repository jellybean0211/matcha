/** Plain names and advice for ids. */
import type { PnLLine, ReviewCause, ReviewReply, Season, SystemId } from '../../contract';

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
  'queue-full': { name: 'Queue was full', fix: 'Buy more seats on the Decorate tab.' },
  'rude-reply': { name: 'Rude reply', fix: 'Better trained baristas stay calm.' },
  'out-of-stock': { name: 'Out of stock', fix: 'Choose a deeper stock level or a more reliable supplier.' },
  'dirty-table': { name: 'Dirty table', fix: 'Pay for a full roster.' },
  'no-seat': { name: 'No free seat', fix: 'Buy more seats on the Decorate tab.' },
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
  ['sales', 'Sales'], ['tips', 'Tips'], ['refunds', 'Refunds'], ['ingredients', 'Ingredients and packaging'], ['waste', 'Waste'], ['wages', 'Wages'],
  ['training', 'Training'], ['rent', 'Rent'], ['overheads', 'Power, water, fees, insurance'], ['equipment', 'Equipment'], ['managers', 'District managers'],
  ['events', 'Events'], ['interest', 'Loan interest'], ['tax', 'Tax'],
];
export const LINE_NAMES = Object.fromEntries(PNL_LINES) as Record<PnLLine, string>;
export const SYSTEM_NOTES: Partial<Record<SystemId, string>> = {
  'difficult-customers': 'About one customer in six now wants an argument. Your team deals with them. Skill helps.',
  'review-replies': 'Choose on the Reviews tab what your team spends on bad reviews.',
  hiring: 'Set pay, rosters and training on the Staff tab. Vacancies fill themselves.',
  suppliers: 'Three suppliers trade price against reliability and quality.',
  contracts: 'Fix a price for 13 weeks on the Supply tab.',
  equipment: 'Machines now wear out. Your team books services and repairs, and you pay.',
  policies: 'Set a budget for the whole company, or for one district.',
  'district-managers': 'A manager handles minor problems in one district.',
  inspections: 'Inspectors check cleanliness, fridges and expired stock. A fail closes a branch for a week.',
  warehouse: 'Ingredients cost 10% less, and branches share stock.',
  'bulk-contracts': 'Contracts can now cover the whole company.',
  rival: 'Beanline opens near weak branches, cuts prices and poaches staff.',
};
export const SEASON_NOTES: Record<Season, string> = {
  spring: 'Strawberries are cheap and new-harvest matcha tastes better.',
  summer: 'Iced orders triple and heatwaves strain fridges.',
  autumn: 'Hojicha orders double and students return.',
  winter: 'Hot drinks dominate, strawberries cost double and snow delays trucks.',
};
