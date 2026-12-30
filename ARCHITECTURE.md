# Kuro Matcha: how it fits together

Rules: `docs/superpowers/specs/2026-12-27-matcha-cafe-design.md`. Types: `src/contract.ts`. Numbers: `src/data.ts`. Derived rules (costs, "can I buy this", menus, reorder amounts): `src/selectors.ts`. Never repeat a number or rule from those files.

## Folders
Room rules (grid, stations, furniture, seats, paths): `src/floor.ts`, used by both sims, the cafe and the UI.
| Path | Entry export | Owner |
|---|---|---|
| `src/sim/shift/` | `shiftSim: ShiftSim` | Shift sim |
| `src/sim/business/`, `src/content/` | `businessSim: BusinessSim`, `content: Content` | Business sim |
| `src/world/city/`, `src/world/map/` | `createCity`, `createMap` | City + map |
| `src/world/cafe/` | `createCafe` | Cafe |
| `src/ui/shift/`, `src/audio/` | `createShiftUi`, `createAudio` | Shift UI + audio |
| `src/ui/office/` | `createOfficeUi` (title, office, report, ending, game over) | Office UI |
| Everything else | contract, data, selectors, bricks, render, main, shell, tests | Foundation, then integrator |

Write only in your own folders. If a shared file is wrong, work around it locally and report it.
`factory.ts` in each sim is used by fixtures and tests: extend it, but keep its exports.

## State slices
| Slice | Written by |
|---|---|
| `shift` | shift sim (`main` creates and clears it) |
| `business` | business sim |
| `phase` | business sim: `report`, `gameover`, `ending`, back to `office`. main: `title`, `shift` |
| `clock`, `settings`, `boot`, `view` | main |

World, UI and audio only read. State objects are replaced on load, so never keep a reference between frames. On the `stateReplaced` event, drop everything cached.

## One week
```
office ─startShift─► business.prepareShift ─ShiftSetup─► shift.create ─► phase shift
                                                              │ tick × 60/s, status running → closing → done
office ◄─closeReport─ phase report ◄─ business.finishShift ◄──┘ ShiftResult
```
- `main` runs the loop by itself: `state.auto` counts real seconds, then opens the week or closes the report. It waits while `held`, and in the office while the inbox has a request.
- `src/sim/shift/barista.ts` works the bar through the same `shift/*` actions a hand would use. Its skill is `baristaSkill(b)`, bought with `office/buyCourse`. `overrides.manualBar` stops it, so tests can check single steps.
- `office/*` actions work during a shift. The open cafe keeps the setup it started with, so purchases there count from the next week.
- `STAFF_CHOICE` in `decisions.ts` lists what the team settles without asking. Only spending questions reach the inbox.
- Shift money is per cup and stock is in portions. Business multiplies by 100 (`ORDERS_PER_CUSTOMER`).
- `finishShift` order: house standard with this shift, then branches, stock used, waste, wages, reviews and rating, loan and tax, cash, forced sale, events, arrivals and lateness for the new week, `week + 1`, new inbox.
- A forced sale returns half of `branch.cost`. A late order slips one week, once.
- A reported review resolves at once. Fake: `removed`. Real: stays, and rating and trust fall now.
- A review with a negative cause has at most 3 stars.
- `till.ts`: each sale first pays a share of the week's costs (`due`), the rest goes to cash at once. The close still counts the week in full, so `closeTill` takes the early money back first.
- `chances.ts`: two offers per open week. Both answers pay and ignoring them costs nothing, so a week still runs by itself.
- `business.owed` holds bills above what the week set aside. They join the next week's costs, so cash only falls when the boss buys something. The books already count them.
- `goHome` in `empire.ts` moves the camera to another cafe. Each cafe keeps its own free floor and wall; bought finishes come along.
- Policy fields work before the `policies` system: `pay`, `training`, `roster` once `hiring` is unlocked, `supplier` once `suppliers` is, `matchaGrade` always. `policies` adds the rest and district overrides.
- `auto.busy` is set by the office UI while a menu or a choice is open. `main` then neither opens nor closes a week, unless the boss is away.
- `view.hover` and `view.portrait` come from the office UI: the tile under the pointer and the close-up for the mirror. `UiContext.pan` slides the picture; projection and picking follow it.
- `src/render/photos.ts` takes pictures of the 3D models for the menus, one per frame after the start, and portraits on demand. The drawings in `art.ts` stand in until then.
- `priceMultiplier` is for what guests pay, `districtMultiplier` for rent, wages and goods.
- `src/sim/business/finance.ts`: loan and investor. The investor's price and share rules are in `selectors.ts`.
- `autoOrder`, `autoHire` and `autoService` are always on in play. No screen turns them off; tests do.

## Frame order
1. Fixed ticks of 1/60 s: `shiftSim.tick`, close the shift if done, then deliver events.
2. `makeView` (hour, night, season), `setNight`.
3. World `update`, UI `update`, audio, shell, camera, hover pick, render with tilt-shift and bloom.

Actions apply at once, between ticks. Events are delivered after the tick or action that raised them. A refused action raises `actionRejected` with a reason.
main saves after every accepted office action and after each week closes. A save made during a shift is stored as the office before it: that week restarts, the purchases stay.

## Space
Units are studs. City and cafe share one scene; the map has its own and brings its own lights and sky.
```
        z = -22 ┌──── cafe lot x -14..14 ────┐   city leaves it empty
                │ row 0 stations, row 1 lane │   13 x 10 cells of 2 studs, see src/floor.ts
                │ rows 3..8 furniture        │
        z =   0 └── door col 6, faces +z ────┘
        z 0..8    pavement (x -14..14, z 0..6 belongs to the cafe: door queue, terrace)
        z 8..24   road, runs along x
        z 24..32  far pavement
        z > 32    far side: keep a low park at x -24..40 so the street camera sees the cafe
```
Pavement top is y = 0. The street camera sits at +x +z, so the street runs diagonally on screen. City owns sun, sky, fog, `scene.background` and shadows (cover the cafe). Cafe owns only its interior lights. The `counter` view is the tilted third-person view into the open room, from +x +z towards -x -z. Roof, front wall and +x wall are hidden in it, and nothing in the city may block it.
Set `anchors.<view>` once and mutate it to move a camera; main reads it each frame.

## Run
| Command | Use |
|---|---|
| `npm run dev` | Game at :5173. Another port: `PORT=5180 npm run dev` |
| `/dev.html?module=cafe` | One module alone: `bricks city street cafe map shift-ui office-ui`, plus `&fixture= &camera= &hour=19 &season=monsoon &weather=rain &district=4 &orbit` |
| `/?fixture=shift-busy` | Whole game from a prepared state. Names in `src/fixtures.ts` |
| `npm run typecheck` | All code. While others work, filter: `npx tsc --noEmit \| grep src/ui/shift` |
| `npm run build` | One file, `dist/index.html`. Set `OUT_DIR` if others build too |
| `E2E_PORT=4321 npm run test:e2e -- -g "^3\."` | Playwright in installed Chrome. Pick your own port. Ids in `tests/e2e/TESTIDS.md` |
| `npm run balance -- --verbose` | Plays runs with the real barista and business rules. Fails when an investor's 100th cafe is outside weeks 50–75 |

`?test&seed=1&speed=10` exposes `window.__game` (`src/testHook.ts`): `state`, `dispatch`, `step`, `stepUntil`, `load`, `completeShift`, `events`, `clickPoint`. `speed=0` freezes the clock. Test mode turns off bloom and blur, and passes `lowDetail`.
`business.overrides` forces guests, situations and chances for tests. Both sims must obey it.
