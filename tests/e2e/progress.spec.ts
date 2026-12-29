import { PANELS, completeShift, dispatch, expect, open, openPanel, prepare, state, step, test, until } from './helpers';

test.beforeEach(async ({ page }) => { await open(page); });

test('sales land in cash as they happen, and the week still closes on the same books', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  await dispatch(page, { type: 'office/startShift' });
  const opened = (await state(page)).business.cash;
  expect(opened, 'wages and rent go out first').toBeLessThan(9000 - 2000);
  await step(page, 70);
  const busy = await state(page);
  expect(busy.business.cash).toBeGreaterThan(opened + 500);
  const gifts = await page.evaluate(() => window.__game!.events().reduce((n, e) => n + (e.type === 'tipJar' ? e.cash : 0), 0));
  expect(busy.business.cash - busy.business.till!.paid - gifts, 'nothing else moved').toBeCloseTo(9000, 0);
  await open(page);
  expect((await state(page)).business.cash, 'leaving restarts the week, so its takings go back').toBeCloseTo(9000, 0);
  await dispatch(page, { type: 'office/startShift' });
  await until(page, "s.phase === 'report'", 400);
  const b = (await state(page)).business, r = b.reports.at(-1)!;
  expect(b.till).toBeNull();
  const goods = -r.company.ingredients - r.company.waste;
  expect(r.cashAfter - r.cashBefore, 'profit, plus goods paid for earlier, minus sugar and napkins').toBeLessThanOrEqual(r.profit + goods);
  expect(r.cashAfter - r.cashBefore).toBeGreaterThan(r.profit);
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
