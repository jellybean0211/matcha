# Handoff: raise Kuro Matcha to 9.5/10 for graphics and ease of play

## Goal
The user asked: "test play the game with 5 subagents, make the game's graphics better and easier to play, iterate until it is at least 9.5/10 on both aspects". Round 1 of the playtest is done. Nothing it found is fixed yet, except where marked. Then: "commit and push, fix in the cloud".

Taste, in the user's words: "make it more like a game, not a corporate dashboard", "a game like clash of clans", "to add tables click on the ground units, same with staff and hiring", "use different UI design for different menus as well, they should not be tabs, there should be dedicated menu design for each interaction (hiring, raising capital etc.)".

## Done
Branch `feat/kl-game-ui`. No PR yet.
- `665f5b8` KL market in ringgit, KL seasons and districts, investments in Books, play continues when the tab is hidden, click-the-room controls, one design per menu, game skin.
- `610f282` merge of remote `main` (midday offers, district upgrades, cafe looks, costs meter, guest greetings) plus a new investor beside the bank.
- The commit after it: visitor requests fold into the corner card while a menu or a room choice is open; `scripts/playtest.mjs`.

## Decisions
- KL and RM came from the user, and replaced an earlier Singapore dollar idea.
- A new cafe's price is split 50% renovation, 30% rental deposit, 20% equipment (`BRANCH_CAPEX`). My own guess, told to the user, no objection so far.
- Raising capital = bank loan and investor. The user said to do both after I asked whether loans alone were enough. Investor: 10% slices, at most 40%, company value = 14 × average profit of the last 3 weeks, that share of each profitable week's profit as dividend, buy-back at 1.25 × (`INVESTOR` in `src/data.ts`, `finance.ts`, `views/bank.ts`).
- Merge: their mechanics with ringgit prices; their `Staff.lead` became our `Staff.level`; one `office/raise` action; `ticketElasticity` 0 as on `main`.
- `costGrowth` is 1.56. Targets in `scripts/balance.ts`: Investor's 100th cafe in weeks 50 to 75, Expander at least 10 weeks later, Idle never broke. A 3-seed sweep gave week 54 at 1.52 and week 62 at 1.58; 1.56 itself has not been run.
- The countdown keeps running when the tab is hidden or unfocused; that was a user request. Holding it while a menu is open and the player is there does not conflict with it.

## Current state
- `graphics.spec.ts` "graphics lead on every tab" failed after the merge: Reviews, Books and Map have a picture share of 0.57 to 0.60 against a limit of 0.6. Fix it by making those menus more pictorial, not by lowering the limit.
- Testers played an older served build: the Vite server had started before the request-folding fix, so "request card covers menus" is fixed for the Shop (seen in a new screenshot at 1440x900). Check the other menus and sizes. Restart Vite before each round.
- The old kit also shrank the window to 813 px high after the first call, so some overlap findings belong to that height. `scripts/playtest.mjs` sets the size on every call and has `wheel`.
- `TESTIDS.md`, the design spec and `ARCHITECTURE.md` do not mention the investor yet (`investor`, `sell-shares`, `buy-shares`).

Final run, on exactly what is pushed: types clean, 114 of 115 e2e tests pass. The one failure is the picture-share test above.

## Round 1 scores
| Tester | Graphics | Ease |
|---|---|---|
| First-timer | 8.3 | 7.1 |
| Clash of Clans fan | 8.2 | 7.4 |
| Art director | 7.8 | 7.0 |
| Tycoon veteran, mid and late game | 8.1 | 6.4 |
| Impatient, 1280x720 | 8.1 | 6.6 |
| Average | 8.1 | 6.9 |

### Findings: ease (number of testers)
1. (4) Panels cover what was clicked, or each other. The build strip hides the front tiles, the furniture card hides the booth. Shift the camera or float the buttons over the object.
2. (4) Button colours mislead. Affordable prices are tan and look disabled: make them green, unaffordable grey. Refuse is as green as Agree. Fire and its "Sure?" turn green on hover: keep them red. Hire is a red stamp.
3. (3) The week opens, or the report replaces the screen, while a menu is open. Hold both while a menu is open and the player is present.
4. (3) Toasts, coins and stars float over open menus and cover the close button. Give them a free lane.
5. (2) The corner card changes size and content under the cursor. One tester bought an RM12,600 upgrade by accident, one bought two tables with a double click. Fix the button positions and lock the button for about 600 ms after a purchase or a change.
6. Hiring was never found by the first-timer. Team cards do nothing on click; there is no "+ Hire" card there. Roster "Full" costs wages and adds no visible person.
7. The first screen never says that the floor, staff and furniture can be clicked, and hovering a tile shows nothing. Add first-week pointers and a hover highlight.
8. (2) Promote, Raise and Fire are grey in weeks 1 and 2 without a reason. Write "Week 3" on them.
9. Promote shows its fee but not the wage rise (RM485 to RM558 a week). Courses, tools and events do not show their benefit in numbers.
10. "Move here" does not say that the old cafe loses its head barista (cost one tester RM3,336).
11. The Shop ignores the mouse wheel and has no arrows. Clicking outside, or the same round button again, does not close a menu.
12. "Hold/Release", "Keep open (22 s)" and Pause are confusing next to each other. "RM273 to go" while holding enough for the price: say it is safety money.
13. "!" floats over an unhappy person while another one is asking. Use a sad face for mood and "!" for the asker.
14. Turning a piece is lost on Escape. Its icon is a lightning bolt. The MENU board in the room does nothing and the fridge opens Tools; they should open Menu and Stock. A blocked front-edge tile gives no response.
15. Numbers:
    - Investor price ignores cash and is far too low: RM2,860 for 10%, then RM4,257 dividend in the first week; value went from RM28,600 to RM216,000 in a week. The fixture's made-up history adds to this. Include cash, smooth it, show the expected weekly payout.
    - Late districts do not pay back: KLCC RM383,018 for RM2,830 a week, 136 weeks. Raise their earnings and rebalance the growth with `scripts/balance.ts`.
    - Before opening, Menu shows drinks as sold out that are then sold.
    - Loan contract shows RM408 a week, signing charges RM397 (`loanPayment` in `model.ts` against `takeLoan`).
    - Site forecast RM2,970 a week, but the cafe the player runs makes RM17,956: show with and without the head barista.
    - Report reasons do not always add up (-18,948 +6,040 +3,446 against -2,616). Week 16 profit change differs between report and Books (possibly the fixture).
    - "Petaling Street belongs to you" at 6 of 10 cafes. "Losing money" has no cause. The barista advises speed while the card offers better drinks.
16. Report star rules only show on hover.

### Findings: graphics
1. (5) Books and the report details look like accounting. Use coin piles, receipts, characters and outlined bars in game colours. In week 1 Books has no padding, because the page wrapper is missing in the empty state.
2. (2) Stock and the Team budget are near-black slabs. Use wooden shelves, crates and paper notes.
3. The corner card is still a dashboard: clock, chips, two bars, offer, speeds. One big goal bar, the rest behind a click. Monospace digits clash with the chunky font.
4. Rewards miss the room: no reaction of the barista after a course, of staff after a promotion, or at a sold table. Jump, sparkle and coins on the object. Let players tap the full star jar.
5. (3) Long names run under the price button ("Tea ceremony school", "Water and temperature"). Put the price below.
6. (3) "Sell, lose RM600?" is dark on red and overflows. "Sell" and "Hide details" turn dark on dark on hover.
7. (3) Map: about 40% empty grass at 1280 and 1440, small plots, grey names on grey. BLOCKER at 1024x700: only a tiny patch of city shows. Fit the camera to the free area.
8. The street does not look like KL: brownstones, conifers, cherry blossom. Shophouses, five-foot ways, palms, Malay signs.
9. "May quit" card in Team loses its background on the cork.
10. (3) An empty black tooltip sliver above the staff panel; another tooltip is cut off at the bottom of the screen.
11. (3) The sound button covers Pause when the corner card is tall. The "+RM" chip covers the "+" or the rating icon.
12. Win screen: green status balls dominate and the "100" is hidden. Hide the markers, add fireworks.
13. The Look menu shows a flat doll and text-only hair and hat choices.
14. Profit in the report is pale yellow on cream. White cars bloom out. Default browser dropdowns in Team and Stock. At 720 px the report cuts off "New" and "Bought". At 1024 the request bubble is one word wide. The UI does not scale at 1920. New cafes share one furniture layout.

### Keep
The brick room and street, evening and night light, rain with umbrellas, new-cafe flight, week-done stars, shop awning, chalkboard, phone reviews, bank desk, résumés, build grid with ghost, map with bulk buy and districts gaining colour, the 100-cafe night flyover.

## Next steps
1. Fix the shared ease findings (1 to 14), then the numbers (15). Write the e2e test first for behaviour.
2. Fix the graphics findings, starting with Books, Stock, the corner card and rewards in the room.
3. Update `TESTIDS.md`, the design spec and `ARCHITECTURE.md`. Run `npx tsc --noEmit`, the full Playwright suite and `scripts/balance.ts` (`--only Investor|Expander|Idle` in parallel).
4. Playtest again with 5 subagents, the same five roles, without telling them the 9.5 target or the earlier scores. Use a strict scale: 10 = Clash of Clans or Two Point Hospital polish, 8 = good commercial game, 6 = decent indie prototype. They judge only what a player sees, click only what they saw in a screenshot, and report each problem with a fix as BLOCKER, MAJOR or MINOR. States: `/?test&fixture=NAME&seed=1` with office-rich, district-full, empire-12, empire-99, or `/` for a new game.
   Without a GPU each frame takes seconds. If motion and light cannot be judged fairly there, say so instead of inventing a score.
5. Repeat until both averages reach 9.5. If they stall, report the honest scores and what holds them back.
6. Open the PR against `main`. The user already asked for it. Do not merge: pushing `main` deploys to GitHub Pages.

## Open questions
- None that block the fixes.
- For the PR title: the user's format is `[<ticket-id>] <type>: <summary>` and no ticket is known. Ask when you get there.

## User preferences
- Replies terse and direct, answer first. Prefer lists and tables.
- E2e tests before unit tests, written before the code. Verify by running.
- UI is normally checked by the user by eye; for this task they asked for subagents to playtest.
- Comments only for business context the code cannot show.
- PR text: no hard wraps inside a paragraph, terse, for senior engineers. Never review PRs or post reviews under the user's account.
- Split slow commands into independent parts and run them at the same time. Keep running every check.
- Never push to `main`.
