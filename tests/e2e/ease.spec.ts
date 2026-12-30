/** What playtesters stumbled over: things in the way, clicks that mislead, time that runs while you read. */
import { clickObject, completeShift, dispatch, expect, open, openPanel, openShift, prepare, state, step, test, until } from './helpers';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => open(page));
const pointOf = (page: Page, id: string) => page.evaluate((i) => window.__game!.clickPoint(i as 'player'), id);
const box = async (page: Page, id: string) => (await page.getByTestId(id).first().boundingBox())!;

for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
  test(`what you clicked stays in view beside its buttons at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 9000; s.business.inbox = []');
    for (const id of ['cell:6:8', 'cell:11:8', 'staff:till', 'staff:floor', 'player', 'furniture:f-1']) {
      await page.keyboard.press('Escape');
      if (await page.getByTestId('pause-overlay').isVisible()) await page.getByTestId('resume').click();
      await clickObject(page, id as 'player');
      const dock = await box(page, 'dock'), card = await box(page, 'run-card'), at = (await pointOf(page, id.startsWith('furniture') ? 'cell:0:6' : id));
      if (!at) continue;
      expect(at.y, `${id} above the bar`).toBeLessThan(dock.y);
      expect(at.x, `${id} left of the card`).toBeLessThan(card.x);
    }
  });
}

test('the week neither opens nor closes behind an open menu', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.auto = { left: 6, held: false }');
  await openPanel(page, 'shop');
  await step(page, 40);
  expect((await state(page)).phase, 'reading the shop').toBe('office');
  await page.getByTestId('close-panel').click();
  expect(await until(page, "s.phase === 'shift'", 12)).toBe(true);
  await openPanel(page, 'books');
  await step(page, 400);
  expect((await state(page)).phase, 'the report waits').toBe('shift');
  await page.getByTestId('see-report').click();
  await step(page, 0.1);
  await expect(page.getByTestId('report')).toBeVisible();
});

test('news never covers an open menu', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 30000');
  await openPanel(page, 'shop');
  await page.getByTestId('buy-upgrade-sieve').click();
  await dispatch(page, { type: 'office/buyCourse' });
  const menu = (await page.locator('.o-menu').boundingBox())!, close = await box(page, 'close-panel');
  for (const pop of await page.locator('.o-pop').all()) {
    const p = (await pop.boundingBox())!;
    expect(p.x >= Math.max(menu.x + menu.width, close.x + close.width) || p.y + p.height <= menu.y, 'beside the menu').toBe(true);
  }
});

test('the goal button stays where it is, and a double click buys once', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 30000; s.business.courses = 1');
  const before = await box(page, 'step-buy'), tables = async () => (await state(page)).business.layout.items.filter((i) => i.kind === 'table-two').length, had = await tables();
  await page.getByTestId('step-buy').dblclick();
  expect(await tables()).toBe(had + 1);
  await expect(page.getByTestId('step-buy')).toBeEnabled();
  const after = await box(page, 'step-buy');
  expect([after.x, after.y, after.height].map(Math.round)).toEqual([before.x, before.y, before.height].map(Math.round));
  await openShift(page);
  const open = await box(page, 'step-buy');
  expect(Math.round(open.y), 'the same place while the cafe is open').toBe(Math.round(before.y));
  await openPanel(page, 'shop');
  await page.getByTestId('furniture-table-two').dblclick();
  expect(await tables()).toBe(had + 2);
});

test('the team is one button away: each person opens, an empty role hires, a full roster adds hands', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 9000');
  await completeShift(page, 0.8);
  await page.getByTestId('close-report').click();
  await page.getByTestId('tab-staff').click();
  const [s] = (await state(page)).business.branches[0].staff;
  await page.getByTestId(`mate-${s.role}`).click();
  await expect(page.getByTestId('dock')).toContainText(s.name);
  await dispatch(page, { type: 'office/fire', branchId: 'b-1-0', staffId: s.id });
  await page.getByTestId('tab-staff').click();
  await expect(page.getByTestId(`mate-${s.role}`)).toContainText('Hire');
  await page.getByTestId(`mate-${s.role}`).click();
  await expect(page.locator('[data-testid^="hire-"]').first()).toBeVisible();
  expect(await pointOf(page, 'helper')).toBeNull();
  await dispatch(page, { type: 'office/setPolicy', district: null, patch: { roster: 'full' } });
  expect(await pointOf(page, 'helper'), 'one more pair of hands in the room').not.toBeNull();
});

test('a new player is shown what can be clicked', async ({ page }) => {
  const hint = page.getByTestId('hint');
  await expect(hint).toHaveAttribute('data-step', 'floor');
  await clickObject(page, 'cell:6:6');
  await expect(hint).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(hint).toHaveAttribute('data-step', 'barista');
  await clickObject(page, 'player');
  await page.keyboard.press('Escape');
  await expect(hint).toBeHidden();
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await expect(hint).toHaveAttribute('data-step', 'team');
});

test('a tile lights up under the pointer, and a tile that must stay free says so', async ({ page }) => {
  const at = (await pointOf(page, 'cell:6:7'))!;
  await page.mouse.move(at.x, at.y);
  await expect.poll(async () => (await state(page)).view.hover).toBe('cell:6:7');
  await clickObject(page, 'cell:9:9');
  await expect(page.locator('.o-pop')).toContainText(/free/i);
});

test('buttons that wait for week 3 say so, and a promotion shows the new wage', async ({ page }) => {
  await clickObject(page, 'staff:till');
  for (const id of ['staff-promote', 'staff-raise', 'staff-fire']) await expect(page.getByTestId(id)).toContainText('Week 3');
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.cash = 9000');
  await clickObject(page, 'staff:till');
  await expect(page.getByTestId('staff-promote')).toContainText(/\+RM\d+\/wk/);
});

test('moving to another cafe names what the old one loses', async ({ page }) => {
  await prepare(page, 'g.edit.growTo(s, 3); g.edit.atWeek(s, 9); s.business.branches[0].lastProfit = 5000');
  await page.getByTestId('tab-city').click();
  await page.getByTestId('site-1-1').click();
  await page.getByTestId('visit-branch').click();
  expect((await state(page)).business.homeBranchId, 'the first click only warns').toBe('b-1-0');
  await expect(page.getByTestId('visit-branch')).toContainText(/TTDI 1.*RM/);
  await page.getByTestId('visit-branch').click();
  expect((await state(page)).business.homeBranchId).toBe('b-1-1');
});

test('menus close with their own button, with a click beside them, and the shop rolls with the wheel', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await openPanel(page, 'shop');
  const shelf = page.locator('.o-shelf');
  await shelf.hover();
  await page.mouse.wheel(0, 500);
  await expect.poll(() => shelf.evaluate((el) => el.scrollLeft)).toBeGreaterThan(200);
  await page.getByTestId('shelf-back').click();
  await expect.poll(() => shelf.evaluate((el) => el.scrollLeft)).toBeLessThan(200);
  await page.getByTestId('tab-shop').click();
  await expect(page.locator('.o-menu')).toHaveCount(0);
  await openPanel(page, 'shop');
  await page.mouse.click(700, 120);
  await expect(page.locator('.o-menu')).toHaveCount(0);
  await expect(page.getByTestId('dock')).toHaveCount(0);
});

test('a price you can pay is never refused: thin savings are a warning', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 3); g.edit.atWeek(s, 6); s.business.courses = 2; s.business.recipes.push('hojicha-latte'); s.business.cash = 7500");
  const buy = page.getByTestId('step-buy');
  await expect(buy).toBeEnabled();
  await expect(buy).not.toHaveClass(/btn-primary/);
  await expect(page.getByTestId('next-step')).toContainText('Leaves only RM500');
});

test('a sad face for a mood, an exclamation mark for a question', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich'); s.business.branches[0].staff.find((x) => x.role === 'wash').morale = 0.2");
  const asker = (await state(page)).business.branches[0].staff.find((x) => x.id === 'x') ?? (await state(page)).business.branches[0].staff.find((x) => x.role === 'till')!;
  await expect(page.getByTestId(`bubble-${asker.role}`)).toHaveText('!');
  await expect(page.getByTestId('bubble-wash').locator('svg')).toBeVisible();
});

test('turning a table sticks, and the room opens the menu each thing stands for', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await clickObject(page, 'furniture:f-1');
  const rot = async () => (await state(page)).business.layout.items.find((i) => i.id === 'f-1')!.rot, was = await rot();
  await page.getByTestId('decorate-turn').click();
  await page.keyboard.press('Escape');
  expect(await rot()).not.toBe(was);
  await clickObject(page, 'board');
  await expect(page.locator('.o-menu.m-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await clickObject(page, 'fridge');
  await expect(page.locator('.o-menu.m-supply')).toBeVisible();
});

test('the report says what each star is for', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); g.edit.restock(s)');
  await completeShift(page, 0.95);
  for (const name of ['Good drinks', 'Profit', 'Few walked out']) await expect(page.getByTestId('week-stars')).toContainText(name);
});

test('a full star jar waits for a tap', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.jar.have = 9');
  await openShift(page);
  await until(page, 's.business.jar.have >= 10');
  const before = (await state(page)).business;
  await page.getByTestId('tip-jar').click();
  const after = (await state(page)).business;
  expect(after.jar.filled).toBe(before.jar.filled + 1);
  expect(after.cash).toBeGreaterThan(before.cash);
});

test('numbers: the bank keeps its word, drinks with a delivery today are not sold out, investors count cash', async ({ page }) => {
  await page.getByTestId('tab-menu').click();
  await expect(page.locator('.m-menu')).not.toContainText('Sold out');
  await prepare(page, 'g.edit.atWeek(s, 5); s.business.cash = 9000');
  await page.getByTestId('open-bank').click();
  await page.getByTestId('loan-10000').click();
  await expect(page.getByTestId('loan-10000')).toHaveAttribute('aria-pressed', 'true');
  const offered = (await page.locator('.o-contract').innerText()).match(/RM([\d.]+) ×/)![1];
  await page.getByTestId('take-loan').click();
  expect((await state(page)).business.loan!.weeklyPayment).toBeCloseTo(Number(offered), 2);
  const price = async () => Number((await page.getByTestId('sell-shares').innerText()).replace(/\D/g, '').slice(2));
  const load = (cash: number) => prepare(page, `g.edit.atWeek(s, 5); s.business.cash = ${cash}; s.business.history = [2, 3, 4].map((week) => ({ week, sales: 9000, profit: 2000, cash: 9000, branches: 1, rating: 4, quality: 0.7 }))`);
  await load(1000);
  await page.getByTestId('open-bank').click();
  const poor = await price();
  await expect(page.getByTestId('investor')).toContainText(/about RM\d+/i);
  await load(41_000);
  await page.getByTestId('open-bank').click();
  expect(await price() - poor).toBe(4000);
});

test('every district pays back within a year', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-99'); s.business.inbox = []; s.business.cash = 9e6");
  await page.getByTestId('tab-city').click();
  await page.getByTestId(/^site-10-/).last().click();
  const weeks = Number((await page.getByTestId('site-payback').innerText()).replace(/\D/g, ''));
  expect(weeks).toBeLessThanOrEqual(52);
});

test('the reasons in the report add up to the change they explain', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-12'); s.business.inbox = []");
  await completeShift(page, 0.85);
  await page.getByTestId('close-report').click();
  await completeShift(page, 0.6, 0.6);
  const shown = await page.locator('.o-moved [data-value]').evaluateAll((all) => all.map((x) => Number(x.getAttribute('data-value'))));
  const [before, now] = (await state(page)).business.reports.slice(-2);
  expect(Math.abs(shown.reduce((s, v) => s + v, 0) - (now.profit - before.profit))).toBeLessThan(5);
});

test('a fast second click never answers, sells or signs something that just appeared', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich')");
  const before = (await state(page)).business.inbox.length;
  const at = await box(page, 'inbox-choice-agree');
  for (let i = 0; i < 2; i++) await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  expect((await state(page)).business.inbox, 'only the first visitor got an answer').toHaveLength(before - 1);
  await page.getByTestId('open-bank').click();
  await expect(page.getByTestId('take-loan'), 'no amount is chosen for you').toBeDisabled();
  await prepare(page, "s = g.fixture('district-full'); s.business.inbox = []; s.business.cash = 90000");
  await page.getByTestId('tab-city').click();
  const buy = await box(page, 'buy-site'), cafes = (await state(page)).business.branches.length;
  for (let i = 0; i < 4; i++) await page.mouse.click(buy.x + buy.width / 2, buy.y + buy.height / 2);
  expect((await state(page)).business.branches, 'bought once, not sold').toHaveLength(cafes + 1);
});

test('time can be stopped from the first open week on', async ({ page }) => {
  await openShift(page);
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
  await page.mouse.click(200, 200);
  await expect(page.getByTestId('pause-overlay')).toBeHidden();
});

test('the way from profit to cash is complete, with a loan, a purchase and an investor in the same week', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 3); g.edit.atWeek(s, 6); s.business.cash = 30000; s.business.history = [3, 4, 5].map((week) => ({ week, sales: 9000, profit: 2000, cash: 9000, branches: 3, rating: 4, quality: 0.7 }))");
  await completeShift(page, 0.8);
  await page.getByTestId('close-report').click();
  for (const action of [{ type: 'office/takeLoan', amount: 5000 }, { type: 'office/sellShares' }, { type: 'office/buyCourse' }] as const) expect((await dispatch(page, action)).ok, action.type).toBe(true);
  await completeShift(page, 0.8);
  await page.getByTestId('report-details').click();
  const steps = await page.getByTestId('cash-steps').locator('[data-value]').evaluateAll((all) => all.map((x) => Number(x.getAttribute('data-value')))), end = steps.pop()!;
  expect(steps.reduce((s, v) => s + v, 0)).toBeCloseTo(end, 0);
  const r = (await state(page)).business.reports.at(-1)!;
  expect(r.cashSteps!.raised).toBeGreaterThan(5000);
  expect(Math.abs(r.cashSteps!.stock), 'only stock and bills are left to explain').toBeLessThan(-r.company.ingredients * 1.5 + 2000);
});

test('all struggling cafes get help with one button', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-99'); s.business.inbox = []");
  await page.getByTestId('tab-city').click();
  await page.getByTestId('next-problem').click();
  await page.getByTestId('help-all').click();
  await expect(page.getByTestId('help-all')).toHaveCount(0);
  expect((await state(page)).business.branches.filter((x) => x.helpedWeek === 60).length).toBeGreaterThan(5);
});

test('a saved game survives fast clicks on New game', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 9)');
  await page.goto('/');
  const at = await box(page, 'new-game');
  for (let i = 0; i < 4; i++) await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  if (await page.getByTestId('keep-game').isVisible()) await page.getByTestId('keep-game').click();
  await page.getByTestId('continue').click();
  await expect(page.locator('.o-top')).toContainText('9');
});

test('a piece bought by accident goes back for the full price', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  const before = (await state(page)).business;
  await openPanel(page, 'shop');
  await page.getByTestId('furniture-bonsai').click();
  await page.getByTestId('undo').click();
  const after = (await state(page)).business;
  expect(after.cash).toBe(before.cash);
  expect(after.layout.items).toHaveLength(before.layout.items.length);
});

test('Escape closes the details of the report before anything else', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3)');
  await completeShift(page, 0.8);
  await page.getByTestId('report-details').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.o-pnl')).toHaveCount(0);
  await expect(page.getByTestId('pause-overlay')).toBeHidden();
});

test('the first report starts from the cash the game began with', async ({ page }) => {
  await prepare(page, '');
  await page.getByTestId('step-buy').click();
  await completeShift(page, 0.8);
  const { cashSteps, cashShown } = (await state(page)).business.reports[0];
  expect(cashSteps).toMatchObject({ start: 17_000, end: cashShown!.after });
});

test('furniture can be upgraded twice, looks finer and sells for half of all that was paid', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 9000');
  await clickObject(page, 'furniture:f-1');
  const ambience = async () => Number(await page.evaluate(() => window.__game!.state().business.layout.items.find((i) => i.id === 'f-1')!.level ?? 1));
  for (const level of [2, 3]) {
    await page.getByTestId('furniture-upgrade').click();
    await expect.poll(ambience).toBe(level);
  }
  await expect(page.getByTestId('furniture-upgrade')).toBeDisabled();
  const paid = 9000 - (await state(page)).business.cash;
  expect(paid).toBe(720 + 1440);
  await page.getByTestId('decorate-sell').click();
  await page.getByTestId('decorate-sell').click();
  expect((await state(page)).business.cash).toBe(9000 - paid + (1200 + paid) / 2);
});

test('a district sign picks its next free plot', async ({ page }) => {
  await prepare(page, "s = g.fixture('empire-12'); s.business.inbox = []");
  await page.getByTestId('tab-city').click();
  await page.getByTestId('sign-2').click();
  await expect(page.getByTestId('site-2-2')).toHaveAttribute('aria-pressed', 'true');
});

test('hammering on the goal button buys one thing', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 3); s.business.cash = 30000');
  const at = await box(page, 'step-buy'), cash = (await state(page)).business.cash;
  for (let i = 0; i < 9; i++) { await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); await page.waitForTimeout(250); }
  expect(cash - (await state(page)).business.cash, 'one course').toBe(2100);
});

test('a normal stock budget covers a week with a crowd', async ({ page }) => {
  await prepare(page, `g.edit.atWeek(s, 3); s.business.cash = 30000; s.business.inbox = []; s.business.recipes = ['usucha', 'matcha-latte'];
    s.business.branches[0].stock['matcha-daily'][0].qty = 1300;
    s.business.events = [{ id: 'e-x', kind: 'street-festival', title: 'Festival', detail: '', startWeek: 3, endWeek: 3, branchId: null, district: null, demand: 1.5 }]`);
  await openShift(page);
  const { setup } = (await state(page)).shift!;
  expect(setup.stock['matcha-daily'], 'a tin for every guest who is coming').toBeGreaterThanOrEqual(setup.customerCount);
});

test('a sick day is announced and marked on the Team button', async ({ page }) => {
  await prepare(page, "g.edit.atWeek(s, 4); s.business.inbox = []; s.business.branches[0].staff.find((x) => x.role === 'floor').absent = true");
  const { name } = (await state(page)).business.branches[0].staff.find((x) => x.role === 'floor')!;
  await expect(page.locator('[data-testid="tab-staff"] .dot')).toBeVisible();
  await expect(page.locator('.o-toasts')).toContainText(`${name} is off sick`);
});

test('a new rule is confirmed by its name', async ({ page }) => {
  await prepare(page, 'g.edit.atWeek(s, 4); s.business.inbox = []');
  await openPanel(page, 'supply');
  await page.getByTestId('policy-stockLevel-deep').click();
  await expect(page.locator('.o-toasts')).toContainText('Stock level: Deep');
});

test('a move in the middle of the week waits until it closes, so every screen shows the same cafe', async ({ page }) => {
  await prepare(page, 'g.edit.growTo(s, 3); g.edit.atWeek(s, 9); s.business.inbox = []');
  await openShift(page);
  const send = async () => { await page.getByTestId('tab-city').click(); await page.getByTestId('site-1-1').click(); await page.getByTestId('visit-branch').click(); await page.getByTestId('visit-branch').click(); };
  await send();
  expect((await state(page)).business.homeBranchId, 'the barista finishes the week').toBe('b-1-0');
  await expect(page.getByTestId('barista-next')).toBeVisible();
  await expect(page.getByTestId('cafe-name')).toHaveText('TTDI 1');
  await page.getByTestId('site-1-0').click();
  await page.getByTestId('keep-barista').click();
  await page.getByTestId('site-1-1').click();
  await expect(page.getByTestId('barista-next')).toHaveCount(0);
  await page.getByTestId('visit-branch').click();
  await page.getByTestId('visit-branch').click();
  expect(await until(page, "s.phase === 'shift' && s.shift.status === 'done'", 400)).toBe(true);
  await page.getByTestId('close-panel').click();
  await page.getByTestId('see-report').click();
  await step(page, 0.1);
  expect((await state(page)).business.homeBranchId).toBe('b-1-1');
});

test('a district belongs to you with its tenth cafe, not before', async ({ page }) => {
  await prepare(page, "g.edit.growTo(s, 3); g.edit.atWeek(s, 9); s.business.inbox = []; s.business.cash = 90000");
  await page.getByTestId('tab-city').click();
  await page.getByTestId('sign-1').click();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByTestId('buy-site').click();
  await expect(page.locator('.o-toasts')).toContainText('5 of 10');
});
