import type { BusinessState, Policies } from '../../../contract';
import { MONEY, PAY, ROSTER } from '../../../data';
import { TUNING } from '../../../sim/business/tuning';
import { optionArt } from '../art';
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
    { value: 'below', label: PAY.below.name, effect: '15% less in wages. Morale drops and people quit.' },
    { value: 'market', label: PAY.market.name, effect: 'Fair pay. Morale holds steady.' },
    { value: 'above', label: PAY.above.name, effect: '15% more in wages. Better applicants, fewer exits.' }]),
  field('roster', 'Roster', [
    { value: 'lean', label: ROSTER.lean.name, effect: 'Saves a third of wages. Hurts service and morale.' },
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
export function policyFields(b: BusinessState, fields: Field<Key>[]): Html {
  const now = b.policies;
  return h`<div class="o-fields">${fields.map((f) => h`<div class="o-field"><span>${f.name}</span>
    ${segmented(f.name, f.options.map((o) => ({ label: o.label, detail: o.effect, art: optionArt(f.key, String(o.value)), active: now[f.key] === o.value, id: `policy-${f.key}-${String(o.value)}`, command: policyAction({ [f.key]: o.value }) })))}</div>`)}</div>`;
}
