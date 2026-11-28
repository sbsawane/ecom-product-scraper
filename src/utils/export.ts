import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ProductRecord } from '../models/product';

const CSV_COLUMNS = [
  'id',
  'title',
  'brand',
  'price',
  'mrp',
  'discountPercent',
  'rating',
  'ratingsCount',
  'inStock',
  'seller',
  'page',
  'position',
  'url',
  'scrapedAt',
] as const;

function csvCell(value: unknown): string {
  const s = value === undefined || value === null ? '' : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(records: ProductRecord[]): string {
  const rows = records.map((r) => {
    const flat: Record<(typeof CSV_COLUMNS)[number], unknown> = {
      ...r,
      brand: r.details?.brand,
      seller: r.details?.seller,
    };
    return CSV_COLUMNS.map((c) => csvCell(flat[c])).join(',');
  });
  return [CSV_COLUMNS.join(','), ...rows].join('\n') + '\n';
}

/** Writes `<name>.json` and `<name>.csv` into `dir` and returns their paths. */
export async function writeOutputs(records: ProductRecord[], dir: string, name: string) {
  await mkdir(dir, { recursive: true });
  const jsonPath = join(dir, `${name}.json`);
  const csvPath = join(dir, `${name}.csv`);
  await writeFile(jsonPath, JSON.stringify(records, null, 2) + '\n', 'utf8');
  await writeFile(csvPath, toCsv(records), 'utf8');
  return { jsonPath, csvPath };
}
