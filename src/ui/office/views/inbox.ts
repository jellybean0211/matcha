import type { Html } from '../html';
import { h, off, on } from '../html';
import { SEASONS, SEASON_ORDER, SYSTEM_UNLOCKS, WEEKS_PER_SEASON } from '../../../data';
import { calendar } from '../../../selectors';
import { count, money } from '../model';
import { empty, section } from '../parts';
import type { ViewContext } from '../uiState';
import { SEASON_NOTES, SYSTEM_NOTES } from '../words';
import { type Alert, alertsFor, nextStep, troubleByDistrict, worthBuying } from './alerts';

const row = (a: Alert): Html => h`<li class="o-alert ${a.level}"><div><strong>${a.text}</strong><p>${a.detail}</p></div>${a.action ?? ''}</li>`;
export function inboxView({ state, ui }: ViewContext): Html {
  const b = state.business;
  const alerts = alertsFor(b), trouble = troubleByDistrict(b), step = nextStep(b);
  const { season, weekOfSeason } = calendar(b.week);
  const next = SEASON_ORDER[(SEASON_ORDER.indexOf(season) + 1) % 4];
  const fresh = SYSTEM_UNLOCKS.filter((s) => SYSTEM_NOTES[s.system] && b.systems.includes(s.system) && ((s.week === b.week && b.week > 1) || ui.unlocked.includes(s.system)));
  const news = b.events.filter((e) => e.endWeek >= b.week);
  const seasonal = weekOfSeason === 1 ? { title: `${SEASONS[season].name} is here`, text: SEASON_NOTES[season] } : weekOfSeason > WEEKS_PER_SEASON - 2 ? { title: `${SEASONS[next].name} starts in ${count(WEEKS_PER_SEASON + 1 - weekOfSeason, 'week')}`, text: SEASON_NOTES[next] } : null;
  const quiet = !b.inbox.length && !alerts.length && !trouble.length;
  return h`
    ${b.week === 1 && !b.history.length ? h`<div class="o-lead"><h2>You own the place</h2><p>Your team makes the drinks, serves, cleans, orders stock and fixes what breaks. Weeks run on their own. You decide where the money goes: better drinks, a nicer room, happier staff or the next cafe. Get to 100.</p></div>` : ''}
    ${b.inbox.length ? section('They ask for money', h`<div class="o-stack">${b.inbox.map((item) => h`<article class="o-card o-decision" data-testid="inbox-item" data-key="${item.id}">
      <h4>${item.title}</h4><p>${item.body}</p>
      <div class="o-choices">${item.choices.map((c) => h`<button type="button" class="o-choice" data-testid="inbox-choice-${c.id}" ${off(c.cost > 0 && c.cost > b.cash)} ${on({ type: 'office/resolveInbox', itemId: item.id, choiceId: c.id })}>
        <b>${c.label}${c.cost > 0 ? h` <span class="num">${money(c.cost)}</span>` : ''}</b><span>${c.detail}${c.id === item.defaultChoiceId ? ' (if you turn it down)' : ''}</span></button>`)}</div></article>`)}</div>`, `${money(b.inbox.reduce((s, i) => s + i.stake, 0))} at stake`) : ''}
    ${alerts.length ? section('Watch out', h`<ul class="o-list">${alerts.map(row)}</ul>`) : ''}
    ${section('Where the money could go', h`<ul class="o-list">${step ? row(step) : ''}${worthBuying(b).map(row)}</ul>`)}
    ${trouble.length ? section('Other branches', h`<ul class="o-list">${trouble.map(row)}</ul>`) : ''}
    ${quiet && b.week > 1 ? empty('No requests this week.') : ''}
    ${fresh.length ? section('New this week', h`<ul class="o-list">${fresh.map((s) => row({ level: 'info', text: s.name, detail: SYSTEM_NOTES[s.system]! }))}</ul>`) : ''}
    ${news.length || seasonal ? section('Around town', h`<ul class="o-list">${seasonal ? row({ level: 'info', text: seasonal.title, detail: seasonal.text }) : ''}${news.map((e) => row({ level: 'info', text: e.title, detail: `${e.detail}${e.demand !== 1 ? ` Demand ${e.demand > 1 ? '+' : '−'}${Math.abs(Math.round((e.demand - 1) * 100))}%.` : ''}` }))}</ul>`) : ''}`;
}
