import { expect, test } from '../src/fixtures';

test.describe('Search results page', () => {
  test.beforeEach(async ({ searchPage }) => {
    await searchPage.open();
  });

  test('search returns only relevant products', { tag: '@smoke' }, async ({ searchPage }) => {
    await searchPage.search({ query: 'headphones' });

    await expect(searchPage.summary).toContainText('results for "headphones"');
    const items = await searchPage.extractListings();
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect
        .soft(item.title.toLowerCase(), `"${item.title}" should match the query`)
        .toMatch(/headphone|earbud|earphone/);
    }
  });

  test('unknown query shows an empty state', async ({ searchPage }) => {
    await searchPage.search({ query: 'zzz-no-such-product' });

    await expect(searchPage.summary).toHaveText(/No results found/);
    await expect(searchPage.cards).toHaveCount(0);
  });

  test('sorting by price low-to-high orders cards ascending', async ({ searchPage }) => {
    await searchPage.search({ query: 'smartphone', sort: 'price_asc' });

    const prices = (await searchPage.extractListings()).map((i) => i.price);
    expect(prices.length).toBeGreaterThan(1);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('sorting by price high-to-low orders cards descending', async ({ searchPage }) => {
    await searchPage.search({ category: 'laptops', sort: 'price_desc' });

    const prices = (await searchPage.extractListings()).map((i) => i.price);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('category filter keeps the filter selected and narrows results', async ({ searchPage, page }) => {
    await searchPage.search({ category: 'smartwatches' });

    await expect(searchPage.categoryFilter).toHaveValue('smartwatches');
    expect(new URL(page.url()).searchParams.get('category')).toBe('smartwatches');
    expect(await searchPage.totalResults()).toBe(12);
  });

  test('pagination walks through every result exactly once', async ({ searchPage }) => {
    await searchPage.search({ query: '' });
    const total = await searchPage.totalResults();

    const seen = new Set<string>();
    for (;;) {
      for (const item of await searchPage.extractListings()) {
        expect(seen.has(item.id), `product ${item.id} appeared on two pages`).toBe(false);
        seen.add(item.id);
      }
      if (!(await searchPage.hasNextPage())) break;
      await searchPage.goToNextPage();
    }
    expect(seen.size).toBe(total);
    await expect(searchPage.prevPage).toBeVisible();
  });

  test('every card shows a discount consistent with its price and MRP', async ({ searchPage }) => {
    await searchPage.search({ query: 'shoes' });

    for (const item of await searchPage.extractListings()) {
      const expected = Math.round(((item.mrp - item.price) / item.mrp) * 100);
      expect.soft(item.discountPercent, `discount for ${item.id}`).toBe(expected);
      expect.soft(item.price, `price <= MRP for ${item.id}`).toBeLessThanOrEqual(item.mrp);
    }
  });
});
