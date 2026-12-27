import { completeShift, dispatch, expect, open, prepare, state, step, test, until } from './helpers';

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
  const r = await page.evaluate(() => {
    const g = window.__game!, lows: number[] = [], drops: number[] = [];
    let before = 0;
    for (let week = 1; week <= 7; week++) {
      const buy = () => { for (let i = 0; i < 4; i++) { const el = document.querySelector<HTMLButtonElement>('[data-testid="step-buy"].btn-primary'); if (!el) break; el.click(); g.step(0.02); } };
      for (const i of g.state().business.inbox) g.dispatch({ type: 'office/resolveInbox', itemId: i.id, choiceId: i.defaultChoiceId });
      buy();
      g.dispatch({ type: 'office/startShift' });
      for (let k = 0; k < 40 && g.state().phase === 'shift'; k++) { g.stepUntil((s) => { if (s.phase === 'shift') before = s.business.cash; return s.phase !== 'shift'; }, 10); if (g.state().phase === 'shift') buy(); }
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
  await expect(page.locator('.o-pop').filter({ hasText: 'Tip jar' })).toBeVisible();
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
  await page.getByTestId('tab-equipment').click();
  await page.getByTestId('furniture-table-two').click();
  await expect.poll(guests).toBeGreaterThan(before);
});

test('a new drink comes with its first delivery', async ({ page }) => {
  await prepare(page, 's.business.cash = 9000');
  await page.getByTestId('tab-supply').click();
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
    for (const tab of ['equipment', 'decorate']) {
      await page.getByTestId(`tab-${tab}`).click();
      await expect(page.locator(`.o-body[data-key="${tab}"]`)).toBeVisible();
      expect(await hit('close-panel'), `${tab}: close button`).toBe(true);
      const clear = await page.evaluate(() => document.querySelector('.o-hand')!.getBoundingClientRect().bottom <= document.querySelector('.o-hand + .o-sec h3')!.getBoundingClientRect().top + 1);
      expect(clear, `${tab}: header does not cover the first title`).toBe(true);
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
  await page.getByTestId('tab-equipment').click();
  await expect(page.locator('.o-body[data-key="equipment"]')).toBeVisible();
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
  await page.getByTestId('tab-equipment').click();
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
  expect((await state(page)).business.homeBranchId).toBe((await state(page)).business.branches[1].id);
});

test('something small is for sale while the next cafe is out of reach', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 2); g.edit.atWeek(s, 5); s.business.courses = 1; s.business.cash = 1200");
  const before = (await state(page)).business.layout.items.length;
  await page.getByTestId('treat-buy').click();
  expect((await state(page)).business.layout.items).toHaveLength(before + 1);
});
