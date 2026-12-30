import type { BusinessState, Policies, StockLevel } from '../../../contract';
import { MONEY, PAY, ROSTER, STOCK, STOCK_COVER, STOCK_IDS } from '../../../data';
import { TUNING } from '../../../sim/business/tuning';
import { districtMultiplier, marketWage, unitPrice, weeklyUse } from '../../../selectors';
import { effectChip, optionArt } from '../art';
import { h, type Html } from '../html';
import { money, policyAction } from '../model';
import { segmented } from '../parts';
import { REPLIES } from '../words';

type Key = keyof Policies;
interface Field<K extends Key> { key: K; name: string; options: { value: Policies[K]; label: string; effect: string }[] }
const field = <K extends Key>(key: K, name: string, options: Field<K>['options']) => ({ key, name, options }) as unknown as Field<Key>;
const onOff = (on: string, offText: string) => [{ value: true, label: 'On', effect: on }, { value: false, label: 'Off', effect: offText }];
export const STAFF_FIELDS = [
  field('pay', 'Pay', [
    { value: 'below', label: PAY.below.name, effect: '15% less in wages. Mood drops and people quit.' },
    { value: 'market', label: PAY.market.name, effect: 'Fair pay. Mood holds steady.' },
    { value: 'above', label: PAY.above.name, effect: '15% more in wages. Better applicants, fewer exits.' }]),
  field('roster', 'Roster', [
    { value: 'lean', label: ROSTER.lean.name, effect: 'Saves a third of wages. Hurts service and mood.' },
    { value: 'normal', label: ROSTER.normal.name, effect: 'Enough hands for a normal week.' },
    { value: 'full', label: ROSTER.full.name, effect: '20% more in wages. Faster service, happier staff.' }]),
  field('training', 'Training', onOff(`${money(MONEY.trainingPerPerson)} per person per week. Skill rises over time.`, 'Skill stays where it is.')),
];
export const STOCK_FIELD = field('stockLevel', 'Stock level', [
    { value: 'low', label: 'Low', effect: 'Half a week spare. Little waste, but a late truck hurts.' },
    { value: 'normal', label: 'Normal', effect: 'One week spare.' },
    { value: 'deep', label: 'Deep', effect: 'Two weeks spare. Survives late trucks, ties up cash.' }]);
export const CARE_FIELDS = [
  field('reviewReply', 'Bad reviews', (['ignore', 'apologise', 'refund'] as const).map((id) => ({ value: id, label: id === 'refund' ? `${REPLIES[id].name} ${money(TUNING.refundReply)}` : REPLIES[id].name, effect: `${REPLIES[id].effect}.` }))),
];
/** What the shelves cost or give back once when the level changes. */
function stockStep(b: BusinessState, to: StockLevel): Html | '' {
  const weeks = STOCK_COVER[to] - STOCK_COVER[b.policies.stockLevel];
  if (!weeks) return '';
  const cost = b.branches.reduce((s, x) => s + STOCK_IDS.filter((id) => STOCK[id].shelfWeeks !== 1).reduce((n, id) => n + weeklyUse(b, x, id) * unitPrice(b, x, id, b.policies.supplier), 0), 0) * weeks;
  return effectChip('coin', `${cost > 0 ? '−' : '+'}${money(Math.round(Math.abs(cost) / 50) * 50)} once`, cost > 0 ? 'bad' : 'good');
}
/** The price per week and what it moves, for every cafe together. */
function effects(b: BusinessState, key: Key, value: unknown): Html | '' {
  const people = b.branches.flatMap((x) => x.staff), wages = b.branches.reduce((s, x) => s + marketWage(x.district) * x.staff.length, 0);
  const cost = (v: number) => effectChip('coin', `${v > 0 ? '−' : '+'}${money(Math.abs(v))}/wk`, v > 0 ? 'bad' : 'good');
  const now = b.policies, pay = (to: Policies['pay']) => wages * (PAY[to].factor - PAY[now.pay].factor), roster = (to: Policies['roster']) => wages * PAY[now.pay].factor * (ROSTER[to].wageFactor - ROSTER[now.roster].wageFactor);
  if (now[key] === value && (key === 'pay' || key === 'roster')) return effectChip('check', 'Current', 'good');
  switch (`${key}-${String(value)}`) {
    case 'pay-market': return cost(pay('market'));
    case 'roster-normal': return cost(roster('normal'));
    case 'pay-below': return h`${cost(pay('below'))}${effectChip('frown', 'Mood', 'bad')}`;
    case 'pay-above': return h`${cost(pay('above'))}${effectChip('smile', 'Mood', 'good')}`;
    case 'roster-lean': return h`${cost(roster('lean'))}${effectChip('speed', 'Slower', 'bad')}`;
    case 'roster-full': return h`${cost(roster('full'))}${effectChip('speed', 'Faster', 'good')}`;
    case 'training-true': return h`${cost(b.branches.reduce((s, x) => s + MONEY.trainingPerPerson * districtMultiplier(x.district) * x.staff.length, 0))}${effectChip('skill', people.length ? 'Skill' : '', 'good')}`;
    case 'stockLevel-low': case 'stockLevel-normal': case 'stockLevel-deep': return h`${stockStep(b, value as StockLevel)}${effectChip(value === 'low' ? 'frown' : 'smile', value === 'low' ? 'Risky' : value === 'deep' ? 'Very safe' : 'Safe', value === 'low' ? 'bad' : 'good')}`;
    case 'reviewReply-ignore': return effectChip('frown', 'Trust', 'bad');
    case 'reviewReply-apologise': return effectChip('star', 'Maybe', 'good');
    case 'reviewReply-refund': return effectChip('star', 'Likely', 'good');
    default: return '';
  }
}
export function policyFields(b: BusinessState, fields: Field<Key>[]): Html {
  const now = b.policies;
  return h`<div class="o-fields">${fields.map((f) => h`<div class="o-field"><span>${f.name}</span>
    ${segmented(f.name, f.options.map((o) => ({ label: o.label, detail: o.effect, art: optionArt(f.key, String(o.value)), chips: effects(b, f.key, o.value), active: now[f.key] === o.value, id: `policy-${f.key}-${String(o.value)}`, command: policyAction({ [f.key]: o.value }) })))}</div>`)}</div>`;
}

/** "Stock level: Deep", for the message after a change. */
export function policyNews(patch: Partial<Policies> | null): string {
  return [...STAFF_FIELDS, STOCK_FIELD, ...CARE_FIELDS].flatMap((f) => (patch && f.key in patch ? [`${f.name}: ${f.options.find((o) => o.value === patch[f.key])?.label ?? ''}`] : [])).join(', ');
}
