import { type Page, test as base, expect } from '@playwright/test';
import type { GameHook } from '../../src/testHook';
import type { Action, GameState, PickId, TestOverrides } from '../../src/contract';

declare global { interface Window { __game?: GameHook } }

/** Every test fails on any console error or uncaught exception. */
export const test = base.extend<{ consoleGuard: void; softwareGl: void }>({
  /** Without a GPU each frame takes seconds and clicks time out. No test reads pixels, so only the draw calls are skipped. */
  softwareGl: [async ({ page }, use) => {
    if (process.platform !== 'darwin') {
      await page.addInitScript(() => {
        const gl = WebGL2RenderingContext.prototype;
        gl.drawArrays = gl.drawElements = gl.drawArraysInstanced = gl.drawElementsInstanced = gl.drawRangeElements = () => {};
      });
    }
    await use();
  }, { auto: true }],
  consoleGuard: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
    await use();
    expect(errors, 'console errors').toEqual([]);
  }, { auto: true }],
});
export { expect };

/** speed=0 stops the clock, so only `step` moves game time and real input stays exact. */
export async function open(page: Page, query = 'test&seed=1&speed=0'): Promise<void> {
  await page.goto(`/?${query}`);
  await page.waitForSelector('html[data-ready]');
}
export const state = (page: Page): Promise<GameState> => page.evaluate(() => window.__game!.state());
export const dispatch = (page: Page, action: Action) => page.evaluate((a) => window.__game!.dispatch(a), action);
export const step = (page: Page, seconds: number) => page.evaluate((s) => window.__game!.step(s), seconds);
/** `test` is an expression over the state `s`. */
export const until = (page: Page, test: string, max = 120): Promise<boolean> =>
  page.evaluate(({ test, max }) => window.__game!.stepUntil(new Function('s', `return Boolean(${test})`) as (s: GameState) => boolean, max), { test, max });
/** Runs `setup` in the page on a fresh state, then loads it. Random events are off unless a test turns them on. */
export async function prepare(page: Page, setup: string, overrides: TestOverrides = {}): Promise<void> {
  await page.evaluate(({ setup, overrides }) => {
    const g = window.__game!;
    const made = new Function('g', `let s = g.newState(1); ${setup}; return s;`)(g) as GameState;
    made.business.overrides = { eventChance: 0, ...overrides };
    g.load(made);
  }, { setup, overrides });
}
export const completeShift = (page: Page, quality: number, serveRate = 1) => page.evaluate((p) => window.__game!.completeShift(p), { quality, serveRate });
export const finishShift = async (page: Page) => expect(await until(page, "s.phase !== 'shift'", 400), 'the shift ends').toBe(true);
export const waitForTicket = async (page: Page, customer = 0, max = 90) =>
  expect(await until(page, `s.shift.customers[${customer}]?.stage === 'waiting'`, max), 'a customer is waiting with a ticket').toBe(true);

export async function clickObject(page: Page, id: PickId): Promise<void> {
  const p = await page.evaluate((i) => window.__game!.clickPoint(i), id);
  expect(p, `${id} can be clicked in the 3D view`).not.toBeNull();
  await page.mouse.click(p!.x, p!.y);
}
export interface Faults { vessel?: boolean; fill?: boolean; whisk?: boolean }
/** Makes a whole drink through actions. `faults` spoils those steps. The finished drink serves itself. */
export async function makeDrink(page: Page, customerId: number, faults: Faults = {}): Promise<void> {
  await page.evaluate(({ customerId, faults }) => {
    const g = window.__game!;
    const act = (a: Action) => { const r = g.dispatch(a); if (!r.ok) throw new Error(`${a.type}: ${r.reason}`); };
    const drinkOf = (s: Readonly<GameState>) => s.shift?.trays.map((t) => t.drink).find((d) => d?.customerId === customerId);
    act({ type: 'shift/startTicket', customerId });
    for (let guard = 0; guard < 12; guard++) {
      const drink = drinkOf(g.state());
      if (!drink && guard > 0) return;
      if (!drink) throw new Error('the drink is on no tray');
      const next = drink.steps[drink.stepIndex];
      if (!next) return;
      const index = drink.stepIndex;
      if (next.kind === 'vessel') act({ type: 'shift/selectItem', item: faults.vessel ? (next.item === 'bowl' ? 'cup' : 'bowl') : next.item });
      else if (next.kind === 'finish') act({ type: 'shift/selectItem', item: next.item });
      else {
        const goal = (m: { bandLow: number; bandHigh: number }) => ((next.kind === 'whisk' ? faults.whisk : faults.fill) ? 0.08 : (m.bandLow + m.bandHigh) / 2);
        const full = (s: Readonly<GameState>) => { const m = drinkOf(s)?.meter; return !m || m.value >= goal(m); };
        if (next.kind === 'whisk') {
          for (let i = 0; i < 100 && !full(g.state()); i++) { act({ type: 'shift/whisk', dir: i % 2 ? 1 : -1, amount: 1 }); g.step(0.12); }
        } else {
          act({ type: 'shift/hold', down: true });
          g.stepUntil(full, 10);
          act({ type: 'shift/hold', down: false });
        }
      }
      if (!g.stepUntil((s) => (drinkOf(s)?.stepIndex ?? 99) > index, 3)) throw new Error(`the ${next.kind} step did not finish`);
    }
    throw new Error('too many steps');
  }, { customerId, faults });
}
export async function openShift(page: Page): Promise<void> {
  await page.getByTestId('start-shift').click();
  expect((await state(page)).phase).toBe('shift');
}
export async function answer(page: Page, optionId: string): Promise<void> {
  const { dialogue } = (await state(page)).shift!;
  expect(dialogue!.options.map((o) => o.id)).toContain(optionId);
  expect((await dispatch(page, { type: 'shift/reply', dialogueId: dialogue!.id, optionId })).ok).toBe(true);
}
/** `staff` and `look` hang on the head barista, `bank` on the cash. */
export async function openPanel(page: Page, panel: string): Promise<void> {
  if (panel === 'staff' || panel === 'look') {
    await clickObject(page, 'player');
    await page.getByTestId(`dock-${panel}`).click();
  } else await page.getByTestId(panel === 'bank' ? 'open-bank' : `tab-${panel}`).click();
}
export const PANELS = ['shop', 'menu', 'supply', 'staff', 'look', 'reviews', 'books', 'bank', 'city'];
