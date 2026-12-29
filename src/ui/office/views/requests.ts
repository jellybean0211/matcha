import type { BusinessState, EventKind, InboxItem, StockId } from '../../../contract';
import { ROLE_NAMES, STOCK } from '../../../data';
import { findBranch } from '../../../selectors';
import { eventArt, glyph, type GlyphId } from '../art';
import { h, type Html, off, on } from '../html';
import { money } from '../model';
import { face, stranger, talk } from '../parts';
import { LINES } from '../words';

/** What an answer moves and which way. '?' = it may go either way. */
const EFFECTS: Partial<Record<EventKind, Record<string, [GlyphId, '▲▲' | '▲' | '=' | '?' | '▼' | '▼▼']>>> = {
  'raise-request': { agree: ['smile', '▲▲'], bonus: ['smile', '▲'], refuse: ['frown', '▼▼'] },
  poaching: { match: ['smile', '▲▲'], talk: ['guest', '?'], 'let-go': ['guest', '▼'] },
  'staff-conflict': { mediate: ['smile', '▲'], ignore: ['frown', '▼'] },
  'star-employee': { promote: ['skill', '▲▲'], thank: ['frown', '▼'] },
  'no-show': { agency: ['guest', '▲'], manage: ['speed', '▼'] },
  'bad-batch': { accept: ['coin', '▲'], 'send-back': ['cup', '▲'] },
  'fridge-failure': { repair: ['wrench', '▲▲'], patch: ['wrench', '?'], wait: ['cup', '▼'] },
  'equipment-failure': { repair: ['wrench', '▲▲'], patch: ['wrench', '?'], wait: ['cup', '▼'] },
  'late-shipment': { emergency: ['box', '▲'], wait: ['box', '▼'] },
  'street-festival': { join: ['guest', '▲▲'], skip: ['guest', '='] },
  'office-opening': { flyers: ['guest', '▲▲'], wait: ['guest', '='] },
  'food-critic': { prepare: ['cup', '▲'], 'act-normal': ['cup', '?'] },
  'viral-review': { respond: ['guest', '▼'], 'stay-quiet': ['guest', '▼▼'], celebrate: ['guest', '▲▲'], enjoy: ['guest', '▲'] },
  'rival-opens': { loyalty: ['guest', '▲'], ignore: ['guest', '▼'] },
  'rival-price-cut': { vouchers: ['guest', '▼'], hold: ['guest', '▼▼'] },
  'review-dispute': { compensate: ['star', '▲'], decline: ['star', '▼'] },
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
      const effect = EFFECTS[item.kind]?.[c.id], tone = effect?.[1].startsWith('▲') ? 'good' : effect?.[1].startsWith('▼') ? 'bad' : 'plain', detail = `${c.detail}${c.id === item.defaultChoiceId ? '. This happens if you do not answer' : ''}`;
      return h`<button type="button" class="o-choice" data-testid="inbox-choice-${c.id}" data-tip="${detail}" aria-description="${detail}" ${off(c.cost > 0 && c.cost > b.cash)} ${on({ type: 'office/resolveInbox', itemId: item.id, choiceId: c.id })}>
        ${effect ? h`<span class="o-effect ${tone}" aria-hidden="true">${glyph(effect[0])}<i>${effect[1]}</i></span>` : ''}<b>${c.label}</b><span class="num">${c.cost > 0 ? `${money(c.cost)}${WEEKLY.includes(c.id) ? '/wk' : ''}` : NOTES[`${item.kind}:${c.id}`] ?? 'Free'}</span></button>`;
    })}</div></article>`;
}
