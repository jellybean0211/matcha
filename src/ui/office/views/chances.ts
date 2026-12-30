/** Somebody at the door while the cafe is open. Two good answers, and nothing lost by ignoring them. */
import type { ChanceKind, GameState } from '../../../contract';
import { CHANCES } from '../../../data';
import { type ChanceEffect, chanceEffects } from '../../../sim/business/chances';
import { effectChip } from '../art';
import { h, type Html, off, on } from '../html';
import { money } from '../model';
import { face, stranger, talk } from '../parts';

const WORDS: Record<ChanceKind, { who: string; line: string; choices: [string, string] }> = {
  tour: { who: 'Tour guide', line: 'Forty people, one bus, ten minutes!', choices: ['Free samples', 'Full price'] },
  film: { who: 'Food blogger', line: 'Can I film that foam for my page?', choices: ['Drinks on us', 'Just buy one'] },
  meeting: { who: 'Office manager', line: 'Matcha for the whole floor, please!', choices: ['All hands!', 'Half of it'] },
  music: { who: 'Street musician', line: 'Mind if I play a song or two?', choices: ['Play inside', 'By the door'] },
  birthday: { who: 'Birthday kid', line: 'I am seven today!', choices: ['Cake for you', 'We sing!'] },
  wedding: { who: 'Bride-to-be', line: 'Sixty guests, and all of them love green!', choices: ['Big order', 'Bless you both'] },
  school: { who: 'Teacher', line: 'Twenty kids. Very quiet kids. I promise.', choices: ['Small cups free', 'Full menu'] },
  painter: { who: 'Painter', line: 'May I paint your front window?', choices: ['Buy the painting', 'Paint outside'] },
  market: { who: 'Stall owner', line: 'My flask is empty and so are my friends\u2019.', choices: ['Fill them all', 'Friends\u2019 price'] },
  runner: { who: 'Runner', line: 'Forty kilometres. Need. Matcha.', choices: ['Free for the club', 'Finish-line price'] },
  chef: { who: 'Famous chef', line: 'Surprise me.', choices: ['The best tin', 'The usual'] },
  gran: { who: 'Granny Moss', line: 'In my day we whisked for an hour, dear.', choices: ['Tell us more', 'Sit, have a cup'] },
  dog: { who: 'Dog walker', line: 'Seven dogs, one of me. Water, please?', choices: ['Bowls for all', 'Cuddle break'] },
  break: { who: 'Your team', line: 'Boss, can we have a proper lunch?', choices: ['My treat', 'After the rush'] },
};
const chips = (e: ChanceEffect): Html => h`${e.cash ? effectChip('coin', `${e.cash > 0 ? '+' : ''}${money(e.cash)}`, e.cash > 0 ? 'good' : 'bad') : ''}${e.jar ? effectChip('jar', `Jar +${e.jar}`, 'good') : ''}${e.stars ? effectChip('star', `Rating ${e.stars > 0 ? '+' : '−'}${Math.abs(e.stars).toFixed(2)}`, e.stars > 0 ? 'good' : 'bad') : ''}${e.morale ? effectChip(e.morale > 0 ? 'smile' : 'frown', `Mood ${e.morale > 0 ? '+' : '−'}${Math.round(Math.abs(e.morale) * 100)}`, e.morale > 0 ? 'good' : 'bad') : ''}`;
export function chanceCard(state: Readonly<GameState>, folded: boolean): Html | '' {
  const { chance } = state.business, s = state.shift;
  if (!chance || !s) return '';
  const words = WORDS[chance.kind], effects = chanceEffects(state.business, chance.kind);
  const look = stranger(`${chance.kind}-${state.business.week}`), left = h`<span class="o-track"><u style="width:${Math.max(0, ((chance.until - s.time) / CHANCES.stay) * 100).toFixed(1)}%"></u></span>`;
  // Beside an open menu a visitor is one line, so news has room and nothing covers the menu.
  if (folded) return h`<button type="button" class="o-knock panel" data-testid="chance-folded" data-key="knock" ${on({ type: 'ui/close' })}>${face(look)}<span><b>${words.who}</b><small>At the door. Tap to answer</small>${left}</span></button>`;
  return h`<article class="o-chance panel" data-testid="chance" data-key="chance-${chance.kind}" data-kind="${chance.kind}">
    ${talk({ look, name: words.who, mood: 'happy', line: words.line })}
    <div class="o-choices">${words.choices.map((label, i) => h`<button type="button" class="o-choice ${i ? 'meh' : ''}" data-testid="chance-${i}" ${off(-(effects[i].cash ?? 0) > state.business.cash)} ${on({ type: 'office/takeChance', choice: i })}><b>${label}</b><span>${chips(effects[i])}</span></button>`)}</div>
    ${left}</article>`;
}
