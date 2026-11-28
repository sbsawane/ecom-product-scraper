import { ProductDetailSchema } from '../src/models/product';
import { expect, test } from '../src/fixtures';

test.describe('Product detail page', () => {
  test(
    'listing card and detail page agree on price, rating and title',
    { tag: '@smoke' },
    async ({ searchPage, productPage, page }) => {
      await searchPage.open();
      await searchPage.search({ query: 'laptop' });
      const [first] = await searchPage.extractListings();
      expect(first, 'expected at least one laptop').toBeDefined();

      await searchPage.cards.first().getByTestId('product-title').click();
      await expect(page).toHaveURL(new RegExp(`/product/${first!.id}$`));

      const detail = await productPage.extract();
      expect(detail.title).toBe(first!.title);
      expect(detail.price).toBe(first!.price);
      expect(detail.mrp).toBe(first!.mrp);
      expect(detail.rating).toBe(first!.rating);
      expect(detail.ratingsCount).toBe(first!.ratingsCount);
    },
  );

  test('shows a loading state until specs hydrate, then data passes schema', async ({ productPage, page }) => {
    // Hold the specs API call so the loading state is observable deterministically.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/products/1001', async (route) => {
      await held;
      await route.continue();
    });

    await productPage.open('/product/1001');
    await expect(productPage.specsTable).toHaveAttribute('aria-busy', 'true');
    await expect(productPage.specsTable).toContainText('Loading');

    release();
    const detail = await productPage.extract();
    expect(() => ProductDetailSchema.parse(detail)).not.toThrow();
    expect(Object.keys(detail.specs).length).toBeGreaterThanOrEqual(4);
  });

  test('breadcrumb links back to the product category', async ({ productPage, page }) => {
    await productPage.open('/product/1030');
    const category = productPage.breadcrumb.locator('a').last();
    const label = (await category.innerText()).trim();

    await category.click();
    await expect(page.getByTestId('category-filter')).toHaveValue(/.+/);
    await expect(page.getByTestId('category-filter').locator('option:checked')).toHaveText(label);
  });

  test('unknown product shows a not-found page', async ({ page }) => {
    const response = await page.goto('/product/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByTestId('not-found')).toBeVisible();
  });
});
