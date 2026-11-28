import { expect, type Locator, type Page } from '@playwright/test';
import type { ListingItem } from '../models/product';
import { parseCount, parsePercent, parsePrice, parseRating } from '../utils/parse';

export type SortOption = 'relevance' | 'price_asc' | 'price_desc' | 'rating';

export interface SearchParams {
  query?: string;
  category?: string;
  sort?: SortOption;
}

/** Page object for the search / product listing page. */
export class SearchResultsPage {
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly categoryFilter: Locator;
  readonly sortSelect: Locator;
  readonly summary: Locator;
  readonly cards: Locator;
  readonly nextPage: Locator;
  readonly prevPage: Locator;
  readonly pageIndicator: Locator;

  constructor(private readonly page: Page) {
    this.searchInput = page.getByTestId('search-input');
    this.searchButton = page.getByTestId('search-button');
    this.categoryFilter = page.getByTestId('category-filter');
    this.sortSelect = page.getByTestId('sort-select');
    this.summary = page.getByTestId('results-summary');
    this.cards = page.getByTestId('product-card');
    this.nextPage = page.getByTestId('next-page');
    this.prevPage = page.getByTestId('prev-page');
    this.pageIndicator = page.getByTestId('page-indicator');
  }

  async open() {
    await this.page.goto('/search');
    await expect(this.summary).toBeVisible();
  }

  /** Drives the UI the way a user would: type, submit, then apply filters. */
  async search({ query, category, sort }: SearchParams) {
    if (query !== undefined) {
      await this.searchInput.fill(query);
      await Promise.all([
        this.page.waitForURL((url) => url.searchParams.get('q') === query),
        this.searchButton.click(),
      ]);
    }
    if (category) await this.applySelect(this.categoryFilter, 'category', category);
    if (sort && sort !== 'relevance') await this.applySelect(this.sortSelect, 'sort', sort);
    await expect(this.summary).toBeVisible();
  }

  private async applySelect(select: Locator, param: string, value: string) {
    // The filter form auto-submits on change, which triggers a navigation.
    await Promise.all([
      this.page.waitForURL((url) => url.searchParams.get(param) === value),
      select.selectOption(value),
    ]);
  }

  async totalResults(): Promise<number> {
    const text = (await this.summary.textContent()) ?? '';
    const match = text.match(/of (\d+) results/);
    return match?.[1] ? Number.parseInt(match[1], 10) : 0;
  }

  async currentPageNumber(): Promise<{ current: number; total: number }> {
    const text = (await this.pageIndicator.textContent()) ?? '';
    const [, current = '1', total = '1'] = text.match(/Page (\d+) of (\d+)/) ?? [];
    return { current: Number(current), total: Number(total) };
  }

  async hasNextPage(): Promise<boolean> {
    return (await this.nextPage.count()) > 0;
  }

  async goToNextPage() {
    const { current } = await this.currentPageNumber();
    await this.nextPage.click();
    await expect(this.pageIndicator).toContainText(`Page ${current + 1} of`);
  }

  /** Extracts every product card on the current page into typed listing items. */
  async extractListings(): Promise<ListingItem[]> {
    const { current } = await this.currentPageNumber();
    const origin = new URL(this.page.url()).origin;
    const count = await this.cards.count();
    const items: ListingItem[] = [];

    for (let i = 0; i < count; i++) {
      const card = this.cards.nth(i);
      const titleLink = card.getByTestId('product-title');
      const [id, title, href, price, mrp, discount, rating, ratingsCount, oos] = await Promise.all([
        card.getAttribute('data-product-id'),
        titleLink.innerText(),
        titleLink.getAttribute('href'),
        card.getByTestId('product-price').innerText(),
        card.getByTestId('product-mrp').innerText(),
        card.getByTestId('product-discount').innerText(),
        card.getByTestId('product-rating').innerText(),
        card.getByTestId('product-ratings-count').innerText(),
        card.getByTestId('out-of-stock').count(),
      ]);
      items.push({
        id: id ?? '',
        title: title.trim(),
        url: new URL(href ?? '', origin).toString(),
        price: parsePrice(price),
        mrp: parsePrice(mrp),
        discountPercent: parsePercent(discount),
        rating: parseRating(rating),
        ratingsCount: parseCount(ratingsCount),
        inStock: oos === 0,
        position: i + 1,
        page: current,
      });
    }
    return items;
  }
}
