/** Title, ending and game over. */
import { EMPIRE } from '../../../data';
import { lineChart } from '../charts';
import { h, type Html } from '../html';
import { count, money } from '../model';
import { button, wordmark } from '../parts';
import type { ViewContext } from '../uiState';
import { LINE_NAMES, PNL_LINES } from '../words';

export function titleView({ state, ui }: ViewContext): Html {
  const saved = state.boot.hasSave, b = state.business;
  return h`<div class="o-title">${wordmark('KURO', 'o-word', '#e9e6da')}${wordmark('MATCHA', 'o-word small', '#9ccb5f')}
    <p>One little black cafe in Kuala Lumpur. Turn it into a hundred.</p>
    <div class="o-row">${saved && ui.confirm !== 'new-game' ? button('Continue', { type: 'shell/continue' }, { kind: 'primary', id: 'continue' }) : ''}
    ${saved ? ui.confirm === 'new-game' ? h`${button('Keep my game', { type: 'ui/confirm', key: '' }, { kind: 'primary', id: 'keep-game' })}<span class="o-armed">${button('Erase it', { type: 'shell/newGame' }, { kind: 'plain', id: 'erase-game' })}</span>` : button('New game', { type: 'ui/confirm', key: 'new-game' }, { id: 'new-game' }) : button('New game', { type: 'shell/newGame' }, { kind: 'primary', id: 'new-game' })}</div>
    ${saved ? h`<p>Week ${b.week}, ${count(b.branches.length, 'cafe')}, ${money(b.cash)}</p>` : ''}</div>`;
}
export function endingView({ state }: ViewContext): Html {
  const b = state.business, profit = b.history.reduce((s, w) => s + w.profit, 0);
  return h`<div class="o-ending" data-testid="ending"><h1>${EMPIRE.goal} cafes. Every light is yours.</h1>
    <dl class="o-facts-row"><div><dt>Weeks</dt><dd class="num">${b.week}</dd></div><div><dt>Total profit</dt><dd class="num">${money(profit)}</dd></div><div><dt>Rating</dt><dd class="num">${b.rating.toFixed(1)}</dd></div><div><dt>House standard</dt><dd class="num">${Math.round(b.houseStandard * 100)}%</dd></div></dl>
    ${button('Keep playing', { type: 'office/continueAfterEnding' }, { kind: 'primary', id: 'continue-after-ending' })}</div>`;
}
export function gameOverView({ state }: ViewContext): Html {
  const b = state.business, last = b.reports.at(-1), best = b.history.reduce((m, w) => Math.max(m, w.profit), 0);
  const costs = last ? PNL_LINES.filter(([line]) => last.company[line] < 0).sort((x, y) => last.company[x[0]] - last.company[y[0]]).slice(0, 3) : [];
  const history = b.history.slice(-26).map((w) => ({ week: w.week, value: w.cash }));
  return h`<div class="o-over"><div class="panel" data-testid="gameover"><h2>The cafe has closed</h2><p>Cash stayed below zero for two weeks and there was no branch left to sell. You owe <span class="num">${money(Math.max(0, -b.cash))}</span>.</p>
    ${history.length > 1 ? h`<figure>${lineChart(history, 'Cash by week')}<figcaption>Cash by week</figcaption></figure>` : ''}
    ${costs.length ? h`<h3>Biggest costs in the last week</h3><ul class="o-notes">${costs.map(([line]) => h`<li><span>${LINE_NAMES[line]}</span><b class="num">${money(last!.company[line])}</b></li>`)}</ul>` : ''}
    <p class="muted">You lasted ${count(b.history.length || b.week, 'week')}${best > 0 ? `. Your best week made ${money(best)}` : ''}.</p>
    ${button('Start again', { type: 'shell/newGame' }, { kind: 'primary', id: 'new-game' })}</div></div>`;
}
