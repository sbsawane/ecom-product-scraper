import { expect, type Locator, type Page } from '@playwright/test';
import type { ProductDetail } from '../models/product';
import { parseCount, parsePercent, parsePrice, parseRating } from '../utils/parse';

/** Page object for a single product detail page (PDP). */
export class ProductDetailPage {
  readonly root: Locator;
  readonly title: Locator;
  readonly brand: Locator;
  readonly price: Locator;
  readonly mrp: Locator;
  readonly discount: Locator;
  readonly rating: Locator;
  readonly ratingsCount: Locator;
  readonly availability: Locator;
  readonly seller: Locator;
  readonly highlights: Locator;
  readonly specsTable: Locator;
  readonly specRows: Locator;
  readonly breadcrumb: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('product-detail');
    this.title = page.getByTestId('pdp-title');
    this.brand = page.getByTestId('pdp-brand');
    this.price = page.getByTestId('pdp-price');
    this.mrp = page.getByTestId('pdp-mrp');
    this.discount = page.getByTestId('pdp-discount');
    this.rating = page.getByTestId('pdp-rating');
    this.ratingsCount = page.getByTestId('pdp-ratings-count');
    this.availability = page.getByTestId('pdp-availability');
    this.seller = page.getByTestId('pdp-seller');
    this.highlights = page.getByTestId('pdp-highlights').locator('li');
    this.specsTable = page.getByTestId('pdp-specs');
    this.specRows = page.getByTestId('spec-row');
    this.breadcrumb = page.getByTestId('breadcrumb');
  }

  async open(urlOrPath: string) {
    await this.page.goto(urlOrPath);
    await expect(this.root).toBeVisible();
  }

  /** Specs hydrate client-side after first paint; wait for them instead of sleeping. */
  async waitForSpecs() {
    await expect(this.specsTable).toHaveAttribute('aria-busy', 'false');
    await expect(this.specRows.first()).toBeVisible();
  }

  async extract(): Promise<ProductDetail> {
    await this.waitForSpecs();

    const specs: Record<string, string> = {};
    for (const row of await this.specRows.all()) {
      const key = (await row.locator('th').innerText()).trim();
      specs[key] = (await row.locator('td').innerText()).trim();
    }

    const [id, title, brand, price, mrp, discount, rating, ratingsCount, availability, seller, highlights, crumbs] =
      await Promise.all([
        this.root.getAttribute('data-product-id'),
        this.title.innerText(),
        this.brand.innerText(),
        this.price.innerText(),
        this.mrp.innerText(),
        this.discount.innerText(),
        this.rating.innerText(),
        this.ratingsCount.innerText(),
        this.availability.innerText(),
        this.seller.innerText(),
        this.highlights.allInnerTexts(),
        this.breadcrumb.locator('a').allInnerTexts(),
      ]);

    return {
      id: id ?? '',
      title: title.trim(),
      brand: brand.trim(),
      category: crumbs.at(-1)?.trim() ?? '',
      price: parsePrice(price),
      mrp: parsePrice(mrp),
      discountPercent: parsePercent(discount),
      rating: parseRating(rating),
      ratingsCount: parseCount(ratingsCount),
      inStock: /in stock/i.test(availability),
      seller: seller.trim(),
      highlights: highlights.map((h) => h.trim()),
      specs,
    };
  }
}
