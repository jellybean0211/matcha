import { expect, open, openPanel, PANELS, prepare, state, test } from './helpers';

test.beforeEach(async ({ page }) => open(page));

test('every tool and drink is a picture with a name, and still sells', async ({ page }) => {
  await prepare(page, 's.business.cash = 50000');
  const shelves = { menu: ['usucha', 'matcha-latte', 'iced-matcha-latte', 'hojicha-latte', 'strawberry-matcha', 'kuro-latte'], shop: ['whisk', 'sieve', 'gooseneck', 'insulated', 'second-tray', 'terrace', 'neon', 'table-one', 'table-two', 'booth-four'] };
  for (const [tab, ids] of Object.entries(shelves)) for (const id of ids) {
    if (id === ids[0]) await page.getByTestId(`tab-${tab}`).click();
    const tile = page.getByTestId(`tile-${id}`);
    const [box, art] = [await tile.boundingBox(), await tile.locator('.o-art').boundingBox()];
    expect(art!.height / box!.height, `${id}: share of the tile that is art`).toBeGreaterThan(0.5);
    await expect(tile.locator('.o-art svg').first()).toBeVisible();
    expect((await tile.getAttribute('aria-label'))!.length, `${id}: spoken description`).toBeGreaterThan(10);
  }
  await page.getByTestId('buy-upgrade-whisk').click();
  await expect(page.getByTestId('buy-upgrade-whisk')).toHaveCount(0);
  await expect(page.getByTestId('tile-whisk')).toHaveAttribute('aria-label', /owned/i);
});

test('someone who wants a raise asks in person', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich')");
  const before = (await state(page)).business.branches[0].staff[0];
  const ask = page.getByTestId('inbox-item').first();
  await expect(ask.getByTestId('speaker').locator('svg')).toBeVisible();
  await expect(ask.getByTestId('speaker')).toContainText(before.name);
  await expect(ask.getByTestId('speaker').locator('svg')).toHaveAttribute('data-look', new RegExp(`^${before.look.skin}-${before.look.hair}`));
  await expect(ask.getByTestId('says')).toContainText('RM40');
  await ask.getByTestId('inbox-choice-agree').click();
  await expect.poll(async () => (await state(page)).business.branches[0].staff[0].wage).toBe(before.wage + 40);
});

test('every request has a face and a line, whatever it is about', async ({ page }) => {
  const kinds = ['late-shipment', 'bad-batch', 'fridge-failure', 'equipment-failure', 'no-show', 'raise-request', 'poaching', 'staff-conflict', 'star-employee', 'street-festival', 'office-opening', 'viral-review', 'food-critic', 'rival-opens', 'rival-price-cut', 'review-dispute'];
  for (const kind of kinds) {
    await prepare(page, `s = g.fixture('office-rich'); s.business.inbox = [{ ...s.business.inbox[0], kind: '${kind}' }]`);
    await expect(page.getByTestId('inbox-item')).toHaveAttribute('data-kind', kind);
    await expect(page.getByTestId('speaker').locator('svg')).toBeVisible();
    const line = await page.getByTestId('says').innerText();
    expect(line, kind).toMatch(/\w/);
    expect(line, kind).not.toMatch(/undefined|null|NaN|[{}]/);
  }
});

test('guests say their reviews', async ({ page }) => {
  await prepare(page, "s = g.fixture('office-rich')");
  await page.getByTestId('tab-reviews').click();
  for (const r of (await state(page)).business.reviews) {
    const card = page.getByTestId(`review-${r.id}`);
    await expect(card.getByTestId('speaker').locator('svg')).toBeVisible();
    await expect(card.getByTestId('says')).toHaveText(r.text);
  }
});

test('graphics lead on every tab and nothing spills sideways', async ({ page }) => {
  for (const fixture of ['office-rich', 'district-full']) {
    await prepare(page, `s = g.fixture('${fixture}')`);
    for (const tab of PANELS) {
      if (tab !== PANELS[0]) await page.getByTestId('close-panel').click();
      await openPanel(page, tab);
      const body = page.locator(`.o-body[data-key="${tab}"]`);
      await expect(body).toBeVisible();
      const seen = await body.evaluate((el) => {
        const area = (r: DOMRect) => r.width * r.height;
        let art = 0, text = 0;
        el.querySelectorAll('svg').forEach((s) => { art += area(s.getBoundingClientRect()); });
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
        while (walk.nextNode()) if (!walk.currentNode.parentElement!.closest('svg')) { range.selectNodeContents(walk.currentNode); for (const r of range.getClientRects()) text += area(r); }
        const spills = [...el.querySelectorAll<HTMLElement>('.o-tile, .o-ask, .o-says, .o-choice, .o-row-art')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.outerHTML.slice(0, 120));
        return { share: art / (art + text), words: text / (innerWidth * innerHeight), sideways: el.scrollWidth - el.clientWidth, spills };
      });
      // Colour swatches and banknotes are pictures too, but no svg.
      // On the map the city itself is the picture, so its signs may only cover a little of it.
      if (tab === 'city') expect.soft(seen.words, `${fixture} city: words on the map`).toBeLessThan(0.03);
      else if (tab !== 'look' && tab !== 'bank') expect.soft(seen.share, `${fixture} ${tab}: graphics share`).toBeGreaterThan(0.6);
      expect.soft(seen.sideways, `${fixture} ${tab}`).toBeLessThanOrEqual(0);
      expect.soft(seen.spills, `${fixture} ${tab}`).toEqual([]);
    }
  }
});
