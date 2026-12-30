# Kuro Matcha: design

Matcha cafe tycoon in the browser. You are the boss: the team makes, serves, cleans, orders and repairs. You only decide where the money goes. Turn a profit at one black brick cafe on a toy-brick street, then grow it to 100 branches.

"Kuro" (black) is a working title.

## Decisions

| Topic | Decision |
|---|---|
| Goal | Turn a profit, expand, and reach 100 branches |
| Gameplay | No hands-on tasks. Weeks run on their own, and you spend at any time |
| Drinks | A head barista makes them. Paid courses raise the quality, which every branch copies |
| View | Third person, like classic isometric restaurant games. You watch your team in an open, cutaway cafe |
| Realism | Real cafe cost structure and causes. Time and fit-out costs are compressed |
| Time | One shift stands for one business week. One customer on screen stands for 100 orders |
| Theme | Black cafe and black UI. The city cycles through day and night |
| Reference | Toy-brick street: studs, chibi-style people, cars, awnings, tilt-shift |
| Branding | Original models and signs. No LEGO logos, names or real shop names |
| Platform | Desktop browser, mouse + keyboard. Touch is out of scope |

## Game loop

```
 ┌───────────────────── next week ─────────────────────┐
 ▼                                                     │
Desk (6 s) ──► Open (180 s) ──────► Weekly report ──► Desk
requests for   the team works,      P&L, reviews,     closes after
money wait     you watch or spend   what went wrong   10 s
```

- The first week waits for you. After that every pause counts down in real seconds. The stop button on the card halts it. While you are there with a menu or a choice open, the week neither opens nor closes.
- Speed is 1×, 2×, 4× or 8×.
- What you buy while the cafe is open counts from the next week.

- A year is 52 weeks: four seasons of 13 weeks.
- Starting cash is RM17,000. A bank loan of up to RM17,000 is available at 24% a year, repaid over 26 weeks.
- An investor buys the company in slices of 10%, at most 40%, after 3 weeks of history with a profit. The company is worth its cash plus 26 weeks of profit, averaged over 5 weeks. The investor gets that share of every profitable week. Buying back costs 1.25 times the price.
- A full star jar waits for a tap. Untouched, the team empties it a little later.
- A second branch needs two profitable weeks first. Landlords want proof.
- Two weeks in a row with negative cash force a sale of your newest branch at half its cost. With only one branch left, the run ends.

### Keeping 100 branches playable

- **Inbox:** at most 3 requests for money per week, picked by how much is at stake. The team settles no-shows, repairs, bad batches and late trucks and sends you the bill.
- **Policies** cover pay, training, stock levels, suppliers and review replies. They apply to every branch and can be overridden per district. Except on the low stock level, the cafe on screen orders enough for everybody who is expected that week.
- **The head barista** can be sent to another cafe. During a week the move waits until it closes.
- **District managers** unlock at 5 branches. Each costs RM100 per branch per week and handles minor problems.
- **Systems arrive in stages**, so the first week has few choices:

| Unlock | System |
|---|---|
| Week 1 | Drinks, stock, rent, reviews |
| Week 2 | Difficult customers, a budget for bad reviews |
| Week 3 | Hiring, pay, rosters |
| Week 5 | Supplier choice, contracts, equipment wear |
| 2 branches | Policies, staff-run branches |
| 5 branches | District managers, inspections |
| 10 branches | Central warehouse, bulk contracts, rival chain |

Seasons and weather run from week 1.

## Money

Money is in ringgit, at Kuala Lumpur prices. Base weekly P&L for one branch in district 1, at a 4.4-star rating:

| Line | Per week |
|---|---|
| Sales: 900 orders × RM12 | RM10,800 |
| Ingredients and packaging: RM3.50 per order | −RM3,150 |
| Wages: 3 staff at RM2,000 a month | −RM1,385 |
| Rent: RM13,000 a month | −RM3,000 |
| Power, water, card fees, insurance | −RM1,200 |
| **Profit before tax and surprises** | **RM2,065 (19%)** |

- Tax is 20% of profit in profitable weeks.
- Books also show investments: renovation, rental deposit, equipment, menu and decor. A new cafe costs 50% renovation, 30% deposit, 20% equipment. They are not part of the weekly profit.
- A promotion costs RM900 times the current level, adds 15% pay and lifts skill. Staff have three levels. A raise is 5% pay for better morale.
- Prices and costs scale with the district multiplier.
- The weekly report shows this P&L for each branch and the whole company, and names the biggest cause of each change.

## Empire

The city has 10 districts with 10 branch sites each. You fill one district before the next one opens. In order: TTDI, Desa ParkCity, Petaling Street, Petaling Jaya, Chow Kit, Port Klang, Bukit Bintang, Mont Kiara, KL Sentral, KLCC.

| Rule | Value |
|---|---|
| Cost of a branch | RM7,000 × 1.71^(district − 1). About RM875,000 in district 10. A cafe there earns its price back within a year. Opening stock is included |
| District multiplier | 1.0 in district 1, +0.05 per district, 1.45 in district 10 |
| Drink prices | District multiplier × (1 + 0.13 per district), so guests in the dear districts carry the dear sites |
| Opening ramp | 80% of normal demand in week 1, 90% in week 2, then 100% |
| Branch drink quality | 60% house standard + 40% staff skill |
| House standard | The head barista's average drink quality over the last 3 weeks, 0–1 |

- **Grand opening:** the first branch in each new district is opened by your head barista. It needs 0.7 average quality before you can buy more sites there. They retry each week, and a course is the surest help.
- You can buy several branches per week, but only one grand opening per week.
- Each district has its own street: colours, buildings, signs and props. The black cafe stays the same everywhere.
- **City map:** a brick model of the whole city. Each new branch drops in as a small black cafe. Its light shows its state: green for healthy, amber for a problem, red for losing money.
- **Milestones:** 1, 5, 10, 25, 50, 75 and 100 branches each add a visible change to your cafe or the map.
- **Ending:** branch 100 triggers a night flyover of the full city with every cafe lit. You can keep playing after it.

### Pacing

From `npm run balance`, which plays whole runs with the real barista and rules. Median of 3 seeds.

| Boss | Spends on | 10 branches | 50 branches | 100 branches |
|---|---|---|---|---|
| Investor | Courses, upgrades, recipes, managers and cafes | Week 23 | Week 39 | Week 56 |
| Expander | Cafes only | Week 19 | Week 67 | Week 89 |
| Idle | Nothing | Never | Never | Never |

## Labor

Each branch needs 3 staff. Each has a name, skill, speed, morale and wage.

| Lever | Effect |
|---|---|
| Pay: below, at or above market (−15%, 0, +15%) | Changes morale, applicants and how often people quit |
| Training: RM100 per person per week | Raises skill over time |
| Rosters: lean, normal, full | Lean saves a third of wages but hurts service and morale |

- Low morale leads to sick days, mistakes and resignations. New hires start at lower skill and take 3 weeks to settle.
- Events: no-shows, raise requests, poaching by the rival, staff conflict, a star employee ready for promotion.
- **At your own branch,** staff take orders, clear cups and wash up. They never make drinks. If someone is missing, the barista covers for them and drinks take longer. Vacancies are filled for you.
- Underpaying is never a winning strategy: it costs more in turnover than it saves.

## Supply chain

| Item | Used in | Cost per order | Lead time | Shelf life |
|---|---|---|---|---|
| Matcha, daily grade | All matcha drinks | RM1.20 | 2 weeks | 8 weeks |
| Matcha, premium grade | All matcha drinks | RM2.10 | 2 weeks | 8 weeks |
| Hojicha | Hojicha latte | RM1.40 | 2 weeks | 8 weeks |
| Milk | Lattes | RM0.85 | Same week | 1 week |
| Strawberries | Strawberry matcha | RM1.70 | Same week | 1 week |
| Black sesame | Kuro latte | RM1.00 | 1 week | 12 weeks |
| Cups and packaging | Every order | RM0.70 | 1 week | None |

- Premium matcha adds 0.05 to drink quality.
- Three fictional suppliers trade off price, reliability and quality. Contracts fix a price for 13 weeks. Buying on the spot follows the market.
- Events: late shipments, a poor harvest, a price spike, a bad batch to refuse or accept, milk spoiled by a broken fridge.
- An emergency order arrives the same week at double price.
- Expired stock is binned and shown as waste in the P&L.
- The warehouse at 10 branches cuts ingredient costs 10% and shares stock between branches.
- Week 1 starts with 2 weeks of stock, so the first order is never too late.

## The room

The shift is played in a tilted, third-person view into the cafe. The roof and the two front walls are cut away. The street stays visible around it.

```
 back wall   sink  shelf  matcha  kettle  whisk  milk  toppings  bin
             ─────────────── working lane ───────────────
                 tables, plants and decor on a 2-stud grid
                               door
                        street and pavement
```

- **The head barista** walks between stations and makes the drinks, most impatient guest first.
- **Serving is automatic.** A finished drink goes to its guest by itself and the money comes in at once.
- **Guests** come in, sit down and show their order in a bubble. Staff take orders at the table, clear up and wash.
- If every seat is taken, up to 4 guests wait outside at half patience loss. After that, new guests walk past.
- Mouse wheel zooms. The camera follows the barista gently when zoomed in.
- Walking speed is 10 studs per second. A full drink adds about 4 seconds of walking.

### Decorating

The room is the menu. There is no dashboard.

- Click a floor tile to build there, a piece to move, turn or sell it, a person to promote, raise or fire them, an empty role to hire. The head barista leads to courses, looks and the team.
- Every menu has its own design: market stall, chalkboard, wooden storeroom, phone, scrapbook, bank desk, the city itself with signposts, cork board, mirror beside the real barista, desk of résumés.
- The picture slides so that what you clicked stays clear of its buttons. A click beside a menu, its own round button or Esc closes it.
- In week 1 a hand points at the floor, then at the barista. In week 3 it points at the team.
- A button that slides under a resting pointer and costs money sleeps for 0.65 s, so a fast second click never answers something unseen.
- The menu board opens the menu, the fridge opens the stock.
- The corner card has four rows of fixed height: time and star jar, doors or bills, next goal, controls. Everything else is behind its dots. The second half of a double click does nothing, and the goal button waits 1.1 s after the goal changes.
- New pieces can be used at once, even while the cafe is open. Tables with guests change after closing.
- A piece bought in the shop finds its own spot. It goes back for the full price for a moment, later for half.
- Every piece has three levels. Each adds ambience, a rug and then gold trim. A level costs 60% of the price times the current level.
- More seats let more guests order at once. Plants, lamps and other decor add ambience.
- Full ambience (100) gives 15% more patience and 0.1 star.
- A layout is refused if it blocks a seat, the bar or the door.
- You choose floor and wall finishes, and the barista's look.
- Every branch you work uses the same house design.
- Items, prices and grid rules live in `src/floor.ts`.

## Making a drink

The barista does these steps. Every pour lands near the middle of the good band, with an error that shrinks as skill rises: 0.35 at the start, plus 0.09 per course.

| Course | Cost |
|---|---|
| Whisking basics | RM2,100 |
| Water and temperature | RM5,100 |
| Tea ceremony school | RM12,000 |
| A season in Uji | RM25,700 |
| Master certificate | RM51,400 |

| Step | Action | Good result | Mistake |
|---|---|---|---|
| Vessel | Click bowl, cup or glass | Matches the order | Wrong vessel scores 0 for the step |
| Sift | Hold, release | Powder stops in the green band | Too little or too much |
| Water | Hold to pour | Fill to the line with the kettle at 75–85°C | Overfill, or water too hot or cold |
| Whisk | Move the mouse side to side, or alternate A/D | Foam meter in the green band | Under-whisked, or over-whisked and spilled |
| Pour | Hold for milk or syrup | Fill to the line | Under or over |
| Finish | Click ice or topping | Matches the order | Missing or wrong item |

- The kettle cools from 85°C at 0.5°C per second. Reheating takes 3 seconds.
- Each step scores 0–1. Drink quality is the average of its steps.

## Menu

| Drink | Vessel | Steps after vessel | Price | Unlock |
|---|---|---|---|---|
| Usucha | Bowl | Sift, water, whisk | RM10 | Start |
| Matcha latte | Cup | Sift, water, whisk, milk | RM12 | Start |
| Iced matcha latte | Glass | Sift, water, whisk, ice, milk | RM13 | Week 2, free |
| Hojicha latte | Cup | Sift hojicha, water, whisk, milk | RM13 | RM1,700 |
| Strawberry matcha | Glass | Strawberry, ice, milk, sift, water, whisk | RM16 | RM3,400 |
| Kuro latte | Cup | Sift, water, whisk, milk, black sesame | RM18 | RM5,100 |

Steps are done in the listed order.

## Customers

- A shift has 9 customers × demand, between 5 and 14. Demand comes from rating, season, weather and events.
- Guests sit down to order. If all seats are taken, they queue outside.
- Patience lasts 45 seconds and starts when the guest sits down.
- Payment is the price plus a tip: `price × 0.2 × quality × patience left`.
- Quality below 0.4 is sent back: remake it, refund it, or argue.

| Type | Behaviour |
|---|---|
| Regular | Remembers your last drink. Returns if it was good |
| Commuter | 25% less patience, double tip |
| Tea master | Orders usucha only. Sends back quality below 0.7, pays triple tip |
| Tourist | Slow to order. Leaves a review more often |

### Difficult customers

About 1 in 6 customers from week 2. The barista answers while other customers keep waiting. A better trained barista picks the wrong reply less often.

| Situation | What makes it hard |
|---|---|
| "This isn't what I ordered" | Sometimes they are right. Check the ticket |
| Changes the order halfway | Restart, or persuade them |
| Demands a refund after finishing | Refund, offer a credit, or refuse |
| Threatens a one-star review | Giving in invites repeats |
| Demands to be served first | Others lose patience if you allow it |
| On the phone while ordering | The order arrives in pieces |
| Camps at a table for hours | Takes a seat at the busiest time |
| Wants a free drink "for exposure" | A few really are influential |
| Shouts at your staff | Backing your staff costs a sale but lifts morale |
| Allergy question | Answer correctly from the recipe card. A wrong answer is serious |

No reply is always right. Outcomes depend on the facts of the case.

## Reviews and complaints

A fictional app, "Brickly Reviews", stands in for real review sites.

- About 1 in 3 customers leaves a review of 1–5 stars. Angry customers are twice as likely to.
- **Every review names a real cause:** lumpy matcha, lukewarm water, a long wait, a rude reply, no strawberries, a dirty table. Players can use reviews to diagnose problems.
- The rating is a rolling average that favours recent weeks. Drinks set most of it, then waiting time, service and cleanliness.
- Each 0.1 star changes demand by about 2.5%.

You choose one rule for all bad reviews: ignore, apologise or refund. Reporting and arguing exist in the rules but not on screen.

| Reply | Effect |
|---|---|
| Apologise and fix | Recovers part of the damage if the cause is really fixed |
| Refund or free drink | Costs money. The reviewer may raise the score |
| Report as fake | Works on fake reviews. Backfires on real ones |
| Argue | Rarely works. Can go viral |
| Ignore | Free. Repeated ignored complaints lower trust |

- Reviews at staff-run branches come from those branches' real staffing, stock and quality.
- Rare events: a review goes viral, a food critic visits, a rival posts fake reviews.

## Seasons and events

| Season | Demand | Effects |
|---|---|---|
| Blossom season | 100% | Strawberries are cheap. New-harvest matcha arrives: better quality. Trumpet trees bloom on the street |
| Dry season | 108% | Iced drinks triple. Heatwaves strain fridges. Tourists |
| Rainy season | 98% | Hojicha doubles. Students return. More rain |
| Monsoon | 94% | More hot drinks. Strawberries cost double. Storms, holiday rush, then a quiet January |

- Weather varies weekly: rain cuts walk-ins, and storms can delay deliveries. A forecast is shown a week ahead, and it can be wrong.
- Local events: street festival, roadworks, transport strike, a nearby office opening.
- **Inspections** check cleanliness, fridge temperature and expired stock. A fail closes a branch for a week.
- **Equipment** wears out. The team services it, and repairs what breaks, as long as there is cash.
- **Rival chain:** opens near your weaker branches, cuts prices and poaches staff.

## Upgrades

Upgrades help the barista or the room, from the next week.

| Upgrade | Effect | Cost |
|---|---|---|
| Bamboo whisk | Whisking takes 30% less time | RM2,600 |
| Fine sieve | Sift green band is 40% wider | RM2,600 |
| Gooseneck kettle | Pour bands are 30% wider | RM4,300 |
| Insulated kettle | Kettle cools half as fast | RM3,400 |
| Second tray | Almost no pause between drinks | RM7,700 |
| Terrace seats | Patience +15% | RM6,900 |
| Neon sign | One extra customer per shift, plus a rooftop sign | RM6,900 |

## Look

- **City:** one diagonal street with a tilted camera, as in the reference. Pastel shophouses with louvred shutters and a covered five-foot way, tiled roofs, Malay signs, palms, a small park, trees, lamps, parked and moving vehicles, and pedestrians.
- **Cafe:** matte-black bricks, dark wood, warm windows, matcha-green awning and sign. It is the darkest building on the street, so it stands out by day. Its lights make it stand out by night.
- **Cameras:** the city map for expansion, a wide street view for prep, and the tilted room view for shifts and decorating.
- **Day/night:** the sun moves across the shift. Sunset is about 17:30 game time. Street lamps, windows, signs and headlights then switch on.
- **Seasons:** blossom, dry-season haze, rain and monsoon storms change the street and trees.
- **UI:** cream panels with thick dark outlines and chunky lettering (Lilita One, Fredoka). Green buys or helps, gold is special or a risk, blue leads on, red hurts, grey is out of reach.
- **Audio:** synthesised with Web Audio: whisk, pour, bell, coins, street ambience and a quiet lo-fi loop. It has a mute button.

## Architecture

Vite, TypeScript and Three.js. All models are built from code, so there are no asset downloads.

```
 input ──► ui ──actions──► sim ──events──► audio
                            │
                          state (read-only)
                     ┌──────┴──────┐
                     ▼             ▼
                   world           ui
```

| Module | Owns | Depends on |
|---|---|---|
| `src/contract.ts` | State, action and event types | Nothing |
| `src/sim/shift/` | Barista, drinks, queue, patience, difficult customers. No DOM or Three.js | contract |
| `src/sim/business/` | P&L, labor, supply, reviews, seasons, events, branches | contract |
| `src/content/` | Review texts, customer dialogue, event texts | contract |
| `src/bricks/` | Brick, stud and chibi figure builders, shared materials | Three.js |
| `src/world/city/` | Street, 10 district themes, traffic, pedestrians, sky and lights | bricks, contract |
| `src/world/map/` | City map, branch sites, milestones, ending flyover | bricks, contract |
| `src/world/cafe/` | Cafe, counter, drink props, customers | bricks, contract |
| `src/ui/shift/` | Order bubbles, takings and news over the live cafe | contract |
| `src/ui/office/` | Inbox, staff, supply, reviews, P&L, expansion | contract |
| `src/audio/` | Sounds driven by events | contract |
| `src/main.ts` | Boot, frame loop, camera, saves | All |

- The sim advances in fixed 1/60 s ticks. The world and UI never change state directly.
- Studs and repeated bricks are instanced. Target: 60 fps at 1440×900 on an Apple silicon laptop.
- `npm run build` outputs one self-contained HTML file.

## Saves and errors

- Progress saves to `localStorage` after each weekly report and each purchase. Quitting while the cafe is open restarts that week and keeps the purchases.
- A corrupt or old-version save starts a new game. If storage is blocked, the game runs without saving and says so.
- If WebGL is missing, a plain message replaces the game.
- The game keeps running in a hidden tab or behind another window. Open requests then get their default answer when the week starts. Only the pause button pauses.

## Testing

End-to-end tests use Playwright and are written before the code they cover. `?test&seed=1&speed=10` fixes the randomness, speeds up time and exposes state for reading.

1. Make a perfect usucha and get paid with a tip.
2. A bad drink is sent back, and the rating falls if it is not put right.
3. A customer leaves when patience runs out.
4. An upgrade is bought, changes play and survives a reload.
5. Two weeks in a row with negative cash sell the newest branch, or end the run if it is the only one.
6. A branch is bought, and the next report includes its P&L at the current house standard.
7. A new district stays locked until its grand opening passes.
8. A save with 99 branches buys the last one and reaches the ending.
9. A corrupt save starts a new game.
10. Below-market pay leads to a resignation, and the empty role adds work to the next shift.
11. A late matcha shipment costs an emergency order. Without cash, matcha drinks leave the menu until stock arrives.
12. A lukewarm drink produces a review that names the temperature, and the rating falls.
13. Reporting a real review as fake backfires. Reporting a fake one removes it.
14. A difficult customer's choice changes money, patience and rating as described.
15. The dry season raises the share of iced orders.
16. The inbox never shows more than 3 decisions, even with 100 branches.

17. A finished drink serves itself and pays at once, without a click or a walk.
18. With every seat taken, the next guest waits outside and sits down when a seat is free.
19. Furniture is bought, placed and saved. A layout that blocks a seat is refused.

20. The boss: weeks run and follow each other with no input, requests wait for an answer, purchases work while the cafe is open and survive leaving, courses raise quality, and no screen offers hands-on work (`boss.spec.ts`).

The balance script must keep an investor's 100th branch between weeks 50 and 75.

Every test also fails on any console error. Preston checks look and feel by eye.

## Swarm

```
1. Contract + failing e2e tests + bricks kit             1 agent
2. Shift sim │ Business sim + content │ City + map │
   Cafe + customers │ Shift UI + audio │ Office UI       6 agents, parallel
3. Integrate until e2e and balance pass                  1 agent
4. Review: rules, bugs, performance                      1 agent
5. Preston's visual check, then fixes                    main session
```

Phase 2 agents write only inside their own folders, so they do not conflict.

## Out of scope

Setting drink prices, different layouts per branch, friends or social features, real brands or review sites, touch controls, multiplayer, online leaderboards.
