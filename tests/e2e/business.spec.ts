import { clickObject, completeShift, dispatch, expect, makeDrink, open, openShift, prepare, state, step, test, until, waitForTicket } from './helpers';

const SAVE_KEY = 'kuro-matcha-save';
test.beforeEach(async ({ page }) => open(page));

test('4. an upgrade is bought, changes play and survives a reload', async ({ page }) => {
  await prepare(page, '', { manualBar: true, customers: [{ drink: 'usucha', situation: null, at: 0 }] });
  const siftBand = async () => {
    await openShift(page);
    await waitForTicket(page);
    const id = (await state(page)).shift!.customers[0].id;
    await dispatch(page, { type: 'shift/startTicket', customerId: id });
    await dispatch(page, { type: 'shift/selectItem', item: 'bowl' });
    await step(page, 0.05);
    const m = (await state(page)).shift!.trays[0].drink!.meter!;
    expect(m.kind).toBe('sift');
    return m.bandHigh - m.bandLow;
  };
  const plain = await siftBand();
  // Leaving mid-shift restarts the week from the last save.
  await open(page);
  expect((await state(page)).phase).toBe('office');
  const cash = (await state(page)).business.cash;
  await page.getByTestId('tab-equipment').click();
  await page.getByTestId('buy-upgrade-sieve').click();
  expect((await state(page)).business.cash).toBe(cash - 1500);
  await open(page);
  expect((await state(page)).business.upgrades).toEqual(['sieve']);
  expect(await siftBand()).toBeCloseTo(plain * 1.4, 2);
});

test.describe('5. two weeks in a row below zero', () => {
  test('sell the newest branch at half its cost', async ({ page }) => {
    await prepare(page, "s = g.fixture('negative-cash'); g.edit.growTo(s, 3); g.edit.restock(s)");
    const newest = (await state(page)).business.branches.reduce((a, b) => (b.serial > a.serial ? b : a));
    await page.evaluate(() => window.__game!.clearEvents());
    await completeShift(page, 0.8);
    const after = await state(page);
    expect(after.phase).toBe('report');
    expect(after.business.branches.map((b) => b.id)).not.toContain(newest.id);
    expect(after.business.branches).toHaveLength(2);
    expect(after.business.reports.at(-1)!.soldBranch).toBe(newest.id);
    const events = await page.evaluate(() => window.__game!.events());
    expect(events).toContainEqual({ type: 'branchSold', branchId: newest.id, forced: true, refund: newest.cost / 2 });
  });
  test('end the run when only one branch is left', async ({ page }) => {
    await prepare(page, "s = g.fixture('negative-cash')");
    await completeShift(page, 0.8);
    expect((await state(page)).phase).toBe('gameover');
    await expect(page.getByTestId('gameover')).toBeVisible();
    await page.getByTestId('new-game').click();
    const fresh = await state(page);
    expect(fresh.phase).toBe('office');
    expect(fresh.business.week).toBe(1);
  });
  test('do nothing after the first week', async ({ page }) => {
    await prepare(page, "s = g.fixture('negative-cash'); s.business.negativeWeeks = 0");
    await completeShift(page, 0.8);
    const after = await state(page);
    expect(after.phase).toBe('report');
    expect(after.business.negativeWeeks).toBe(1);
  });
});

test('6. a bought branch reports its P&L at the current house standard', async ({ page }) => {
  await prepare(page, 's.business.qualityHistory = []; g.edit.atWeek(s, 5); s.business.cash = 20000');
  await page.getByTestId('tab-city').click();
  await page.getByTestId('site-1-1').click();
  await page.getByTestId('buy-site').click();
  expect((await state(page)).business.cash).toBe(16_000);
  await completeShift(page, 0.9);
  const report = (await state(page)).business.reports.at(-1)!;
  expect(report.branches).toHaveLength(2);
  const row = report.branches.find((b) => b.branchId === 'b-1-1')!;
  expect(row.handMade).toBe(false);
  expect(row.orders).toBeGreaterThan(0);
  expect(row.pnl.sales).toBeGreaterThan(0);
  expect(row.pnl.wages).toBeLessThan(0);
  expect(row.pnl.rent).toBeCloseTo(-700, 0);
  expect(report.houseStandard).toBeGreaterThan(0.8);
  expect(row.drinkQuality).toBeCloseTo(0.6 * report.houseStandard + 0.4 * row.staffSkill, 1);
  expect(row.profit).toBeCloseTo(Object.values(row.pnl).reduce((a, b) => a + b, 0), 0);
  await expect(page.getByTestId('report')).toBeVisible();
  await page.getByTestId('report-details').click();
  await expect(page.getByTestId('report-branch-b-1-1')).toBeVisible();
});

test('7. a new district stays locked until its grand opening passes', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  await page.getByTestId('tab-city').click();
  await page.getByTestId('site-2-0').click();
  await page.getByTestId('buy-site').click();
  let s = await state(page);
  expect(s.business.districts[1].status).toBe('pending');
  expect(s.business.homeBranchId).toBe('b-2-0');
  await page.getByTestId('site-2-1').click();
  await expect(page.getByTestId('buy-site')).toBeDisabled();
  expect((await dispatch(page, { type: 'office/buyBranch', district: 2, site: 1 })).ok).toBe(false);

  await page.evaluate(() => { const g = window.__game!, t = g.state(); g.edit.restock(t); g.load(t); });
  await completeShift(page, 0.5);
  s = await state(page);
  expect(s.business.reports.at(-1)!.grandOpening).toBe('failed');
  expect(s.business.districts[1].status).toBe('pending');
  await page.getByTestId('close-report').click();

  await page.evaluate(() => { const g = window.__game!, t = g.state(); g.edit.restock(t); t.business.homeBranchId = 'b-2-0'; g.load(t); });
  await completeShift(page, 0.85);
  s = await state(page);
  expect(s.business.reports.at(-1)!.grandOpening).toBe('passed');
  expect(s.business.districts[1].status).toBe('open');
  await page.getByTestId('close-report').click();
  expect((await dispatch(page, { type: 'office/buyBranch', district: 2, site: 1 })).ok).toBe(true);
});

test('8. the 100th branch reaches the ending', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-99'); s.business.inbox = []");
  await page.getByTestId('tab-city').click();
  await page.getByTestId('site-10-9').click();
  await page.getByTestId('buy-site').click();
  const s = await state(page);
  expect(s.business.branches).toHaveLength(100);
  expect(s.phase).toBe('ending');
  expect(s.view.camera).toBe('flyover');
  await expect(page.getByTestId('ending')).toBeVisible();
  await page.getByTestId('continue-after-ending').click();
  const after = await state(page);
  expect(after.phase).toBe('office');
  expect(after.business.endingSeen).toBe(true);
});

for (const [name, save] of [['corrupt', '{"version":1,"business":{'], ['old', '{"version":0,"phase":"office"}']]) {
  test(`9. a save that is ${name} starts a new game`, async ({ page }) => {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, save]);
    await open(page);
    const s = await state(page);
    expect(s.phase).toBe('office');
    expect(s.business.week).toBe(1);
    expect(s.business.cash).toBe(10_000);
    await expect(page.getByTestId('notice')).toBeVisible();
  });
}

test('10. below-market pay leads to a resignation that adds work to the next shift', async ({ page }) => {
  const moraleAfter = async (pay: 'below' | 'market') => {
    await prepare(page, 'g.edit.atWeek(s, 4)', { quitChance: 0 });
    await dispatch(page, { type: 'office/setPolicy', district: null, patch: { pay } });
    await completeShift(page, 0.8);
    const { staff } = (await state(page)).business.branches[0];
    return staff.reduce((sum, x) => sum + x.morale, 0) / staff.length;
  };
  expect(await moraleAfter('below')).toBeLessThan(await moraleAfter('market'));

  await prepare(page, "g.edit.atWeek(s, 4); s.business.policies.autoHire = false; for (const p of s.business.branches[0].staff) p.morale = p.role === 'till' ? 0.2 : 0.9",
    { manualBar: true, quitChance: 1, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }] });
  await page.getByTestId('tab-staff').click();
  await page.getByTestId('policy-pay-below').click();
  await completeShift(page, 0.8);
  let s = await state(page);
  expect(s.business.branches[0].staff.some((x) => x.role === 'till')).toBe(false);
  await page.getByTestId('close-report').click();
  await openShift(page);
  s = await state(page);
  expect(s.shift!.setup.missingRoles).toContain('till');
  expect(await until(page, "s.shift.chores.some((c) => c.kind === 'take-order')", 30)).toBe(true);
  expect(await until(page, "s.shift.customers[0].stage === 'waiting'", 10), 'nobody else takes the order').toBe(false);
  const chore = (await state(page)).shift!.chores.find((c) => c.kind === 'take-order')!;
  await dispatch(page, { type: 'shift/chore', choreId: chore.id });
  expect(await until(page, "s.shift.customers[0].stage === 'waiting'", 5)).toBe(true);
});

test('11. a late matcha shipment costs an emergency order, or takes matcha off the menu when the till is empty', async ({ page }) => {
  const late = async (cash: number) => {
    await prepare(page, `
      g.edit.atWeek(s, 5);
      const b = s.business, home = b.branches[0];
      b.cash = ${cash};
      b.recipes.push('hojicha-latte');
      b.policies.autoOrder = false;
      home.stock['matcha-daily'] = [{ ...home.stock['matcha-daily'][0], qty: 0 }];
      home.stock.milk = [{ ...home.stock.milk[0], qty: 5000, expiresWeek: 20 }];
      b.orders = [{ id: 'o-test', branchId: home.id, item: 'matcha-daily', qty: 3000, unitCost: 0.7, supplier: 'dockside', placedWeek: 4, arrivesWeek: 6, emergency: false, late: false, qualityDelta: 0 }]`,
    { lateChance: 1 });
    await completeShift(page, 0.8);
    await page.getByTestId('close-report').click();
    const { business } = await state(page);
    expect(business.week).toBe(6);
    expect(business.orders.find((o) => o.id === 'o-test')).toMatchObject({ late: true, arrivesWeek: 7 });
    await page.getByTestId('tab-supply').click();
  };
  await late(20000);
  await expect(page.getByTestId('menu-usucha')).toHaveAttribute('data-available', 'true');
  await late(-6000);
  await expect(page.getByTestId('menu-usucha')).toHaveAttribute('data-available', 'false');
  await expect(page.getByTestId('menu-hojicha-latte')).toHaveAttribute('data-available', 'true');
  await completeShift(page, 0.8);
  const s = await state(page);
  expect(Object.values(s.business.reports.at(-1)!.shift.drinks).every((d) => d.drink === 'hojicha-latte')).toBe(true);
});

test('13. reporting a review as fake removes a fake one and backfires on a real one', async ({ page }) => {
  const report = async (sample: number) => {
    await prepare(page, `g.edit.atWeek(s, 5); s.business.reviews = [g.edit.sampleReview(s, ${sample})]`);
    const before = (await state(page)).business;
    const { id, fake } = before.reviews[0];
    expect((await dispatch(page, { type: 'office/replyReview', reviewId: id, reply: 'report' })).ok).toBe(true);
    const after = (await state(page)).business;
    return { fake, before, after, review: after.reviews.find((r) => r.id === id) };
  };
  const fake = await report(2);
  expect(fake.fake).toBe(true);
  expect(fake.review?.removed ?? true).toBe(true);
  expect(fake.after.rating).toBeGreaterThanOrEqual(fake.before.rating);
  const real = await report(1);
  expect(real.fake).toBe(false);
  expect(real.review?.removed).toBe(false);
  expect(real.after.rating).toBeLessThan(real.before.rating);
  expect(real.after.trust).toBeLessThan(real.before.trust);
});

test('16. the inbox never shows more than 3 decisions with 100 branches', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-100')", { eventChance: 1 });
  let seen = 0;
  for (let week = 0; week < 8; week++) {
    const { inbox } = (await state(page)).business;
    seen = Math.max(seen, inbox.length);
    expect(inbox.length).toBeLessThanOrEqual(3);
    await expect(page.getByTestId('inbox-item')).toHaveCount(Math.min(1, inbox.length));
    await completeShift(page, 0.85);
    await page.getByTestId('close-report').click();
  }
  expect(seen, 'a big company has something to decide').toBeGreaterThan(0);
});

test('a week on the floor pays into the books', async ({ page }) => {
  await prepare(page, '', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }] });
  await openShift(page);
  await waitForTicket(page);
  const id = (await state(page)).shift!.customers[0].id;
  await makeDrink(page, id);
  expect(await until(page, "s.phase === 'report'", 400)).toBe(true);
  const row = (await state(page)).business.reports.at(-1)!.branches[0];
  expect(row.handMade).toBe(true);
  expect(row.pnl.sales).toBeCloseTo(600, 0);
});

test('19. furniture is bought, placed and saved, and a layout that blocks a seat is refused', async ({ page }) => {
  await page.getByTestId('tab-equipment').click();
  expect((await state(page)).view.camera).toBe('counter');
  const before = (await state(page)).business;
  await page.getByTestId('furniture-table-two').click();
  const placed = (await state(page)).business;
  expect(placed.cash).toBe(before.cash - 700);
  const piece = placed.layout.items.at(-1)!;
  expect(piece.kind).toBe('table-two');
  expect((await dispatch(page, { type: 'office/moveItem', itemId: piece.id, col: 8, row: 7, rot: piece.rot })).ok).toBe(true);
  const after = (await state(page)).business;
  expect(after.cash).toBe(before.cash - 700);
  expect(after.layout.items).toHaveLength(before.layout.items.length + 1);
  expect(after.layout.items.at(-1)).toMatchObject({ kind: 'table-two', col: 8, row: 7 });
  await expect(page.getByTestId('seats')).toHaveText('8');
  await open(page);
  expect((await state(page)).business.layout).toEqual(after.layout);
  await openShift(page);
  expect((await state(page)).shift!.tables).toHaveLength(8);

  // The chair at 10:4 has one free side left.
  await prepare(page, "s.business.layout.items.push({ id: 'f-8', kind: 'bamboo-pot', col: 10, row: 3, rot: 0 }, { id: 'f-9', kind: 'bamboo-pot', col: 11, row: 4, rot: 0 }, { id: 'f-10', kind: 'bamboo-pot', col: 8, row: 7, rot: 0 })");
  await page.getByTestId('tab-decorate').click();
  const tight = (await state(page)).business;
  await clickObject(page, 'furniture:f-10');
  await clickObject(page, 'cell:10:5');
  await expect(page.getByTestId('decorate-reason')).toHaveText('That would block a seat.');
  const refused = (await state(page)).business;
  expect(refused.layout).toEqual(tight.layout);
  expect(refused.cash).toBe(tight.cash);
});

test('20. ignoring the guests lowers the house standard, however good the few drinks are', async ({ page }) => {
  const standardAfter = async (serveRate: number) => {
    await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []; s.business.houseStandard = 0.9; s.business.qualityHistory = [0.9, 0.9, 0.9]; g.edit.restock(s)");
    await completeShift(page, 0.9, serveRate);
    return (await state(page)).business.houseStandard;
  };
  expect(await standardAfter(1)).toBeGreaterThan(0.85);
  expect(await standardAfter(0.7)).toBeGreaterThan(0.85);
  expect(await standardAfter(0)).toBeCloseTo(0.6, 5);
  expect(await standardAfter(0.1)).toBeLessThan(0.75);
});

test('21. one good drink does not pass a grand opening', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  expect((await dispatch(page, { type: 'office/buyBranch', district: 2, site: 0 })).ok).toBe(true);
  await page.evaluate(() => { const g = window.__game!, t = g.state(); g.edit.restock(t); g.load(t); });
  await completeShift(page, 1, 0.1);
  const { business } = await state(page);
  expect(business.reports.at(-1)!.grandOpening).toBe('failed');
  await expect(page.getByTestId('report')).toContainText('half your guests');
});

test('22. the office quotes the price a contract fixes and the guests lost to a rival and lost trust', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 30); s.business.cash = 20000; if (!s.business.recipes.includes('strawberry-matcha')) s.business.recipes.push('strawberry-matcha')");
  await page.getByTestId('tab-supply').click();
  await page.getByTestId('show-contracts').click();
  const row = page.locator('tr', { hasText: 'Strawberr' }).filter({ hasText: 'Fix price' });
  const quoted = Number((await row.locator('td.num').innerText()).replace('$', ''));
  await row.getByRole('button', { name: 'Fix price' }).click();
  expect(quoted).toBeCloseTo((await state(page)).business.contracts.at(-1)!.unitPrice, 2);

  const guests = async (rival: boolean) => {
    await prepare(page, `g.edit.atWeek(s, 10); s.business.branches[0].rating = 4.5; s.business.trust = ${rival ? 0.2 : 0.8}; s.business.branches[0].rivalNearby = ${rival}`);
    return Number(await page.getByTestId('expected-guests').getAttribute('data-value'));
  };
  expect(await guests(true)).toBeLessThan(await guests(false));
});

test('a free answer is always possible, even with no money', async ({ page }) => {
  await prepare(page, `
    g.edit.atWeek(s, 6);
    s.business.cash = -500;
    s.business.inbox = [{ id: 'i-test', kind: 'street-festival', title: 'Festival', body: 'Permits.', stake: 400, branchId: null, staffId: null, district: 1, choices: [{ id: 'join', label: 'Buy', detail: '', cost: 220 }, { id: 'skip', label: 'Skip it', detail: '', cost: 0 }], defaultChoiceId: 'skip' }]`);
  expect((await dispatch(page, { type: 'office/resolveInbox', itemId: 'i-test', choiceId: 'join' })).ok).toBe(false);
  await page.getByRole('button', { name: 'Skip it' }).click();
  expect((await state(page)).business.inbox).toHaveLength(0);
});
