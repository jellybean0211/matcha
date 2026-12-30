import { completeShift, dispatch, expect, open, openPanel, openShift, prepare, state, test } from './helpers';

test.beforeEach(async ({ page }) => open(page));
const ringgit = (v: number) => `${v < 0 ? '−' : ''}RM${Math.abs(Math.round(v)).toLocaleString('en-US')}`;

test('a tool is sold for half after a warning, stops working and stays sold', async ({ page }) => {
  await prepare(page, "s.business.upgrades = ['sieve', 'second-tray']; s.business.cash = 1700");
  await openPanel(page, 'shop');
  const sell = page.getByTestId('sell-upgrade-sieve');
  await sell.click();
  expect((await state(page)).business.cash, 'the first click only warns').toBe(1700);
  await expect(sell).toContainText('lose RM1,300');
  await sell.click();
  expect((await state(page)).business).toMatchObject({ cash: 3000, upgrades: ['second-tray'] });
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
  await openPanel(page, 'shop');
  const sell = page.getByTestId('sell-table-two');
  await sell.click();
  await expect(sell).toContainText('lose RM600');
  await sell.click();
  const { business } = await state(page);
  expect(business.cash).toBe(1600);
  expect(business.layout.items.map((i) => i.id)).toEqual(['f-1']);
  await expect(page.getByTestId('sell-table-two')).toHaveCount(0);
  await expect(page.getByTestId('sell-table-one')).toBeDisabled();
});

test('seven buttons, the cafe in view first, and requests one at a time above the timer', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich')");
  expect(await page.locator('[data-testid^="tab-"]').evaluateAll((all) => all.map((x) => x.getAttribute('data-testid')!.slice(4)))).toEqual(['shop', 'menu', 'staff', 'supply', 'reviews', 'books', 'city']);
  await expect(page.getByTestId('close-panel')).toHaveCount(0);
  const first = (await state(page)).business.inbox;
  expect(first).toHaveLength(3);
  await expect(page.getByTestId('inbox-item')).toHaveCount(1);
  const [ask, timer] = [await page.getByTestId('inbox-item').boundingBox(), await page.getByTestId('run-card').boundingBox()];
  expect(ask!.y).toBeGreaterThan(60);
  expect(ask!.y + ask!.height).toBeLessThanOrEqual(timer!.y);
  await page.getByTestId('inbox-choice-refuse').click();
  await expect(page.getByTestId('inbox-item')).toHaveAttribute('data-kind', first[1].kind);
  await page.getByTestId('tab-shop').click();
  await expect(page.getByTestId('inbox-item'), 'a menu folds it away').toHaveCount(0);
  await page.getByTestId('go-request').click();
  await expect(page.getByTestId('inbox-item')).toBeVisible();
});

test('the books add up, week after week', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 20000');
  for (const quality of [0.9, 0]) {
    await completeShift(page, quality, quality ? 1 : 0);
    await page.getByTestId('close-report').click();
    await page.getByTestId('tab-books').click();
    const { business: b } = await state(page), r = b.reports.at(-1)!;
    await expect(page.getByTestId('books-profit')).toHaveText(ringgit(r.profit));
    await expect(page.getByTestId('books-cash')).toHaveText(ringgit(b.cash));
    const parts = await page.locator('[data-testid^="books-part-"]').evaluateAll((all) => all.map((x) => Number(x.getAttribute('data-value'))));
    expect(r.company.sales + r.company.tips - parts.reduce((s, v) => s + v, 0)).toBeCloseTo(r.profit, 0);
    await expect(page.getByTestId('books-loss')).toHaveCount(r.profit < 0 ? 1 : 0);
    if (quality) await page.getByTestId('close-panel').click();
  }
  await page.getByTestId('books-trend-cash').click();
  await expect(page.getByRole('img', { name: 'Cash by week' })).toBeVisible();
  await expect(page.locator('.o-pnl')).toHaveCount(0);
  await page.getByTestId('books-details').click();
  await expect(page.locator('.o-pnl')).toBeVisible();
});

test('the books show what was invested: renovation, deposit, equipment, menu and decor', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 9); g.edit.growTo(s, 2); s.business.cash = 90000');
  const parts = () => page.locator('[data-testid^="books-capex-"]').evaluateAll((all) => Object.fromEntries(all.map((x) => [x.getAttribute('data-testid')!.slice(12), Number(x.getAttribute('data-value'))])));
  await page.getByTestId('tab-books').click();
  await expect(page.locator('[data-testid^="books-capex-"]')).toHaveCount(5);
  expect(await parts(), 'the two cafes owned at the start').toEqual({ renovation: 7000, deposit: 4200, equipment: 2800, menu: 0, decor: 0 });
  const cash = (await state(page)).business.cash;
  for (const action of [
    { type: 'office/buyBranch', district: 1, site: 2 }, { type: 'office/buyCourse' }, { type: 'office/setFloor', floor: 'checker' },
  ] as const) expect(await dispatch(page, action), action.type).toEqual({ ok: true });
  await expect(page.locator('[data-testid^="books-capex-"]'), 'the map shows the new cafe first').toHaveCount(6);
  const { business: b } = await state(page), spent = cash - b.cash, bought = await parts();
  expect(bought).toMatchObject({ renovation: 10_500, deposit: 6300, equipment: 4200 });
  expect(bought.menu).toBeGreaterThan(0);
  expect(bought.decor).toBeGreaterThan(0);
  expect(Object.values(bought).reduce((s, v) => s + v, 0)).toBeCloseTo(14_000 + spent, 0);
  await expect(page.getByTestId('books-capex-week')).toContainText(ringgit(spent));
  await completeShift(page, 0.9);
  await page.getByTestId('close-report').click();
  const after = (await state(page)).business;
  expect(after.reports.at(-1)!.capitalSpend).toBeCloseTo(spent, 0);
  expect(after.history.at(-1)!.capex).toBeCloseTo(spent, 0);
  await expect(page.getByTestId('books-capex-week')).toHaveCount(0);
  await page.getByTestId('books-trend-invested').click();
  await expect(page.getByRole('img', { name: 'Invested by week' })).toBeVisible();
  expect((await dispatch(page, { type: 'office/sellBranch', branchId: b.branches[2].id })).ok).toBe(true);
  expect(await parts(), 'half of it comes back').toMatchObject({ renovation: 8750, deposit: 5250, equipment: 3500 });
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

test('a save from before ringgit is converted once: wages, cash, place names and seasons', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full')");
  await dispatch(page, { type: 'office/setAvatar', look: (await state(page)).business.avatar });
  await page.evaluate(() => {
    const key = 'kuro-matcha-save', s = JSON.parse(localStorage.getItem(key)!), b = s.business, [home] = b.branches;
    delete b.currency;
    delete b.capex;
    for (const d of b.districts) d.status = d.id === 1 ? 'open' : 'locked';
    Object.assign(b, { cash: 4000, weather: 'snow', forecast: 'snow' });
    b.events = [{ id: 'e-test', kind: 'snow-delay', title: 'Snow', detail: '', startWeek: b.week, endWeek: b.week, branchId: null, district: null, demand: 1 }];
    home.name = 'Maple Row 1';
    home.staff[0].wage = 733;
    home.staff[1].wage = 1100;
    localStorage.setItem(key, JSON.stringify(s));
  });
  for (let load = 0; load < 2; load++) {
    await open(page);
    const { business: b } = await state(page);
    expect(b.branches[0].staff.slice(0, 2).map((x) => x.wage)).toEqual([461, 692]);
    expect(b.cash, 'still buys exactly one cafe').toBe(7000);
    expect(b.branches[0].name).toBe('TTDI 1');
    expect(b.capex.total, 'worked out from the cafes owned').toMatchObject({ renovation: 3500 * b.branches.length, deposit: 2100 * b.branches.length });
    expect(b).toMatchObject({ weather: 'storm', forecast: 'storm', events: [{ kind: 'flood-delay' }] });
    await dispatch(page, { type: 'office/setAvatar', look: b.avatar });
  }
});

test('low cash turns the timer red and leads to the loan', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 6); s.business.cash = -500; s.business.inbox = []");
  await expect(page.getByTestId('run-card')).toHaveClass(/danger/);
  await page.getByTestId('go-loan').click();
  await expect(page.getByTestId('take-loan')).toBeVisible();
});
