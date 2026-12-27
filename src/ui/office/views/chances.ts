/** Somebody at the door while the cafe is open. Two good answers, and nothing lost by ignoring them. */
import type { ChanceKind, GameState } from '../../../contract';
import { CHANCES } from '../../../data';
import { type ChanceEffect, chanceEffects } from '../../../sim/business/chances';
import { effectChip } from '../art';
import { h, type Html, off, on } from '../html';
import { money } from '../model';
import { stranger, talk } from '../parts';

const WORDS: Record<ChanceKind, { who: string; line: string; choices: [string, string] }> = {
  tour: { who: 'Tour guide', line: 'Forty people, one bus, ten minutes!', choices: ['Free samples', 'Full price'] },
  film: { who: 'Food blogger', line: 'Can I film that foam for my page?', choices: ['Drinks on us', 'Just buy one'] },
  meeting: { who: 'Office manager', line: 'Matcha for the whole floor, please!', choices: ['All hands!', 'Half of it'] },
  music: { who: 'Street musician', line: 'Mind if I play a song or two?', choices: ['Play inside', 'By the door'] },
  birthday: { who: 'Birthday kid', line: 'I am seven today!', choices: ['Cake for you', 'We sing!'] },
  break: { who: 'Your team', line: 'Boss, can we have a proper lunch?', choices: ['My treat', 'After the rush'] },
};
const chips = (e: ChanceEffect): Html => h`${e.cash ? effectChip('coin', `${e.cash > 0 ? '+' : ''}${money(e.cash)}`, e.cash > 0 ? 'good' : 'bad') : ''}${e.jar ? effectChip('star', `+${e.jar}`, 'good') : ''}${e.stars ? effectChip('chart', `Rating +${e.stars.toFixed(2)}`, 'good') : ''}${e.morale ? effectChip(e.morale > 0 ? 'smile' : 'frown', `${e.morale > 0 ? '+' : '−'}${Math.round(Math.abs(e.morale) * 100)}`, e.morale > 0 ? 'good' : 'bad') : ''}`;
export function chanceCard(state: Readonly<GameState>): Html | '' {
  const { chance } = state.business, s = state.shift;
  if (!chance || !s) return '';
  const words = WORDS[chance.kind], effects = chanceEffects(state.business, chance.kind);
  return h`<article class="o-chance panel" data-testid="chance" data-key="chance-${chance.kind}" data-kind="${chance.kind}">
    ${talk({ look: stranger(`${chance.kind}-${state.business.week}`), name: words.who, mood: 'happy', line: words.line })}
    <div class="o-choices">${words.choices.map((label, i) => h`<button type="button" class="o-choice" data-testid="chance-${i}" ${off(-(effects[i].cash ?? 0) > state.business.cash)} ${on({ type: 'office/takeChance', choice: i })}><b>${label}</b><span>${chips(effects[i])}</span></button>`)}</div>
    <span class="o-track"><u style="width:${Math.max(0, ((chance.until - s.time) / CHANCES.stay) * 100).toFixed(1)}%"></u></span></article>`;
}
