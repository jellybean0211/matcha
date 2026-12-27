import { expect, open, state, test, until } from './helpers';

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
test('losing focus pauses the shift and resuming continues it', async ({ page }) => {
  await open(page, 'test&seed=1&speed=0&focus');
  await page.getByTestId('start-shift').click();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
  const { time } = (await state(page)).shift!;
  await until(page, 'false', 2);
  expect((await state(page)).shift!.time).toBe(time);
  await page.getByTestId('resume').click();
  await until(page, 'false', 2);
  expect((await state(page)).shift!.time).toBeCloseTo(time + 2, 1);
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
