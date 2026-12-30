/** The room is the menu: click a thing to act on it. */
import { clickObject, completeShift, dispatch, expect, finishShift, open, openShift, prepare, state, step, test } from './helpers';

test.beforeEach(async ({ page }) => open(page));
const team = async (page: Parameters<typeof state>[0]) => (await state(page)).business.branches[0].staff;

test('clicking the floor builds a table on that spot', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 2000');
  await clickObject(page, 'cell:6:6');
  await expect(page.getByTestId('dock')).toBeVisible();
  expect((await state(page)).view.ghost).toMatchObject({ col: 6, row: 6, valid: true });
  await expect(page.getByTestId('build-koi-tank'), 'too dear').toBeDisabled();
  const before = (await state(page)).business;
  await page.getByTestId('build-table-two').click();
  const { business: b } = await state(page), piece = b.layout.items.at(-1)!;
  expect(b.cash).toBe(before.cash - 1200);
  expect(piece.kind).toBe('table-two');
  expect(Math.abs(piece.col - 6) + Math.abs(piece.row - 6), 'it covers the tile that was clicked').toBeLessThanOrEqual(2);
  await expect(page.getByTestId('dock')).toHaveCount(0);
});

test('a table built while the cafe is open can be used at once, one with guests is not pulled away', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  await openShift(page);
  await step(page, 40);
  const before = (await state(page)).shift!, taken = before.tables.find((t) => t.customerId !== null)!;
  await clickObject(page, 'cell:6:6');
  await page.getByTestId('build-table-two').click();
  expect((await state(page)).shift!.tables).toHaveLength(before.tables.length + 2);
  const item = (await state(page)).business.layout.items.filter((i) => i.kind === 'table-two')[Math.floor(taken.id / 2)];
  expect((await dispatch(page, { type: 'office/sellItem', itemId: item.id })).ok).toBe(true);
  const { shift, business } = await state(page);
  expect(shift!.setup.layout.items.some((i) => i.id === item.id), 'it goes after closing').toBe(true);
  expect(business.layout.items.some((i) => i.id === item.id)).toBe(false);
  await finishShift(page);
  expect((await state(page)).phase).toBe('report');
});

test('clicking a table offers to turn or sell it', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 1000');
  await clickObject(page, 'furniture:f-1');
  await page.getByTestId('decorate-sell').click();
  await page.getByTestId('decorate-sell').click();
  const { business: b } = await state(page);
  expect(b.layout.items.some((i) => i.id === 'f-1')).toBe(false);
  expect(b.cash).toBe(1600);
});

test('clicking a member of staff promotes, raises, fires and replaces them', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 9000; for (const p of s.business.branches[0].staff) p.morale = 0.5');
  await completeShift(page, 0.8);
  await page.getByTestId('close-report').click();
  await clickObject(page, 'staff:till');
  const till = async () => (await team(page)).find((x) => x.role === 'till')!;
  const was = await till();
  await expect(page.getByTestId('dock')).toContainText(was.name);
  await page.getByTestId('staff-promote').click();
  const up = await till();
  expect(up.level).toBe(2);
  await expect(page.locator('.o-pop.big')).toContainText('Level up');
  expect(up.skill).toBeGreaterThan(was.skill);
  expect(up.wage).toBeGreaterThan(was.wage);
  await page.getByTestId('staff-raise').click();
  expect((await till()).morale).toBeGreaterThan(up.morale);
  await page.getByTestId('staff-promote').click();
  expect((await till()).level).toBe(3);
  await expect(page.getByTestId('staff-promote')).toBeDisabled();

  await page.getByTestId('staff-fire').click();
  expect(await team(page), 'the first click only warns').toHaveLength(3);
  await page.getByTestId('staff-fire').click();
  expect(await team(page)).toHaveLength(2);
  const [a] = (await state(page)).business.applicants;
  await page.getByTestId(`hire-${a.id}`).click();
  expect((await till()).name).toBe(a.name);
  await expect(page.getByTestId('dock')).toContainText(a.name);
});

test('an empty role shows a bubble that leads to the applicants', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 9000');
  await completeShift(page, 0.8);
  await page.getByTestId('close-report').click();
  const s = (await team(page)).find((x) => x.role === 'floor')!;
  await dispatch(page, { type: 'office/fire', branchId: 'b-1-0', staffId: s.id });
  await page.getByTestId('bubble-floor').click();
  await expect(page.locator('[data-testid^="hire-"]').first()).toBeVisible();
});

test('staff cannot be changed before week 3', async ({ page }) => {
  await clickObject(page, 'staff:till');
  await expect(page.getByTestId('staff-promote')).toBeDisabled();
  await expect(page.getByTestId('staff-fire')).toBeDisabled();
});

test('the head barista and the tools on the counter open their own actions', async ({ page }) => {
  await prepare(page, 's.business.cash = 9000');
  await clickObject(page, 'player');
  await page.getByTestId('buy-course').click();
  expect((await state(page)).business.courses).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('dock')).toHaveCount(0);
  expect((await state(page)).clock.paused).toBe(false);
  await clickObject(page, 'station:whisk');
  await expect(page.getByTestId('buy-upgrade-sieve')).toBeVisible();
});

test('money is raised at the bank desk, behind the plus on the cash', async ({ page }) => {
  await prepare(page, 's.business.cash = 1000');
  await page.getByTestId('open-bank').click();
  await page.getByTestId('loan-10000').click();
  await page.getByTestId('take-loan').click();
  let { business: b } = await state(page);
  expect(b.cash).toBe(11_000);
  expect(b.loan).toMatchObject({ principal: 10_000 });
  await page.getByTestId('repay-loan').click();
  ({ business: b } = await state(page));
  expect(b).toMatchObject({ cash: 1000, loan: null });
});

test('the week ends with up to three stars', async ({ page }) => {
  for (const [quality, serve, stars] of [[0.95, 1, 3], [0.2, 0, 0]] as const) {
    await prepare(page, 'g.edit.atWeek(s, 3); g.edit.restock(s)');
    await completeShift(page, quality, serve);
    await expect(page.getByTestId('week-stars')).toHaveAttribute('data-stars', String(stars));
  }
});

test('an investor pays for a slice of the company and gets that slice of each profit until it is bought back', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 5); s.business.cash = 9000; s.business.history = []');
  await page.getByTestId('open-bank').click();
  await expect(page.getByTestId('sell-shares')).toBeDisabled();
  await page.evaluate(() => { const g = window.__game!, s = g.state(); s.business.history = [2, 3, 4].map((week) => ({ week, sales: 9000, profit: 2000, cash: 9000, branches: 1, rating: 4, quality: 0.7 })); g.load(s); });
  await page.getByTestId('open-bank').click();
  await page.getByTestId('sell-shares').click();
  let { business: b } = await state(page);
  expect(b.cash, '26 weeks of profit and the cash, a tenth of it').toBe(9000 + 6100);
  expect(b.investor).toEqual({ share: 0.1, paid: 0 });
  await completeShift(page, 0.9);
  ({ business: b } = await state(page));
  const report = b.reports.at(-1)!;
  expect(report.profit).toBeGreaterThan(0);
  expect(report.dividend).toBeCloseTo(report.profit * 0.1, 4);
  await page.evaluate(() => { const g = window.__game!, s = g.state(); s.phase = 'office'; s.business.inbox = []; s.business.cash = 90000; g.load(s); });
  await page.getByTestId('open-bank').click();
  await page.getByTestId('buy-shares').click();
  expect((await state(page)).business.investor!.share).toBe(0);
});
