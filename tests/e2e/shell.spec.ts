import { expect, open, prepare, state, test } from './helpers';

test('a normal start shows the title and a new game opens the office', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('start-shift')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('start-shift')).toBeVisible();
});
test('the game keeps running in a hidden tab, answers waiting requests itself and never pauses', async ({ page }) => {
  // A hidden tab gets no animation frames. Headless Chrome never hides a tab, so both are imitated.
  await page.addInitScript(() => {
    let hidden = false;
    const real = window.requestAnimationFrame.bind(window), waiting: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (f) => (hidden ? waiting.push(f) : real(f));
    Object.defineProperty(document, 'hidden', { get: () => hidden });
    (window as unknown as { hideTab(v: boolean): void }).hideTab = (v) => {
      hidden = v;
      document.dispatchEvent(new Event('visibilitychange'));
      if (v) window.dispatchEvent(new Event('blur')); else for (const f of waiting.splice(0)) real(f);
    };
  });
  const hide = (v: boolean) => page.evaluate((x) => (window as unknown as { hideTab(v: boolean): void }).hideTab(x), v);
  await open(page, 'test&seed=1&speed=40');
  await prepare(page, "s = g.fixture('office-rich'); s.auto = { left: 0.5, held: false }");
  const before = await state(page);
  expect(before.business.inbox.length).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  expect((await state(page)).phase, 'requests wait while the boss is looking').toBe('office');
  await hide(true);
  await expect.poll(async () => (await state(page)).business.week, { timeout: 25_000 }).toBe(before.business.week + 1);
  expect((await state(page)).clock.paused).toBe(false);
  const { tick } = (await state(page)).clock;
  await hide(false);
  await expect.poll(async () => (await state(page)).clock.tick).toBeGreaterThan(tick);
  await expect(page.getByTestId('pause-overlay')).toBeHidden();
});
test('blocked storage is reported and the game still runs', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  await open(page);
  await expect(page.getByTestId('storage-warning')).toBeVisible();
  await page.getByTestId('start-shift').click();
  expect((await state(page)).phase).toBe('shift');
});
test('missing WebGL shows a plain message', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/?test');
  await expect(page.getByTestId('webgl-message')).toBeVisible();
});
