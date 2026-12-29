import { answer, dispatch, expect, finishShift, makeDrink, open, openShift, prepare, state, step, test, until, waitForTicket } from './helpers';

// These check the rules of the bar one step at a time, so the barista stands still (`manualBar`).
test.beforeEach(async ({ page }) => open(page));

test('1. a perfect usucha is paid with a tip', async ({ page }) => {
  await prepare(page, '', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }] });
  await openShift(page);
  await waitForTicket(page);
  const id = (await state(page)).shift!.customers[0].id;
  await makeDrink(page, id);
  const { shift } = await state(page);
  expect(shift!.totals.served).toBe(1);
  expect(shift!.drinks[0].quality).toBeGreaterThan(0.97);
  expect(shift!.totals.sales).toBeCloseTo(10, 2);
  const visit = shift!.experiences.find((e) => e.customerId === id)!;
  expect(shift!.totals.tips).toBeCloseTo(10 * 0.2 * visit.quality! * visit.patienceLeft, 1);
  expect(shift!.totals.tips).toBeGreaterThan(0);
});

test('2. a bad drink is sent back and only costs rating when it is not put right', async ({ page }) => {
  const play = async (reply: 'argue' | 'remake') => {
    await prepare(page, '', { manualBar: true, reviewChance: 1, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }] });
    const before = (await state(page)).business.rating;
    await openShift(page);
    await waitForTicket(page);
    const id = (await state(page)).shift!.customers[0].id;
    await makeDrink(page, id, { vessel: true, fill: true, whisk: true });
    const sent = (await state(page)).shift!;
    expect(sent.totals.sentBack).toBe(1);
    expect(sent.dialogue?.situation).toBe('sent-back');
    await answer(page, reply);
    if (reply === 'remake') {
      await step(page, 0.1);
      await makeDrink(page, id);
      expect((await state(page)).shift!.totals.served).toBe(1);
    }
    await finishShift(page);
    return { before, after: (await state(page)).business.rating };
  };
  const argued = await play('argue');
  expect(argued.after).toBeLessThan(argued.before);
  const remade = await play('remake');
  expect(remade.after).toBeGreaterThan(argued.after);
});

test('3. a customer leaves when patience runs out', async ({ page }) => {
  await prepare(page, '', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }] });
  await openShift(page);
  await waitForTicket(page);
  const waiting = (await state(page)).shift!;
  // 45 seconds, plus 15% at full ambience. The starting room has a little.
  expect(waiting.setup.ambience).toBeGreaterThan(0);
  expect(waiting.customers[0].patienceMax).toBeCloseTo(45 * (1 + (0.15 * waiting.setup.ambience) / 100), 2);
  await step(page, 40);
  expect((await state(page)).shift!.totals.walkedOut).toBe(0);
  await step(page, 10);
  const after = await state(page);
  expect(after.shift!.totals.walkedOut).toBe(1);
  expect(after.shift!.totals.sales).toBe(0);
  const events = await page.evaluate(() => window.__game!.events());
  expect(events).toContainEqual({ type: 'customerLeft', customerId: waiting.customers[0].id, reason: 'impatient' });
});

test('3b. a half-made drink whose guest left never blocks the next guest', async ({ page }) => {
  await prepare(page, '', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }, { type: 'regular', drink: 'usucha', situation: null, at: 50 }] });
  await openShift(page);
  await waitForTicket(page);
  const [first] = (await state(page)).shift!.customers;
  await dispatch(page, { type: 'shift/startTicket', customerId: first.id });
  expect(await until(page, 's.shift.totals.walkedOut === 1', 60)).toBe(true);
  expect(await until(page, "s.shift.customers.some((c) => c.stage === 'waiting')", 60)).toBe(true);
  const second = (await state(page)).shift!.customers.find((c) => c.stage === 'waiting')!;
  await page.evaluate(() => { const g = window.__game!, s = g.state(); s.shift!.setup.overrides.manualBar = false; g.load(s); });
  expect(await until(page, `s.shift.trays[0].drink?.customerId === ${second.id}`, 5), 'the old drink is binned and the new one starts').toBe(true);
  const after = (await state(page)).shift!;
  expect(after.totals.binned).toBe(1);
  expect(after.customers.find((c) => c.id === second.id)!.patience).toBeGreaterThan(second.patience - 6);
});

test('12. a lukewarm drink gets a review that names the temperature and the rating falls', async ({ page }) => {
  // The kettle cools 0.5°C a second, so a guest at 55 s finds it below 60°C.
  await prepare(page, 's.business.rating = s.business.branches[0].rating = 4.4', { manualBar: true, reviewChance: 1, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 55 }] });
  const before = (await state(page)).business.rating;
  await openShift(page);
  await waitForTicket(page);
  const { shift } = await state(page);
  expect(shift!.kettle.temp).toBeLessThan(62);
  const id = shift!.customers[0].id;
  await makeDrink(page, id);
  expect((await state(page)).shift!.drinks[0].flaws).toContain('lukewarm');
  await finishShift(page);
  const { business } = await state(page);
  const review = business.reviews.find((r) => r.cause === 'lukewarm');
  expect(review).toBeTruthy();
  expect(review!.text).toMatch(/lukewarm|cold|tepid|cool|temperature|warm/i);
  expect(business.rating).toBeLessThan(before);
});

test.describe('14. the choice made with a difficult customer has consequences', () => {
  test('letting someone cut the queue costs the others patience', async ({ page }) => {
    const play = async (reply: 'allow' | 'send-back') => {
      await prepare(page, 'g.edit.atWeek(s, 2)', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }, { type: 'regular', drink: 'usucha', situation: 'cuts-queue', at: 4 }] });
      await openShift(page);
      expect(await until(page, "s.shift.dialogue?.situation === 'cuts-queue'", 60)).toBe(true);
      const first = (await state(page)).shift!.customers[0].id;
      await answer(page, reply);
      await step(page, 0.5);
      return (await state(page)).shift!.customers.find((c) => c.id === first)!.patience;
    };
    expect(await play('allow')).toBeLessThan((await play('send-back')) - 1);
  });

  test('a refund costs money, a refusal costs rating', async ({ page }) => {
    const play = async (reply: 'refund' | 'refuse') => {
      await prepare(page, 'g.edit.atWeek(s, 2)', { manualBar: true, reviewChance: 1, customers: [{ type: 'regular', drink: 'usucha', situation: 'demands-refund', at: 0 }] });
      await openShift(page);
      await waitForTicket(page);
      const id = (await state(page)).shift!.customers[0].id;
      await makeDrink(page, id);
      expect(await until(page, "s.shift.dialogue?.situation === 'demands-refund'", 60)).toBe(true);
      expect((await state(page)).shift!.dialogue!.facts.length).toBeGreaterThan(0);
      await answer(page, reply);
      const { refunds } = (await state(page)).shift!.totals;
      await finishShift(page);
      return { refunds, rating: (await state(page)).business.rating };
    };
    const refunded = await play('refund'), refused = await play('refuse');
    expect(refunded.refunds).toBeGreaterThan(0);
    expect(refused.refunds).toBe(0);
    expect(refused.rating).toBeLessThanOrEqual(refunded.rating);
  });

  test('a refund after a failed remake gives back all the money, once', async ({ page }) => {
    await prepare(page, 'g.edit.atWeek(s, 2)', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: 'not-my-order', at: 0 }] });
    await openShift(page);
    await waitForTicket(page);
    const id = (await state(page)).shift!.customers[0].id;
    await makeDrink(page, id);
    expect(await until(page, "s.shift.dialogue?.situation === 'not-my-order'", 60)).toBe(true);
    const paid = (await state(page)).shift!.totals;
    expect(paid.sales).toBeGreaterThan(0);
    await answer(page, 'remake');
    await step(page, 0.1);
    await makeDrink(page, id, { vessel: true, fill: true, whisk: true });
    expect((await state(page)).shift!.dialogue?.situation).toBe('sent-back');
    await answer(page, 'refund');
    const after = (await state(page)).shift!.totals;
    expect(after.sales).toBeCloseTo(paid.sales, 5);
    expect(after.refunds).toBeCloseTo(after.sales + after.tips, 5);
  });

  test('backing your staff loses the sale and lifts morale', async ({ page }) => {
    await prepare(page, 'g.edit.atWeek(s, 2)', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: 'shouts-at-staff', at: 0 }] });
    await openShift(page);
    expect(await until(page, "s.shift.dialogue?.situation === 'shouts-at-staff'", 60)).toBe(true);
    await answer(page, 'back-staff');
    await finishShift(page);
    const report = (await state(page)).business.reports.at(-1)!;
    expect(report.shift.moraleDelta).toBeGreaterThan(0);
    expect(report.shift.totals.sales).toBe(0);
  });
});

test('15. the dry season raises the share of iced orders', async ({ page }) => {
  const share = (week: number) => page.evaluate((w) => {
    const g = window.__game!;
    let iced = 0, total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = g.newState(seed);
      g.edit.atWeek(s, w);
      s.business.overrides = { eventChance: 0 };
      g.load(s);
      g.dispatch({ type: 'office/startShift' });
      for (const { customer } of g.state().shift!.arrivals) { total++; if (customer.order.startsWith('iced') || customer.order.startsWith('strawberry')) iced++; }
    }
    return total ? iced / total : 0;
  }, week);
  const bloom = await share(6), dry = await share(18);
  expect(bloom).toBeGreaterThan(0);
  expect(dry).toBeGreaterThan(bloom * 1.4);
});

test('17. a finished drink serves itself, pays at once and frees the bar for the next guest', async ({ page }) => {
  await prepare(page, '', { manualBar: true, customers: [{ type: 'regular', drink: 'usucha', situation: null, at: 0 }, { type: 'regular', drink: 'usucha', situation: null, at: 1 }] });
  await openShift(page);
  await waitForTicket(page, 1);
  const [first, second] = (await state(page)).shift!.customers;
  await makeDrink(page, first.id);
  const after = (await state(page)).shift!;
  expect(after.totals.served).toBe(1);
  expect(after.totals.sales).toBeCloseTo(10, 2);
  expect(after.customers.find((c) => c.id === first.id)!.stage).toBe('seated');
  expect(after.trays[0].drink).toBeNull();
  expect(after.player.station, 'the player stays at the bar').toBe('whisk');
  await dispatch(page, { type: 'shift/startTicket', customerId: second.id });
  expect((await state(page)).shift!.trays[0].drink?.customerId).toBe(second.id);
});

test('18. with every seat taken the next guest waits outside until one is free', async ({ page }) => {
  await prepare(page, "s.business.layout.items = [{ id: 'f-1', kind: 'table-one', col: 2, row: 5, rot: 0 }]",
    { manualBar: true, customers: [{ type: 'commuter', drink: 'usucha', situation: null, at: 0 }, { type: 'regular', drink: 'usucha', situation: null, at: 1 }] });
  await openShift(page);
  await waitForTicket(page);
  const [first, second] = (await state(page)).shift!.customers;
  expect(first.tableId).toBe(0);
  expect(second).toMatchObject({ stage: 'queueing', slot: 0, tableId: null });
  await step(page, 4);
  const later = (await state(page)).shift!.customers;
  expect(first.patience - later[0].patience).toBeCloseTo(4, 1);
  expect(second.patience - later[1].patience, 'half patience loss outside').toBeCloseTo(2, 1);
  await makeDrink(page, first.id);
  expect((await state(page)).shift!.customers.find((c) => c.id === second.id)!.stage).toBe('queueing');
  expect(await until(page, `s.shift.customers.find((c) => c.id === ${second.id}).stage === 'waiting'`, 60), 'the guest from outside sits down and orders').toBe(true);
  const seated = (await state(page)).shift!.customers.find((c) => c.id === second.id)!;
  expect(seated).toMatchObject({ slot: null, tableId: 0 });
});
