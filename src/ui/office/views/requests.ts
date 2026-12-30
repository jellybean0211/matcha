import type { BusinessState, EventKind, InboxItem, StockId } from '../../../contract';
import { ROLE_NAMES, STOCK } from '../../../data';
import { findBranch } from '../../../selectors';
import { eventArt, glyph, type GlyphId } from '../art';
import { h, type Html, off, on } from '../html';
import { money } from '../model';
import { face, stranger, talk } from '../parts';
import { LINES } from '../words';

/** What an answer moves, and by how much. The words match src/sim/business/decisions.ts. */
const EFFECTS: Partial<Record<EventKind, Record<string, [GlyphId, string, 'good' | 'bad' | 'plain']>>> = {
  'raise-request': { agree: ['smile', 'Mood +22', 'good'], bonus: ['smile', 'Mood +10', 'good'], refuse: ['frown', 'Mood −20', 'bad'] },
  poaching: { match: ['smile', 'Stays', 'good'], talk: ['guest', 'May leave', 'plain'], 'let-go': ['guest', 'Leaves', 'bad'] },
  'staff-conflict': { mediate: ['smile', 'Mood +5', 'good'], ignore: ['frown', 'Mood −13', 'bad'] },
  'star-employee': { promote: ['skill', 'Skill +12', 'good'], thank: ['frown', 'Mood −10', 'bad'] },
  'no-show': { agency: ['guest', 'Full team', 'good'], manage: ['speed', 'Slower', 'bad'] },
  'bad-batch': { accept: ['cup', 'Duller', 'bad'], 'send-back': ['cup', 'Good leaf', 'good'] },
  'fridge-failure': { repair: ['wrench', 'Like new', 'good'], patch: ['wrench', 'May break', 'plain'], wait: ['cup', 'No milk', 'bad'] },
  'equipment-failure': { repair: ['wrench', 'Like new', 'good'], patch: ['wrench', 'May break', 'plain'], wait: ['cup', 'Worse', 'bad'] },
  'late-shipment': { emergency: ['box', 'Today', 'good'], wait: ['box', 'Sold out', 'bad'] },
  'street-festival': { join: ['guest', '+25%', 'good'], skip: ['guest', '+6%', 'plain'] },
  'office-opening': { flyers: ['guest', '+12%', 'good'], wait: ['guest', '+4%', 'plain'] },
  'food-critic': { prepare: ['cup', 'Quality +7', 'good'], 'act-normal': ['cup', 'As usual', 'plain'] },
  'viral-review': { respond: ['guest', '−3%', 'plain'], 'stay-quiet': ['guest', '−15%', 'bad'], celebrate: ['guest', '+25%', 'good'], enjoy: ['guest', '+15%', 'good'] },
  'rival-opens': { loyalty: ['guest', '+6%', 'good'], ignore: ['guest', '−6%', 'bad'] },
  'rival-price-cut': { vouchers: ['guest', '−2%', 'plain'], hold: ['guest', '−14%', 'bad'] },
  'review-dispute': { compensate: ['star', 'Trust +1', 'good'], decline: ['star', '−0.06', 'bad'] },
};
/** What a free answer really means. */
const NOTES: Record<string, string> = { 'bad-batch:accept': 'Saves 30%, duller drinks', 'bad-batch:send-back': 'Good drinks only', 'street-festival:skip': 'Nothing changes', 'office-opening:wait': 'Nothing changes' };
/** These answers raise a wage for good, so the price is per week. */
const WEEKLY = ['agree', 'match', 'promote'];

/** One request at a time, above the timer. The week waits until all are answered. */
export function requestCard(b: BusinessState): Html | '' {
  const item: InboxItem | undefined = b.inbox[0];
  if (!item) return '';
  const branch = item.branchId ? findBranch(b, item.branchId) : undefined, person = branch?.staff.find((s) => s.id === item.staffId), line = LINES[item.kind];
  const good = item.choices.some((c) => c.id === 'celebrate'), stock = item.id.split(':')[1] as StockId | undefined;
  return h`<article class="o-ask o-request panel" data-testid="inbox-item" data-key="${item.id}" data-kind="${item.kind}">
    <div class="o-request-top">    ${talk({
      look: person?.look ?? stranger(item.id), name: person?.name ?? line?.who ?? 'Visitor', role: person ? ((person.level ?? 1) > 1 ? 'Team lead' : ROLE_NAMES[person.role]) : '', mood: good ? 'happy' : line?.mood ?? 'worried',
      line: line?.say({ amount: money(item.choices[0]?.cost ?? 0), item: stock ? STOCK[stock].name.toLowerCase() : 'delivery' }) ?? item.title,
      below: branch && b.branches.length > 1 ? h`<small>${branch.name}</small>` : '',
    })}<span class="o-art" role="img" aria-label="${item.title}. ${item.body}" data-tip="${item.body}">${eventArt(item.kind)}</span></div>
    ${b.inbox.length > 1 ? h`<div class="o-waiting" data-tip="${b.inbox.length - 1} more waiting">${b.inbox.slice(1).map((x) => face((x.branchId ? findBranch(b, x.branchId)?.staff.find((s) => s.id === x.staffId)?.look : undefined) ?? stranger(x.id), 'worried'))}</div>` : ''}
    <div class="o-choices">${item.choices.map((c) => {
      const effect = EFFECTS[item.kind]?.[c.id], tone = effect?.[2] ?? 'plain', detail = `${c.detail}${c.id === item.defaultChoiceId ? '. This happens if you do not answer' : ''}`;
      return h`<button type="button" class="o-choice ${tone === 'bad' ? 'no' : tone === 'plain' ? 'meh' : ''}" data-testid="inbox-choice-${c.id}" data-tip="${detail}" aria-description="${detail}" ${off(c.cost > 0 && c.cost > b.cash)} ${on({ type: 'office/resolveInbox', itemId: item.id, choiceId: c.id })}>
        ${effect ? h`<span class="o-effect ${tone}" aria-hidden="true">${glyph(effect[0])}<i>${effect[1]}</i></span>` : ''}<b>${c.label}</b><span class="num">${c.cost > 0 ? `${money(c.cost)}${WEEKLY.includes(c.id) ? '/wk' : ''}` : NOTES[`${item.kind}:${c.id}`] ?? 'Free'}</span></button>`;
    })}</div></article>`;
}
