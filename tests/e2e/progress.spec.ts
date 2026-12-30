import { PANELS, clickObject, completeShift, dispatch, expect, open, openPanel, prepare, state, step, test, until } from './helpers';

test.beforeEach(async ({ page }) => { await open(page); });

test('cash only climbs in a good week: each sale covers the costs first, and the week closes on the same books', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  await dispatch(page, { type: 'office/startShift' });
  expect((await state(page)).business.cash, 'opening is free').toBeCloseTo(9000, 0);
  const costs = page.getByTestId('costs');
  await expect(costs).toHaveAttribute('data-have', '0');
  await step(page, 70);
  const busy = (await state(page)).business;
  expect(busy.cash).toBeGreaterThan(9000);
  await expect(costs).not.toHaveAttribute('data-have', '0');
  await open(page);
  expect((await state(page)).business.cash, 'leaving restarts the week, so its takings go back').toBeCloseTo(9000, 0);
  await page.evaluate(() => window.__game!.clearEvents());
  await dispatch(page, { type: 'office/startShift' });
  const falls = await page.evaluate(() => {
    const g = window.__game!; let last = 0, falls = 0;
    g.stepUntil((s) => { if (s.phase === 'shift' && s.business.cash < last - 1) falls++; last = s.business.cash; return s.phase === 'report'; }, 400);
    return falls;
  });
  expect(falls, 'cash never drops while the cafe is open').toBe(0);
  const b = (await state(page)).business, r = b.reports.at(-1)!;
  expect(b.till).toBeNull();
  const goods = -r.company.ingredients - r.company.waste;
  expect(r.cashAfter - r.cashBefore, 'profit, plus goods paid for earlier, minus sugar and napkins').toBeLessThanOrEqual(r.profit + goods);
  expect(r.cashAfter - r.cashBefore).toBeGreaterThan(r.profit);
});

test('a player who follows the glowing card never lands in debt', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const g = window.__game!, lows: number[] = [], drops: number[] = [];
    let before = 0;
    for (let week = 1; week <= 7; week++) {
      const buy = async () => { for (let i = 0; i < 4; i++) { const find = () => document.querySelector<HTMLButtonElement>('[data-testid="step-buy"].btn-primary'); for (let k = 0; k < 40 && find()?.disabled; k++) await new Promise((r) => setTimeout(r, 50)); const el = find(); if (!el) break; el.click(); g.step(0.02); } };
      for (const i of g.state().business.inbox) g.dispatch({ type: 'office/resolveInbox', itemId: i.id, choiceId: i.defaultChoiceId });
      await buy();
      g.dispatch({ type: 'office/startShift' });
      for (let k = 0; k < 40 && g.state().phase === 'shift'; k++) { g.stepUntil((s) => { if (s.phase === 'shift') before = s.business.cash; return s.phase !== 'shift'; }, 10); if (g.state().phase === 'shift') await buy(); }
      const b = g.state().business;
      lows.push(b.cash); drops.push(before - b.cash);
      g.dispatch({ type: 'office/closeReport' });
    }
    return { lows, drops, cafes: g.state().business.branches.length };
  });
  expect(Math.min(...r.lows), `cash after each week: ${r.lows.map(Math.round)}`).toBeGreaterThanOrEqual(0);
  expect(Math.max(...r.drops), `lost at closing: ${r.drops.map(Math.round)}`).toBeLessThan(2500);
  expect(r.cafes).toBeGreaterThanOrEqual(3);
});

test('something moves forward every few seconds', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 2)');
  const gaps = await page.evaluate(() => {
    const g = window.__game!, at: number[] = [0], speed = g.state().settings.speed;
    g.dispatch({ type: 'office/startShift' });
    g.clearEvents();
    let n = 0;
    g.stepUntil((s) => {
      if (++n % 10 === 0 && g.events().some((e) => ['drinkServed', 'guestRated', 'tipJar', 'branchTill'].includes(e.type))) { at.push(n / 60 / speed); g.clearEvents(); }
      return s.phase === 'report';
    }, 400);
    return at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b);
  });
  expect(gaps[Math.floor(gaps.length / 2)], 'middle gap in real seconds').toBeLessThan(6);
  expect(gaps[Math.floor(gaps.length * 0.9)], 'slow gaps').toBeLessThan(10.5);
});

test('happy guests fill the tip jar, and a full jar pays out', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await dispatch(page, { type: 'office/startShift' });
  const jar = page.getByTestId('tip-jar');
  await expect(jar).toHaveAttribute('data-have', '0');
  await until(page, 's.business.jar.have > 0');
  await expect(jar).not.toHaveAttribute('data-have', '0');
  await page.evaluate(() => window.__game!.clearEvents());
  await until(page, 's.business.jar.filled > 0', 180);
  const paid = await page.evaluate(() => window.__game!.events().find((e) => e.type === 'tipJar'));
  expect(paid).toMatchObject({ cash: expect.any(Number) });
  await expect(page.locator('.o-pop').filter({ hasText: 'Star jar' })).toBeVisible();
});

test('the next step is one click and always moves on', async ({ page }) => {
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    const card = page.getByTestId('next-step');
    seen.push((await card.getAttribute('data-step'))!);
    await expect(card.locator('svg').first()).toBeVisible();
    await page.getByTestId('step-buy').click();
    await expect(card).not.toHaveAttribute('data-step', seen[i]);
  }
  expect(new Set(seen).size).toBe(4);
  await expect(page.getByTestId('next-step')).toHaveAttribute('data-step', 'cafe-2');
  await expect(page.getByTestId('step-wait'), 'two good weeks come first').toHaveAttribute('data-have', '0');
  await prepare(page, "g.edit.atWeek(s, 5); s.business.courses = 1; s.business.upgrades = ['sieve']; s.business.recipes.push('hojicha-latte'); s.business.cash = 12000; s.business.layout.items.push({ id: 'f-90', kind: 'table-two', col: 7, row: 7, rot: 0 })");
  await page.getByTestId('step-buy').click();
  expect((await state(page)).business.branches).toHaveLength(2);
  await expect(page.locator('.o-pop.big')).toBeVisible();
});

test('a table brings guests, and says so at once', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  const guests = async () => Number(await page.getByTestId('expected-guests').getAttribute('data-value'));
  const before = await guests();
  await openPanel(page, 'shop');
  await page.getByTestId('furniture-table-two').click();
  await expect.poll(guests).toBeGreaterThan(before);
});

test('a new drink comes with its first delivery', async ({ page }) => {
  await prepare(page, 's.business.cash = 9000');
  await page.getByTestId('tab-menu').click();
  await page.getByTestId('buy-recipe-hojicha-latte').click();
  await expect(page.getByTestId('menu-hojicha-latte')).toHaveAttribute('data-available', 'true');
});

for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
  test(`panels keep their main buttons in reach at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    await prepare(page, 'g.edit.atWeek(s, 6); s.business.cash = 30000');
    await page.getByTestId('tab-city').click();
    await expect(page.locator('.o-body[data-key="city"]')).toBeVisible();
    const hit = (id: string) => page.getByTestId(id).evaluate((el) => { const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return top === el || el.contains(top); });
    expect(await hit('buy-site'), 'buy a cafe without scrolling').toBe(true);
    await page.getByTestId('close-panel').click();
    for (const tab of PANELS) {
      await openPanel(page, tab);
      await expect(page.locator(`.o-body[data-key="${tab}"]`)).toBeVisible();
      expect(await hit('close-panel'), `${tab}: close button`).toBe(true);
      const boxes = await page.evaluate(() => {
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect().toJSON() as DOMRect;
        return { menu: box('.o-menu'), card: box('[data-testid="run-card"]'), nav: box('.o-nav') };
      });
      expect(boxes.menu.bottom, `${tab}: ends on screen`).toBeLessThanOrEqual(size.height);
      expect(boxes.menu.right, `${tab}: clear of the week card`).toBeLessThanOrEqual(boxes.card.left);
      expect(boxes.menu.left, `${tab}: clear of the buttons`).toBeGreaterThanOrEqual(boxes.nav.right);
      await page.getByTestId('close-panel').click();
    }
  });
}

test('the week ends on a picture, with the table one click away', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 2)');
  await completeShift(page, 0.8);
  await expect(page.getByTestId('report-profit')).toBeVisible();
  await expect(page.locator('.o-report .o-pnl')).toHaveCount(0);
  await expect(page.getByTestId('report-new'), 'week 3 brings hiring').toBeVisible();
  await page.getByTestId('report-details').click();
  await expect(page.locator('.o-report .o-pnl')).toBeVisible();
});

test('answering a request is the bright choice, skipping is not', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich')");
  await expect(page.getByTestId('inbox-item')).toBeVisible();
  await expect(page.getByTestId('start-shift')).not.toHaveClass(/btn-primary/);
});

test('clicking a table top picks the table up', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  const p = await page.evaluate(() => { const g = window.__game!; return [0, 1, 2, 3, 4, 5].map((i) => g.clickPoint(`table:${i}`)).find((x) => x?.visible && x.x > 420) ?? null; });
  expect(p).not.toBeNull();
  await page.mouse.move(p!.x, p!.y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByTestId('decorate-sell')).toBeVisible();
});

test('a table bought from the card says so and waits by the door until closing', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.courses = 1; s.business.cash = 9000');
  await dispatch(page, { type: 'office/startShift' });
  await expect(page.getByTestId('next-step')).toHaveAttribute('data-step', 'table-6');
  await page.getByTestId('step-buy').click();
  await expect(page.locator('.o-pop').filter({ hasText: 'Table for two' })).toBeVisible();
});

test('new furniture gets room to breathe', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  await openPanel(page, 'shop');
  await page.getByTestId('furniture-table-two').click();
  const { items } = (await state(page)).business.layout, added = items.at(-1)!;
  for (const i of items.slice(0, -1)) expect(Math.max(Math.abs(i.col - added.col), Math.abs(i.row - added.row)), `${i.kind} at ${i.col}:${i.row} against ${added.col}:${added.row}`).toBeGreaterThan(1);
});

test('a course raises the drink quality on screen at once, and the report shows what the money did', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  const quality = async () => parseInt(await page.getByTestId('quality').innerText());
  const before = await quality();
  await page.getByTestId('step-buy').click();
  await expect.poll(quality).toBeGreaterThan(before + 3);
  await completeShift(page, 0.8);
  await expect(page.getByTestId('report-worked').getByRole('img', { name: 'Whisking basics' })).toBeVisible();
});

test('a new cafe shows itself on the map, then the cafe comes back', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 5); s.business.courses = 2; s.business.upgrades = ['sieve']; s.business.recipes.push('hojicha-latte'); s.business.cash = 12000; s.business.layout.items.push({ id: 'f-90', kind: 'table-two', col: 7, row: 7, rot: 0 })");
  await page.getByTestId('step-buy').click();
  expect((await state(page)).view.camera).toBe('map');
  await expect.poll(async () => (await state(page)).view.camera, { timeout: 15_000 }).toBe('counter');
});

test('a struggling cafe can be helped and visited', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 3); g.edit.atWeek(s, 9); s.business.cash = 9000; const x = s.business.branches[1]; x.staff[1].absent = true; x.health = 'amber'; x.healthReason = 'x'");
  await page.getByTestId('tab-city').click();
  await page.getByTestId('site-1-1').click();
  await page.getByTestId('help-branch').click();
  await expect(page.getByTestId('help-branch')).toHaveCount(0);
  expect((await state(page)).business.branches[1]).toMatchObject({ health: 'green' });
  await page.getByTestId('visit-branch').click();
  await page.getByTestId('visit-branch').click();
  expect((await state(page)).business.homeBranchId).toBe((await state(page)).business.branches[1].id);
});

test('something small is for sale while the next cafe is out of reach', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 2); g.edit.atWeek(s, 5); s.business.courses = 1; s.business.cash = 1200");
  const before = (await state(page)).business.layout.items.length;
  await page.getByTestId('card-more').click();
  await page.getByTestId('treat-buy').click();
  expect((await state(page)).business.layout.items).toHaveLength(before + 1);
});

test('around midday somebody drops by with a choice that pays either way, and leaves again when ignored', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000', { chances: true });
  await dispatch(page, { type: 'office/startShift' });
  await until(page, 's.business.chance');
  const card = page.getByTestId('chance');
  await expect(card).toBeVisible();
  const before = (await state(page)).business;
  await page.getByTestId('chance-0').click();
  await expect(card).toHaveCount(0);
  const after = (await state(page)).business;
  expect([after.cash - before.cash, after.jar.have - before.jar.have, after.rating - before.rating].some((v) => v > 0)).toBe(true);
  await until(page, 's.business.chance', 120);
  await until(page, '!s.business.chance', 60);
  await expect(card).toHaveCount(0);
  expect((await state(page)).phase).toBe('shift');
});

test('drink quality is one number: header, purchase and report agree', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await completeShift(page, 0.8);
  await page.getByTestId('report-details').click();
  const report = parseInt((await page.getByTestId('report-quality').getAttribute('data-value'))!);
  await page.getByTestId('close-report').click();
  await expect(page.getByTestId('quality')).toHaveText(`${report}%`);
  await clickObject(page, 'player');
  await expect(page.getByTestId('dock')).toContainText('+5%');
});

test('the goal card names a site that is still free while a grand opening is due', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []; s.business.courses = 5; s.business.recipes = ['usucha', 'matcha-latte', 'iced-matcha-latte', 'hojicha-latte', 'strawberry-matcha', 'kuro-latte']; s.business.upgrades = ['whisk', 'sieve', 'gooseneck', 'insulated', 'second-tray', 'terrace', 'neon']");
  await dispatch(page, { type: 'office/buyBranch', district: 2, site: 0 });
  await expect(page.getByTestId('next-step')).toContainText('Desa ParkCity 2');
});

test('a hint never hides the card it belongs to', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await dispatch(page, { type: 'office/startShift' });
  await page.getByTestId('costs').hover();
  const tip = page.locator('.o-tip');
  await expect(tip).toBeVisible();
  const [t, c] = [await tip.boundingBox(), await page.getByTestId('run-card').boundingBox()];
  expect(t!.x + t!.width).toBeLessThanOrEqual(c!.x);
});

test('a district upgrade competes with the next cafe and brings guests to all cafes there', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  const cash = (await state(page)).business.cash;
  await page.getByTestId('card-more').click();
  await page.getByTestId('perk-buy').click();
  const b = (await state(page)).business;
  expect(b.districts[0].perks).toBe(1);
  expect(b.cash).toBeLessThan(cash);
  await expect(page.locator('.o-pop').filter({ hasText: 'Delivery bikes' })).toBeVisible();
  await page.getByTestId('tab-city').click();
  await expect(page.getByTestId('perks-1')).toHaveAttribute('data-have', '1');
});

test('something new is shown where it is, not below the fold', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await prepare(page, 'g.edit.atWeek(s, 2)');
  await completeShift(page, 0.8);
  await page.getByTestId('close-report').click();
  await openPanel(page, 'staff');
  await expect(page.getByTestId('policy-pay-market')).toBeInViewport();
});

test('every new cafe looks different, and a visit goes there at once', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 3); g.edit.atWeek(s, 9)");
  const before = (await state(page)).business.layout.wall;
  await page.getByTestId('tab-city').click();
  await page.getByTestId('site-1-1').click();
  await page.getByTestId('visit-branch').click();
  await page.getByTestId('visit-branch').click();
  await expect(page.getByTestId('close-panel')).toHaveCount(0);
  await expect(page.getByTestId('cafe-name')).toHaveText('TTDI 2');
  expect((await state(page)).business.layout.wall).not.toBe(before);
});

test('an offer and the whole card fit on a small screen, even at a grand opening', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []", { chances: true });
  await dispatch(page, { type: 'office/buyBranch', district: 2, site: 0 });
  await dispatch(page, { type: 'office/startShift' });
  await until(page, 's.business.chance');
  await expect(page.getByTestId('chance')).toBeVisible();
  const [chance, card] = [await page.getByTestId('chance').boundingBox(), await page.getByTestId('run-card').boundingBox()];
  expect(chance!.y).toBeGreaterThanOrEqual(72);
  expect(card!.y + card!.height).toBeLessThanOrEqual(720);
});

test('the report tiles add up to the profit', async ({ page }) => {
  await prepare(page, 'g.edit.growTo(s, 3); g.edit.atWeek(s, 6)');
  for (let week = 0; week < 2; week++) {
    await completeShift(page, 0.8);
    const parts = await page.getByTestId('report-part').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-value'))));
    const { profit } = (await state(page)).business.reports.at(-1)!;
    expect(parts).toHaveLength(3);
    expect(Math.abs(parts.reduce((s, v) => s + v, 0) - profit)).toBeLessThan(3);
    if (!week) await page.getByTestId('close-report').click();
  }
});

test('saying hi to a guest adds one star, once', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await dispatch(page, { type: 'office/startShift' });
  await until(page, "s.shift.customers.some((c) => c.stage === 'waiting')");
  const at = await page.evaluate(() => { const g = window.__game!, c = g.state().shift!.customers.find((x) => x.stage === 'waiting')!; return g.clickPoint(`customer:${c.id}`) ?? g.clickPoint(`table:${c.tableId ?? 0}`); });
  const jar = async () => (await state(page)).business.jar.have;
  const before = await jar();
  await page.mouse.click(at!.x, at!.y - 20);
  await expect.poll(jar).toBe(before + 1);
  await page.mouse.click(at!.x, at!.y - 20);
  expect(await jar()).toBe(before + 1);
  await expect(page.locator('.o-hello').first()).toBeVisible();
});

test('a sieve raises the drink quality on screen, and choices show their price', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 9000');
  const quality = async () => parseInt(await page.getByTestId('quality').innerText());
  const before = await quality();
  await openPanel(page, 'shop');
  await page.getByTestId('buy-upgrade-sieve').click();
  await expect.poll(quality).toBeGreaterThan(before);
  await openPanel(page, 'staff');
  await expect(page.getByTestId('policy-training-true')).toContainText('RM');
});

test('almost enough for a cafe says how much is missing', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 3); g.edit.atWeek(s, 6); s.business.courses = 2; s.business.recipes.push('hojicha-latte'); s.business.cash = 6600");
  await expect(page.getByTestId('next-step')).toContainText('RM400 to go');
});

test('somebody who may quit is one click away from staying', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.branches[0].staff[1].morale = 0.2');
  await openPanel(page, 'staff');
  const raise = page.getByTestId('raise-staff');
  await expect(raise).toBeInViewport();
  await raise.click();
  await expect(raise).toHaveCount(0);
  expect((await state(page)).business.branches[0].staff[1].morale).toBeGreaterThan(0.45);
});

test('a grand opening shows live how close it is', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  await dispatch(page, { type: 'office/buyBranch', district: 2, site: 0 });
  await dispatch(page, { type: 'office/startShift' });
  await until(page, 's.shift.drinks.length > 1');
  await expect(page.getByTestId('opening')).not.toHaveAttribute('data-value', '0');
});

test('reasons against last week add up when cafes were added', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 6); s.business.cash = 30000');
  await completeShift(page, 0.8);
  await page.getByTestId('close-report').click();
  await dispatch(page, { type: 'office/buyBranch', district: 1, site: 1 });
  await dispatch(page, { type: 'office/buyBranch', district: 1, site: 2 });
  await completeShift(page, 0.8);
  const [before, now] = (await state(page)).business.reports.slice(-2);
  expect(Math.abs(now.changes.reduce((s, c) => s + c.amount, 0) - (now.profit - before.profit))).toBeLessThan(5);
});

test('Esc closes the open panel first and pauses after that', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await page.getByTestId('tab-books').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('close-panel')).toHaveCount(0);
  await expect(page.getByTestId('pause-overlay')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
});

test('the report explains how cash got from closing to now, and the Books chart ends on the same number', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 2); g.edit.atWeek(s, 5); s.business.cash = 9000; s.business.policies.stockLevel = 'deep'");
  await dispatch(page, { type: 'office/startShift' });
  let last = 0;
  for (let i = 0; i < 60 && (await state(page)).phase === 'shift'; i++) { last = (await state(page)).business.cash; await step(page, 4); }
  const flow = page.getByTestId('cash-flow');
  await expect(flow).toBeVisible();
  const b = (await state(page)).business;
  expect(Math.abs(Number(await flow.getAttribute('data-before')) - last)).toBeLessThan(3000);
  expect(Number(await flow.getAttribute('data-after'))).toBe(Math.round(b.cash));
  expect(b.history.at(-1)!.cash).toBeCloseTo(b.cash, 0);
});

test('a purchase shows up in the report of the week it was made', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  await dispatch(page, { type: 'office/startShift' });
  await page.getByTestId('step-buy').click();
  await until(page, "s.phase === 'report'", 400);
  await expect(page.getByTestId('report-worked').getByRole('img', { name: 'Whisking basics' })).toBeVisible();
});

test('deep stock shows what it costs', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4)');
  await page.getByTestId('tab-supply').click();
  await expect(page.getByTestId('policy-stockLevel-deep')).toContainText('once');
});

test('popups never cover somebody with a question', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000', { chances: true });
  await dispatch(page, { type: 'office/startShift' });
  await until(page, 's.business.chance');
  await page.getByTestId('step-buy').click();
  const [pop, card] = [await page.locator('.o-pop').first().boundingBox(), await page.getByTestId('chance').boundingBox()];
  expect(pop!.x + pop!.width).toBeLessThanOrEqual(card!.x);
});

test('the next goal stays in view in the report on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  await completeShift(page, 0.8);
  const goal = await page.locator('.o-report').getByTestId('next-step').boundingBox(), footer = await page.locator('.o-report footer').boundingBox();
  expect(goal!.y + goal!.height).toBeLessThanOrEqual(footer!.y + 1);
});

test('after guests gave up waiting, the small offer is a faster tool', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich'); s.business.inbox = []; s.business.courses = 1; s.business.upgrades = ['sieve']; s.business.recipes.push('hojicha-latte'); s.business.cash = 3000; s.business.layout.items.push({ id: 'f-90', kind: 'table-two', col: 7, row: 7, rot: 0 }); s.business.reports.at(-1).shift.totals.walkedOut = 2");
  await page.getByTestId('card-more').click();
  await expect(page.getByTestId('treat')).toContainText('Bamboo whisk');
});

test('the report names the cafe that misses the head barista', async ({ page }) => {
  await prepare(page, 'g.edit.growTo(s, 3); g.edit.atWeek(s, 9); s.business.cash = 20000');
  await completeShift(page, 0.9);
  await page.getByTestId('close-report').click();
  await dispatch(page, { type: 'office/chooseBranch', branchId: 'b-1-1' });
  await completeShift(page, 0.9);
  await expect(page.locator('.o-moved')).toContainText('TTDI 1');
  const [before, now] = (await state(page)).business.reports.slice(-2);
  expect(Math.abs(now.changes.reduce((s, c) => s + c.amount, 0) - (now.profit - before.profit))).toBeLessThan(5);
});

test('an offer raises the rating by what it says, however many cafes there are', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []; for (const x of s.business.branches) x.rating = 4.2; s.business.rating = 4.2", { chances: true });
  await dispatch(page, { type: 'office/startShift' });
  await page.evaluate(() => { const g = window.__game!, s = g.state(); s.business.chance = { kind: 'chef', until: 999 }; g.load(s); });
  const before = (await state(page)).business.rating;
  expect((await dispatch(page, { type: 'office/takeChance', choice: 0 })).ok).toBe(true);
  expect((await state(page)).business.rating - before).toBeCloseTo(0.07, 2);
});

test('new cafes are in the list of what was bought', async ({ page }) => {
  await prepare(page, 'g.edit.growTo(s, 3); g.edit.atWeek(s, 8); s.business.cash = 30000');
  await dispatch(page, { type: 'office/buyBranch', district: 1, site: 5 });
  await dispatch(page, { type: 'office/buyBranch', district: 1, site: 6 });
  await completeShift(page, 0.8);
  await expect(page.getByTestId('report-worked')).toContainText('2 cafes');
});
