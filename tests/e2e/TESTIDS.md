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
| `run-card`, `run-status`, `clock`, `till` | Corner card: countdown before the doors open, then the live numbers |
| `hold-week`, `hold-report` | Stop or release the countdown |
| `speed-1`, `speed-2`, `speed-4`, `speed-8`, `pause` | Pace |
| `cash`, `close-panel` | Header cash, folds the panel away |
| `buy-course`, `desk-course` | The next barista course, on Staff and on the Desk |
| `new-game`, `continue` | Title. `continue` only with a save. `new-game` is also on the game over screen |
| `start-shift` | Opens now instead of waiting. Visible in phase `office`, on every tab |
| `tab-inbox`, `tab-staff`, `tab-supply`, `tab-reviews`, `tab-books`, `tab-shop`, `tab-city` | Tabs |
| `tab-decorate`, `tab-policies` | Tabs. Decorate switches to the room view |
| `decorate-room`, `decorate-you` | Parts of the Decorate tab |
| `furniture-<kind>`, `floor-<id>`, `wall-<id>` | Decorate catalogue. A piece is bought and placed in the first free spot, a finish is bought at once |
| `decorate-status`, `decorate-reason`, `seats`, `ambience` | Totals, and why the piece in hand does not fit |
| `decorate-turn`, `decorate-sell`, `decorate-cancel` | Actions for the piece in hand |
| `avatar-<part>-<name>` | Parts: `hair`, `hat`, `hairColor`, `hatColor`, `top`, `bottom`, `apron` |
| `take-loan`, `repay-loan` | Books |
| `inbox-item` | One per decision |
| `inbox-choice-<choiceId>` | Inside an `inbox-item` |
| `buy-upgrade-<upgradeId>`, `buy-recipe-<drinkId>` | Shop tab, one click buys |
| `menu-<drinkId>` | Shop tab, one per owned drink, with `data-available="true"` or `"false"` from `menuFor` |
| `site-<district>-<site>` | City tab. One button per site of the 10 × 10 grid. All are in the DOM and can be scrolled to |
| `buy-site` | City tab, buys the selected site. `disabled` plus the reason in `site-reason` when `canBuySite` fails |
| `policy-pay-below`, `policy-pay-market`, `policy-pay-above` | Staff tab, company-wide pay. Usable from week 3 with one branch |
| `review-<reviewId>` | Reviews tab |
| `report`, `report-branch-<branchId>`, `close-report` | Weekly report |
| `ending`, `continue-after-ending` | Ending overlay |
| `gameover` | Game over screen |
