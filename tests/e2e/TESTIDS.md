# data-testid contract

The e2e tests click and read only these. Buttons must be real `<button>`s and use the `disabled` attribute when the action is not allowed.

Tests run with `?test&seed=1&speed=0`: the clock only moves when a test calls `__game.step`, so no UI may need real time to become clickable (keep entry animations under 200 ms and never block pointer events with them).

## Shell (src/shell.ts, done)
`mute`, `pause-overlay`, `resume`, `notice`, `notice-close`, `storage-warning`, `webgl-message`, `game-canvas`

## Shift UI (src/ui/shift)
`shift-ui`: root of the bubbles and news over the live cafe. Nothing in it is clickable.

## Office UI (src/ui/office)
| id | what |
|---|---|
| `office-ui` | Root of phases `office` and `shift` |
| `run-card`, `run-status`, `clock` | Corner card: countdown before the doors open, then the time of day |
| `card-more`, `till` | Unfolds takings, guests, mood, news, `perk` and `treat` |
| `see-report` | The week is over behind an open menu: closes the menu and shows the report |
| `next-step`, `step-buy`, `step-wait` | The one thing to save for. `data-step` names it, `step-buy` buys it in one click (gold when little is left after it, disabled for 1.1 s after a change and for as long as somebody keeps clicking it), `step-wait` shows the condition that is still open in `data-have` |
| `chance`, `chance-0`, `chance-1`, `chance-folded` | Open week: somebody at the door with two offers, one line while a menu is open. Off in tests while `eventChance` is 0, unless `chances` is set |
| `go-request` | Closes the menu to show the open request |
| `cash-steps` | Report details and Books: from the cash at the start of the week to the cash now, one `data-value` each |
| `trouble`, `next-problem`, `help-all` | Map: walk through the struggling cafes, or pay for help in all of them |
| `cash-flow` | Weekly report: cash when the doors closed and now, in `data-before` and `data-after` |
| `report-part` | Weekly report: three amounts that add up to the profit, in `data-value` |
| `opening` | Grand opening week: average drink quality so far, in `data-value` |
| `raise-staff` | Staff: keeps somebody who may quit |
| `cafe-name` | The cafe on screen, on the corner card |
| `perk`, `perk-buy`, `perks-<district>` | A district upgrade beside the next step, and how many a district has, in `data-have` on the Map |
| `treat`, `treat-buy` | Something small to buy while the next step is out of reach |
| `costs` | Open week: what sales already paid of wages, rent, stock and tax, in `data-have` |
| `quality` | Header: drink quality |
| `help-branch`, `visit-branch` | Map, on an owned cafe: pay for help when it struggles, or make it the cafe on screen (the first click shows what both cafes gain and lose). While the doors are open the move waits until the week closes |
| `barista-next`, `keep-barista` | Map, during a week: the cafe the barista goes to next, and the button on the current cafe that cancels it |
| `report-worked` | Weekly report: what was bought for this week |
| `tip-jar` | Stars from guests in `data-have`. Enabled when full: a tap pays out |
| `expected-guests` | Guests to expect this week, in `data-value` |
| `hold-week`, `hold-report` | Stop or release the countdown |
| `hint` | Pointer for beginners: `data-step` is `floor` or `barista` in week 1, `team` in week 3 |
| `speed-1`, `speed-2`, `speed-4`, `speed-8`, `pause` | Pace |
| `cash`, `close-panel` | Header cash, folds the panel away |
| `buy-course` | The next barista course. Click the head barista |
| `new-game`, `continue` | Title. `continue` only with a save. `new-game` is also on the game over screen |
| `start-shift` | Opens now instead of waiting. Reads "Open anyway" while somebody asks. Visible in phase `office`, beside every menu |
| `tab-shop`, `tab-menu`, `tab-staff`, `tab-supply`, `tab-reviews`, `tab-books`, `tab-city` | Round buttons. Each opens a menu with its own design and closes it again. `tab-city` is the Map |
| `shelf-back`, `shelf-on` | Roll the shelves of the shop |
| `mate-<role>` | Team: opens the person, or the applicants for an empty role |
| `open-bank`, `loan-<amount>` | The plus on the cash, and the amounts at the bank |
| `investor`, `sell-shares`, `buy-shares` | Investor at the bank, with the share sold in `data-share` |
| `dock`, `dock-close` | Actions for what was clicked in the room, or the applicants for an empty role |
| `build-<kind>` | Buys a piece for the clicked floor tile |
| `staff-promote`, `staff-raise`, `staff-fire`, `hire-<applicantId>`, `bubble-<role>` | Staff. Firing takes two clicks. A bubble marks an empty role or someone who may quit |
| `dock-staff`, `dock-look` | From a person to the team board or the mirror |
| `week-stars` | Stars for the week in `data-stars`, each with its reason |
| `furniture-<kind>`, `floor-<id>`, `wall-<id>` | Buys. A piece goes in the first free spot. All are in the Shop |
| `sell-<kind>`, `sell-upgrade-<upgradeId>` | Sells for half. The first click shows the loss, the second sells |
| `decorate-status`, `decorate-reason`, `seats`, `ambience` | Totals, and why the piece in hand does not fit |
| `furniture-upgrade` | Raises the piece in hand by a level, up to 3 |
| `undo` | On the message after buying a piece: full price back |
| `keep-game`, `erase-game` | Title: the answers after `new-game` when there is a save |
| `level`, `sign-<district>` | Cafe count in the header opens the Map. A signpost picks the next free plot |
| `decorate-turn`, `decorate-sell`, `decorate-cancel` | Actions for the piece in hand |
| `avatar-<part>-<name>` | Parts: `hair`, `hat`, `hairColor`, `hatColor`, `top`, `bottom`, `apron` |
| `take-loan`, `repay-loan`, `go-loan` | Loan at the bank, and the way there from the timer when cash is below zero |
| `books-profit`, `books-cash`, `books-part-<id>`, `books-loss`, `books-trend-<profit\|cash\|invested>`, `books-capex-<line>`, `books-capex-week`, `books-details`, `books-all`, `books-branch-<branchId>` | Books. A part carries its cost in `data-value` |
| `inbox-item` | The first open request, above the timer. `data-kind` is its event kind |
| `inbox-choice-<choiceId>` | Inside an `inbox-item` |
| `buy-upgrade-<upgradeId>`, `buy-recipe-<drinkId>` | Shop and Menu, one click buys |
| `tile-<id>` | Picture tile: upgrades, drinks, courses, suppliers, matcha grades and stock. Its `aria-label` holds the full description |
| `speaker`, `says` | Face and speech bubble inside an `inbox-item` or a `review-<reviewId>` |
| `menu-<drinkId>` | Supply tab, one per owned drink, with `data-available="true"` or `"false"` from `menuFor` |
| `site-<district>-<site>`, `site-payback` | Map: ten plots on the signpost of each district that is open or for sale, and the weeks until the chosen one pays back |
| `buy-site` | Map tab, buys the selected site. `disabled` plus the reason in `site-reason` when `canBuySite` fails |
| `show-contracts` | Stock, unfolds the prices you can fix |
| `policy-pay-below`, `policy-pay-market`, `policy-pay-above` | Staff tab, company-wide pay, from week 3 |
| `review-<reviewId>` | Reviews tab |
| `report`, `report-profit`, `report-new`, `close-report` | Weekly report: the result, and what is new next week |
| `report-details`, `report-branch-<branchId>` | Opens the full table, which holds one row per branch |
| `ending`, `continue-after-ending` | Ending overlay |
| `gameover` | Game over screen |
