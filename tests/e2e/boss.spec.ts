import { clickObject, completeShift, dispatch, expect, open, openPanel, openShift, PANELS, prepare, state, step, test, until } from './helpers';

/** The boss only spends. Nothing in these tests makes, serves, cleans, orders or replies. */
test.beforeEach(async ({ page }) => open(page));

test('the team runs a whole week and brings in the money', async ({ page }) => {
  await prepare(page, '');
  await openShift(page);
  expect(await until(page, "s.phase === 'report'", 400)).toBe(true);
  const { shift } = (await state(page)).business.reports.at(-1)!;
  expect(shift.totals.served).toBeGreaterThan(3);
  expect(shift.totals.sales).toBeGreaterThan(0);
  expect(shift.averageQuality).toBeGreaterThan(0.6);
});

test('weeks follow each other with no input after the first', async ({ page }) => {
  await prepare(page, '');
  await step(page, 30);
  expect((await state(page)).phase, 'the first week waits for the boss').toBe('office');
  await openShift(page);
  expect(await until(page, "s.phase === 'shift' && s.business.week === 3", 900)).toBe(true);
  expect((await state(page)).business.history.length).toBe(2);
});

test('the countdown can be held, and a request for money waits for an answer', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await completeShift(page, 0.8);
  await page.getByTestId('hold-report').click();
  await step(page, 30);
  expect((await state(page)).phase).toBe('report');
  await page.getByTestId('close-report').click();
  await page.getByTestId('hold-week').click();
  await step(page, 30);
  expect((await state(page)).phase).toBe('office');
  await page.getByTestId('hold-week').click();
  expect(await until(page, "s.phase === 'shift'", 10)).toBe(true);

  await prepare(page, "s = g.fixture('empire-100')", { eventChance: 1 });
  await completeShift(page, 0.85);
  await page.getByTestId('close-report').click();
  expect((await state(page)).business.inbox.length).toBeGreaterThan(0);
  await expect(page.getByTestId('inbox-item').first()).toBeVisible();
  await step(page, 30);
  expect((await state(page)).phase).toBe('office');
});

test('money can be spent while the cafe is open, and it survives leaving', async ({ page }) => {
  await prepare(page, 's.business.cash = 9000');
  await openShift(page);
  await step(page, 20);
  const cash = (await state(page)).business.cash - 2100;
  await clickObject(page, 'player');
  await page.getByTestId('buy-course').click();
  const s = await state(page);
  expect(s.phase).toBe('shift');
  expect(s.business.courses).toBe(1);
  expect(s.business.cash).toBe(cash);
  await expect(page.getByTestId('cash')).toHaveText(`RM${Math.round(cash).toLocaleString('en-US')}`);
  await open(page);
  const after = await state(page);
  expect(after.phase, 'the week starts again').toBe('office');
  expect(after.business).toMatchObject({ courses: 1, week: 1 });
  expect(after.business.cash, 'the takings of the unfinished week go back').toBeCloseTo(cash - s.business.till!.paid, 2);
});

test('courses make better drinks', async ({ page }) => {
  const quality = (courses: number) => page.evaluate((c) => {
    const g = window.__game!;
    let sum = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = g.newState(seed);
      s.business.courses = c;
      s.business.overrides = { eventChance: 0 };
      g.load(s);
      g.dispatch({ type: 'office/startShift' });
      g.stepUntil((x) => x.phase === 'report', 400);
      sum += g.state().business.reports.at(-1)!.shift.averageQuality!;
    }
    return sum / 6;
  }, courses);
  expect(await quality(5)).toBeGreaterThan((await quality(0)) + 0.1);
});

test('the barista settles an argument and covers an empty role alone', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 2); s.business.branches[0].staff = s.business.branches[0].staff.filter((x) => x.role !== 'till')",
    { customers: [{ type: 'regular', drink: 'usucha', situation: 'shouts-at-staff', at: 0 }, { type: 'regular', drink: 'usucha', situation: null, at: 20 }] });
  await openShift(page);
  expect(await until(page, 's.shift.dialogue !== null', 60)).toBe(true);
  expect(await until(page, 's.shift.dialogue === null', 6)).toBe(true);
  expect(await until(page, 's.shift.totals.served >= 1', 90)).toBe(true);
});

test('the team fills vacancies, repairs machines and orders stock', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 6); const x = s.business.branches[0]; x.staff = x.staff.slice(1); for (const e of x.equipment) e.condition = 0.3; x.stock['matcha-daily'][0].qty = 1200; s.business.cash = 20000");
  await completeShift(page, 0.8);
  await completeShift(page, 0.8).catch(() => {});
  await page.getByTestId('close-report').click();
  const { business: b } = await state(page);
  expect(b.branches[0].staff).toHaveLength(3);
  expect(b.branches[0].equipment.every((e) => !e.broken && e.condition > 0.5)).toBe(true);
  expect(b.orders.length).toBeGreaterThan(0);
});

test('nothing on screen asks for hands-on work', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  await openShift(page);
  for (const tab of PANELS) {
    if (tab !== PANELS[0]) await page.getByTestId('close-panel').click();
    await openPanel(page, tab);
    for (const id of ['chore', 'dialogue', 'hold-button', 'restock', 'order-all', 'reply-apologise', 'reply-report']) await expect(page.getByTestId(id)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(hire (?!a manager)|order|service|repair|reply|work here)\b/i })).toHaveCount(0);
  }
});

test('the open cafe cannot be sold mid-week, and the speed setting is kept', async ({ page }) => {
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []");
  await openShift(page);
  const { branchId } = (await state(page)).shift!.setup;
  expect((await dispatch(page, { type: 'office/sellBranch', branchId })).ok).toBe(false);
  await page.getByTestId('speed-4').click();
  await open(page);
  expect((await state(page)).settings.speed).toBe(4);
});

test('the 100th cafe can be bought in the middle of a week', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-100'); s.business.inbox = []; s.business.cash = 5000000");
  const before = await state(page);
  if (before.business.branches.length >= 100) await page.evaluate(() => {
    const g = window.__game!, s = g.state();
    const last = s.business.branches.findLast((x) => x.id !== s.business.homeBranchId)!;
    s.business.branches = s.business.branches.filter((x) => x !== last);
    s.business.endingSeen = false;
    g.load(s);
  });
  await openShift(page);
  const missing = await page.evaluate(() => {
    const b = window.__game!.state().business;
    for (let district = 1; district <= 10; district++) for (let site = 0; site < 10; site++) if (!b.branches.some((x) => x.district === district && x.site === site)) return { district, site };
    return null;
  });
  expect((await dispatch(page, { type: 'office/buyBranch', ...missing! })).ok).toBe(true);
  expect((await state(page)).phase).toBe('ending');
  await page.getByTestId('continue-after-ending').click();
  expect((await state(page)).phase).toBe('office');
});

test('a save from the version where the player made the drinks still loads', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 5); s.business.houseStandard = 0.85');
  await page.evaluate(() => {
    const key = 'kuro-matcha-save', s = JSON.parse(localStorage.getItem(key)!);
    delete s.auto; delete s.settings.speed; delete s.business.courses;
    s.business.policies.autoOrder = false;
    localStorage.setItem(key, JSON.stringify(s));
  });
  await open(page);
  const s = await state(page);
  expect(s.business.week).toBe(5);
  expect(s.business.courses).toBe(3);
  expect(s.business.policies.autoOrder).toBe(true);
  expect(await until(page, "s.phase === 'shift'", 10)).toBe(true);
});
