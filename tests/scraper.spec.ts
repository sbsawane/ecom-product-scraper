import { readFile } from 'node:fs/promises';
import { ProductRecordSchema } from '../src/models/product';
import { writeOutputs } from '../src/utils/export';
import { expect, test } from '../src/fixtures';

test.describe('End-to-end scraper', () => {
  test(
    'scrapes listings across pages and enriches them with detail data',
    { tag: '@smoke' },
    async ({ scraper }, testInfo) => {
      const records = await scraper.scrape({ query: '', maxPages: 2, limit: 15, concurrency: 3 });

      expect(records).toHaveLength(15);
      expect(new Set(records.map((r) => r.page))).toEqual(new Set([1, 2]));
      for (const record of records) {
        expect(() => ProductRecordSchema.parse(record)).not.toThrow();
        expect.soft(record.details?.title, `detail title for ${record.id}`).toBe(record.title);
        expect.soft(record.details?.price, `detail price for ${record.id}`).toBe(record.price);
      }

      // Save the scraped data as test artefacts so it shows up in the HTML report.
      const { jsonPath, csvPath } = await writeOutputs(records, testInfo.outputPath(), 'products');
      await testInfo.attach('products.json', { path: jsonPath, contentType: 'application/json' });
      await testInfo.attach('products.csv', { path: csvPath, contentType: 'text/csv' });

      const csv = await readFile(csvPath, 'utf8');
      expect(csv.trim().split('\n')).toHaveLength(records.length + 1);
    },
  );

  test('listing-only mode skips detail pages', async ({ scraper, context }) => {
    let opened = 0;
    context.on('page', () => opened++);

    const records = await scraper.scrape({ category: 'shoes', withDetails: false });

    expect(records).toHaveLength(12);
    expect(records.every((r) => r.details === undefined)).toBe(true);
    expect(opened).toBe(0);
  });
});
