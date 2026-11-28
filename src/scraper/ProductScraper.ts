import type { BrowserContext, Page } from '@playwright/test';
import { ProductRecordSchema, type ListingItem, type ProductRecord } from '../models/product';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { SearchResultsPage, type SearchParams } from '../pages/SearchResultsPage';

export interface ScrapeOptions extends SearchParams {
  /** Maximum number of result pages to walk (default 1). */
  maxPages?: number;
  /** Stop after this many products (default: no limit). */
  limit?: number;
  /** Visit each product page to collect brand, seller, highlights and specs (default true). */
  withDetails?: boolean;
  /** How many detail pages to open in parallel (default 4). */
  concurrency?: number;
}

/**
 * Orchestrates the page objects: search -> paginate -> extract cards -> enrich from PDPs.
 * Every record is validated with zod, so a markup change fails loudly instead of
 * silently producing bad data.
 */
export class ProductScraper {
  constructor(
    private readonly page: Page,
    private readonly context: BrowserContext = page.context(),
  ) {}

  async scrape(options: ScrapeOptions = {}): Promise<ProductRecord[]> {
    const { maxPages = 1, limit = Number.POSITIVE_INFINITY, withDetails = true, concurrency = 4 } = options;
    const results = new SearchResultsPage(this.page);
    await results.open();
    await results.search(options);

    const listings: ListingItem[] = [];
    for (let pageNo = 1; pageNo <= maxPages && listings.length < limit; pageNo++) {
      listings.push(...(await results.extractListings()));
      if (!(await results.hasNextPage())) break;
      if (pageNo < maxPages) await results.goToNextPage();
    }
    const selected = listings.slice(0, limit);

    const scrapedAt = new Date().toISOString();
    const details = withDetails ? await this.collectDetails(selected, concurrency) : new Map();

    return selected.map((item) => ProductRecordSchema.parse({ ...item, details: details.get(item.id), scrapedAt }));
  }

  /** Opens detail pages in a small pool of tabs to keep the run fast but polite. */
  private async collectDetails(items: ListingItem[], concurrency: number) {
    const details = new Map<string, Awaited<ReturnType<ProductDetailPage['extract']>>>();
    const queue = [...items];
    const worker = async () => {
      const tab = await this.context.newPage();
      try {
        const pdp = new ProductDetailPage(tab);
        for (let item = queue.shift(); item; item = queue.shift()) {
          await pdp.open(item.url);
          details.set(item.id, await pdp.extract());
        }
      } finally {
        await tab.close();
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
    return details;
  }
}
