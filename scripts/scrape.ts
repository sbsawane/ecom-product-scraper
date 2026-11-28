/**
 * CLI: scrape products into JSON + CSV.
 *
 *   npm run scrape -- --query "headphones" --pages 2 --sort price_asc
 *   npm run scrape -- --category laptops --no-details --headed
 *   npm run scrape -- --query phone --channel chrome     (use installed Google Chrome)
 *   BASE_URL=http://store:3000 npm run scrape -- --query watch   (inside Docker)
 */
import { chromium } from '@playwright/test';
import { parseArgs } from 'node:util';
import { ProductScraper } from '../src/scraper/ProductScraper';
import type { SortOption } from '../src/pages/SearchResultsPage';
import { writeOutputs } from '../src/utils/export';

const { values } = parseArgs({
  options: {
    query: { type: 'string', short: 'q', default: '' },
    category: { type: 'string', short: 'c' },
    sort: { type: 'string', short: 's', default: 'relevance' },
    pages: { type: 'string', short: 'p', default: '1' },
    limit: { type: 'string', short: 'l' },
    'no-details': { type: 'boolean', default: false },
    headed: { type: 'boolean', default: false },
    // e.g. --channel chrome to use an installed Google Chrome instead of Playwright's bundled Chromium
    channel: { type: 'string', default: process.env.PW_CHANNEL },
    out: { type: 'string', short: 'o', default: 'output' },
    'base-url': { type: 'string', default: process.env.BASE_URL ?? 'http://localhost:3000' },
  },
});

const sorts: SortOption[] = ['relevance', 'price_asc', 'price_desc', 'rating'];
if (!sorts.includes(values.sort as SortOption)) {
  console.error(`--sort must be one of: ${sorts.join(', ')}`);
  process.exit(2);
}

const browser = await chromium.launch({ headless: !values.headed, channel: values.channel });
try {
  const context = await browser.newContext({ baseURL: values['base-url'] });
  const page = await context.newPage();
  const started = Date.now();

  const records = await new ProductScraper(page, context).scrape({
    query: values.query,
    category: values.category,
    sort: values.sort as SortOption,
    maxPages: Number(values.pages),
    limit: values.limit ? Number(values.limit) : undefined,
    withDetails: !values['no-details'],
  });

  const slug = (values.query || values.category || 'all').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const name = `products-${slug}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
  const { jsonPath, csvPath } = await writeOutputs(records, values.out, name);

  console.table(
    records.slice(0, 10).map((r) => ({ id: r.id, title: r.title.slice(0, 40), price: r.price, rating: r.rating })),
  );
  console.log(`\nScraped ${records.length} products in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`JSON: ${jsonPath}\nCSV:  ${csvPath}`);
} finally {
  await browser.close();
}
