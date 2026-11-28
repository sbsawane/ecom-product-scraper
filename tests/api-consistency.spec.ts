import { ApiSearchResponseSchema } from '../src/models/product';
import { expect, test } from '../src/fixtures';

/**
 * Cross-checks what the UI renders against the storefront's JSON API.
 * Catches rendering/formatting bugs that a pure UI or pure API test would miss.
 */
test.describe('UI ↔ API consistency', () => {
  test('API search response matches its contract', async ({ request }) => {
    const res = await request.get('/api/products', { params: { q: 'smartwatch', sort: 'rating' } });
    expect(res.ok()).toBe(true);
    const body = ApiSearchResponseSchema.parse(await res.json());
    expect(body.total).toBeGreaterThan(0);
    const ratings = body.items.map((i) => i.rating);
    expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
  });

  test('UI listing renders exactly what the API returns', { tag: '@smoke' }, async ({ request, searchPage }) => {
    const params = { q: 'smartphone', sort: 'price_desc' } as const;
    const api = ApiSearchResponseSchema.parse(await (await request.get('/api/products', { params })).json());

    await searchPage.open();
    await searchPage.search({ query: params.q, sort: params.sort });
    const ui = await searchPage.extractListings();

    expect(await searchPage.totalResults()).toBe(api.total);
    expect(ui.map((i) => i.id)).toEqual(api.items.map((i) => i.id));
    for (const [idx, item] of ui.entries()) {
      const source = api.items[idx]!;
      expect.soft(item.title, `title of ${item.id}`).toBe(source.title);
      expect.soft(item.price, `price of ${item.id}`).toBe(source.price);
      expect.soft(item.mrp, `mrp of ${item.id}`).toBe(source.mrp);
      expect.soft(item.inStock, `stock of ${item.id}`).toBe(source.inStock);
    }
  });

  test('API returns 404 for an unknown product', async ({ request }) => {
    const res = await request.get('/api/products/0000');
    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ error: 'Product not found' });
  });
});
