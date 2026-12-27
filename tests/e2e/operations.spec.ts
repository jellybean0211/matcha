import { completeShift, dispatch, expect, open, openShift, prepare, state, test } from './helpers';

test.beforeEach(async ({ page }) => open(page));
const dollars = (v: number) => `${v < 0 ? '−' : ''}$${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

test('a tool is sold for half after a warning, stops working and stays sold', async ({ page }) => {
  await prepare(page, "s.business.upgrades = ['sieve', 'second-tray']; s.business.cash = 1000");
  await page.getByTestId('tab-equipment').click();
  const sell = page.getByTestId('sell-upgrade-sieve');
  await sell.click();
  expect((await state(page)).business.cash, 'the first click only warns').toBe(1000);
  await expect(sell).toContainText('lose $750');
  await sell.click();
  expect((await state(page)).business).toMatchObject({ cash: 1750, upgrades: ['second-tray'] });
  await expect(page.getByTestId('buy-upgrade-sieve')).toBeEnabled();
  expect((await dispatch(page, { type: 'office/sellUpgrade', upgrade: 'sieve' })).ok, 'only once').toBe(false);
  await open(page);
  expect((await state(page)).business.upgrades).toEqual(['second-tray']);
  await openShift(page);
  expect((await state(page)).shift!.setup.upgrades).toEqual(['second-tray']);
});

test('a tool sold while the cafe is open works until closing', async ({ page }) => {
  await prepare(page, "s.business.upgrades = ['second-tray']");
  await openShift(page);
  expect((await dispatch(page, { type: 'office/sellUpgrade', upgrade: 'second-tray' })).ok).toBe(true);
  const s = await state(page);
  expect(s.shift!.trays).toHaveLength(2);
  expect(s.business.upgrades).toEqual([]);
});

test('tables sell for half, down to the last seat', async ({ page }) => {
  await prepare(page, "s.business.cash = 1000; s.business.layout.items = [{ id: 'f-1', kind: 'table-one', col: 4, row: 5, rot: 0 }, { id: 'f-2', kind: 'table-two', col: 4, row: 7, rot: 0 }]");
  await page.getByTestId('tab-equipment').click();
  const sell = page.getByTestId('sell-table-two');
  await sell.click();
  await expect(sell).toContainText('lose $350');
  await sell.click();
  const { business } = await state(page);
  expect(business.cash).toBe(1350);
  expect(business.layout.items.map((i) => i.id)).toEqual(['f-1']);
  await expect(page.getByTestId('sell-table-two')).toHaveCount(0);
  await expect(page.getByTestId('sell-table-one')).toBeDisabled();
});

test('seven tabs, the cafe in view first, and requests one at a time above the timer', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich')");
  expect(await page.locator('[data-testid^="tab-"]').evaluateAll((all) => all.map((x) => x.getAttribute('data-testid')!.slice(4)))).toEqual(['supply', 'staff', 'equipment', 'decorate', 'reviews', 'books', 'city']);
  await expect(page.getByTestId('close-panel')).toHaveCount(0);
  const first = (await state(page)).business.inbox;
  expect(first).toHaveLength(3);
  await expect(page.getByTestId('inbox-item')).toHaveCount(1);
  const [ask, timer] = [await page.getByTestId('inbox-item').boundingBox(), await page.getByTestId('run-card').boundingBox()];
  expect(ask!.y).toBeGreaterThan(60);
  expect(ask!.y + ask!.height).toBeLessThanOrEqual(timer!.y);
  await page.getByTestId('inbox-choice-refuse').click();
  await expect(page.getByTestId('inbox-item')).toHaveAttribute('data-kind', first[1].kind);
  await page.getByTestId('tab-staff').click();
  await expect(page.getByTestId('inbox-item'), 'it stays beside an open panel').toBeVisible();
});

test('the books add up, week after week', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 20000');
  for (const quality of [0.9, 0]) {
    await completeShift(page, quality, quality ? 1 : 0);
    await page.getByTestId('close-report').click();
    await page.getByTestId('tab-books').click();
    const { business: b } = await state(page), r = b.reports.at(-1)!;
    await expect(page.getByTestId('books-profit')).toHaveText(dollars(r.profit));
    await expect(page.getByTestId('books-cash')).toHaveText(dollars(b.cash));
    const parts = await page.locator('[data-testid^="books-part-"]').evaluateAll((all) => all.map((x) => Number(x.getAttribute('data-value'))));
    expect(r.company.sales + r.company.tips - parts.reduce((s, v) => s + v, 0)).toBeCloseTo(r.profit, 0);
    await expect(page.getByTestId('books-loss')).toHaveCount(r.profit < 0 ? 1 : 0);
  }
  await page.getByTestId('books-trend-cash').click();
  await expect(page.getByRole('img', { name: 'Cash by week' })).toBeVisible();
  await expect(page.locator('.o-pnl')).toHaveCount(0);
  await page.getByTestId('books-details').click();
  await expect(page.locator('.o-pnl')).toBeVisible();
});

test('the books rank the branches and open one on the map', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-100'); s.business.inbox = []; s.business.branches.forEach((x, i) => { x.lastProfit = (i * 37) % 100 * 50 - 900 })");
  await page.getByTestId('tab-books').click();
  const rows = page.locator('[data-testid^="books-branch-"]');
  await expect(rows).toHaveCount(10);
  await page.getByTestId('books-all').click();
  await expect(rows).toHaveCount(100);
  const best = [...(await state(page)).business.branches].sort((x, y) => y.lastProfit - x.lastProfit)[0];
  await expect(rows.first()).toHaveAttribute('data-testid', `books-branch-${best.id}`);
  await rows.first().click();
  await expect(page.getByTestId(`site-${best.district}-${best.site}`)).toHaveAttribute('aria-pressed', 'true');
});

test('stock and review settings work with one cafe', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4)');
  await page.getByTestId('tab-supply').click();
  await page.getByTestId('policy-stockLevel-deep').click();
  await page.getByTestId('tab-reviews').click();
  await page.getByTestId('policy-reviewReply-refund').click();
  expect((await state(page)).business.policies).toMatchObject({ stockLevel: 'deep', reviewReply: 'refund' });
});

test('district rules and managers in an old save are folded into the company', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []; s.business.districts[0].manager = 'Ana B.'; s.business.districts[0].policyOverride = { pay: 'above', matchaGrade: 'premium' }; for (const x of s.business.branches) { x.staff.forEach((p) => { p.wage = 1150 }); x.stock['matcha-premium'] = x.stock['matcha-daily']; x.stock['matcha-daily'] = [] }");
  await dispatch(page, { type: 'office/setAvatar', look: (await state(page)).business.avatar });
  await open(page);
  const { business: b } = await state(page);
  expect(b.districts[0]).toMatchObject({ manager: null, policyOverride: null });
  expect(b.branches[0].staff[0].wage).toBe(1000);
  expect(b.branches[0].stock['matcha-daily'].length).toBeGreaterThan(0);
});

test('low cash turns the timer red and leads to the loan', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 6); s.business.cash = -500; s.business.inbox = []");
  await expect(page.getByTestId('run-card')).toHaveClass(/danger/);
  await page.getByTestId('go-loan').click();
  await expect(page.getByTestId('take-loan')).toBeVisible();
});
