# Handoff: review the game with fresh subagents until it scores 9.5/10

## Goal
Kuro Matcha is a cafe tycoon: the team runs the cafe, the player spends the money and grows from 1 to 100 cafes. The user asked: "review with a couple of new subagents: iterate until it is 9.5/10 in terms of ease of play, ui enjoyability, and progression every 5-10 seconds".

Loop: two **new** reviewer subagents play a frozen build and score it, you fix what they find, then two more new reviewers score again. Stop when all three scores are 9.5 or more from both. Report honestly if it does not get there.

## Done
- `c894326`: seven tabs, pictures on everything, selling at a loss, Books, and the round 1 fixes: next-step card, live cash, tip jar, seats and ambience bring guests, picture report, Map buy button in reach.
- Round 1 scores, before those fixes:

| | Designer | First-time player |
|---|---|---|
| Ease | 5.4 | 5.0 |
| UI | 6.3 | 6.8 |
| Progression | 3.6 | 3.0 |

- Round 2 started locally and was stopped. It gave **no scores**. There are no findings from the designer. The player only covered week 1 and the seven tabs. These notes are unverified:
  1. Cash drops by about $4,600 on opening with no explanation on screen. A `billsPaid` toast exists in `src/ui/office/toasts.ts`; check whether it ever shows (a phase change clears toasts, so event order is a suspect).
  2. No reward for the first 9 s after opening. First guests could come sooner (`arrivalTimes` in `src/sim/shift/arrivals.ts`).
  3. The guest icons beside "Ready to open" have no number or label.
  4. The locked "Learn" button on a drink gives no visible reason.
  5. The tip jar's "+$80" is unclear.
  6. The rating fell 4.4 to 4.3 while the report said "A good first week, boss!".
  7. The Supply panel hides half the cafe; Equipment is narrower.
  8. Reviews and Books are nearly empty in week 1.
  9. "Sound on" could be a state or an action. A speaker icon would be clearer.
  - Keep: the 3D cafe and characters, item cards with small effect badges, one suggested purchase with one big Open button, the grey-to-colour map, the payout rhythm.

## Decisions
- About 80% graphics, 20% words. Tabs are fixed: Supply, Staff, Equipment, Decoration, Reviews, Books, Map, plus the timer. Everything else was removed on purpose.
- `src/sim/business/till.ts` pays takings and bills into cash during the week. The close still counts the week in full, so `closeTill` takes the early money back first. A save of an open week stores the cash without it.
- Branch `costGrowth` went from 1.4 to 1.55 to offset the extra guests.
- Manager and district-rule code in the sim no longer has a UI. Removing it was offered, not requested.

## Current state
- Branch `main`. Before the commit: 71/71 e2e, build and typecheck passed on macOS.
- `npm run balance -- --seeds 3` passes all three checks. Investor: 2nd cafe week 3, 10th week 15, 50th week 29, 100th week 56. A player who only buys cafes had 50 by week 60 and never reached 100.
- Pace over weeks 1-3 at the default 2x: median gap 4.3 s, p90 7.9 s, longest 12 s, 5% over 10 s. This counts drinks served, star ratings, tip jar, other branches' takings, purchases and week ends.
- Not checked: Linux. `playwright.config.ts` uses installed Chrome with `--use-angle=metal`, which is macOS only. The cloud machine probably needs other flags; keep the macOS setup working for the user.

## Next steps
1. Run round 2: build a frozen copy (`OUT_DIR=<temp dir> npx vite build`), serve it, and give it to two new reviewer subagents. One is a first-time player for weeks 1-5. One is a UI and progression designer for every tab at 1440x900 and 1280x720, early, middle (`office-rich`) and big (`district-full`) games. Ask each for three scores with one decimal, pacing numbers, and at most 12 ranked issues with fixes, marked bug or taste. Do not tell them earlier scores or what changed, and ask for calibrated scores.
2. Fix the issues, tests first. Run the whole e2e suite, build and balance.
3. Repeat with new reviewers.
4. Final report: scores per round, what changed, the effect on balance, and what the user should check by eye.

## Open questions
None.

## User preferences
- Work on `main`; the user chose this for the handoff. Every push to `main` deploys to GitHub Pages, so push only when tests and build pass.
- Terse and direct. Lead with the answer. No recap, no filler.
- E2e tests over unit tests, written before the code. Verify by running.
- The user checks visuals by eye; reviewer subagents were asked for in this task.
- No code comments unless they record business context the code cannot show.
- Do not hard-wrap PR text. Never post a review to GitHub without asking.
- Split slow test runs into shards that run at the same time, with a different `E2E_PORT` for each. Keep measuring scripts to about a minute, without overloading the machine or making results less reliable.

## Review scripts
The page exposes `window.__game` with `?test&seed=1&speed=0`: `state`, `dispatch`, `step`, `stepUntil`, `events`, `clearEvents`, `load`, `newState`, `edit`, `completeShift`. Without `speed=0` the clock runs in real time.

`lib.mjs` (set the repo path, and the Chrome flags on Linux):
```js
import { createRequire } from 'node:module';
const { chromium } = createRequire('<repo>/')('@playwright/test');
export async function game({ url = process.env.URL ?? 'http://localhost:4500', query = 'test&seed=1&speed=0', w = 1440, h = 900 } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e)));
  await page.goto(`${url}/?${query}`);
  await page.waitForSelector('html[data-ready]');
  return { browser, page };
}
```

`pace.mjs`, run as `URL=... KINDS=drinkServed,guestRated,tipJar,branchTill,purchase,weekClosed node pace.mjs 3`:
```js
// node pace.mjs [weeks]   plays from week 1 like a sensible player and prints how many REAL seconds pass between visible progress moments at the default speed
import { game } from './lib.mjs';
const weeks = Number(process.argv[2] ?? 4), { browser, page } = await game();
await page.getByTestId('new-game').click().catch(() => {});
const r = await page.evaluate((weeks) => {
  const g = window.__game, speed = g.state().settings.speed, log = []; let real = 0, n = 0, rounds = 0, stuck = ''; const refused = [];
  g.clearEvents(); g.dispatch({ type: 'office/startShift' });
  // stepUntil runs ticks without drawing, so weeks take seconds. The callback runs once per tick (1/60 s of game time).
  let wake = 0;
  while (g.state().business.week <= weeks && real < 3000) {
    g.stepUntil((s) => {
      if (++n % 15 === 0) { const e = g.events(); if (e.length) { for (const x of e) log.push({ t: +real.toFixed(2), type: x.type, week: s.business.week }); g.clearEvents(); } }
      real += (1 / 60) / Math.max(1, speed);
      return s.phase === 'office' && s.business.inbox.length > 0 || s.business.week > weeks || real - wake > 20;
    }, 600);
    wake = real;
    const b = g.state().business;
    if (++rounds > 60) { stuck = JSON.stringify({ phase: g.state().phase, week: b.week, real, inbox: b.inbox, auto: g.state().auto }); break; }
    for (const i of b.inbox) { const r = g.dispatch({ type: 'office/resolveInbox', itemId: i.id, choiceId: i.defaultChoiceId }); if (!r.ok) refused.push(r.reason); }
    if (b.cash > 5000 && g.state().phase === "office") g.dispatch({ type: 'office/buyCourse' });
  }
  return { speed, log, real, stuck, refused };
}, weeks);
await browser.close();
if (r.stuck) console.log('STUCK', r.stuck); if (r.refused.length) console.log('REFUSED', r.refused.slice(0, 5));
const by = {}; for (const x of r.log) by[x.type] = (by[x.type] ?? 0) + 1;
console.log('speed', r.speed, 'real seconds', r.real.toFixed(0)); console.log(by);
const kinds = (process.env.KINDS ?? 'drinkServed,purchase,weekClosed,milestone,branchOpened,districtUnlocked,reviewPosted,goalReached,levelUp').split(',');
const t = r.log.filter((x) => kinds.includes(x.type)).map((x) => x.t), gaps = t.slice(1).map((x, i) => +(x - t[i]).toFixed(1)).sort((a, b) => b - a);
console.log('progress moments', t.length, 'median gap', gaps[Math.floor(gaps.length / 2)], 'p90', gaps[Math.floor(gaps.length * 0.1)], 'longest', gaps.slice(0, 8), 'share of gaps over 10 s', (gaps.filter((x) => x > 10).length / gaps.length).toFixed(2));
```
