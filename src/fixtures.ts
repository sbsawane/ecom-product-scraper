import { test as base } from '@playwright/test';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { ProductScraper } from './scraper/ProductScraper';

type Fixtures = {
  searchPage: SearchResultsPage;
  productPage: ProductDetailPage;
  scraper: ProductScraper;
};

/** Injects ready-made page objects into every test. */
export const test = base.extend<Fixtures>({
  searchPage: async ({ page }, use) => use(new SearchResultsPage(page)),
  productPage: async ({ page }, use) => use(new ProductDetailPage(page)),
  scraper: async ({ page, context }, use) => use(new ProductScraper(page, context)),
});

export { expect } from '@playwright/test';
