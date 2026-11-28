import { expect, test } from '@playwright/test';
import { toCsv } from '../../src/utils/export';
import { expectedDiscount, parseCount, parsePercent, parsePrice, parseRating } from '../../src/utils/parse';

test.describe('parse helpers', () => {
  test('parsePrice handles INR, USD and decimals', () => {
    expect(parsePrice('₹1,23,999')).toBe(123999);
    expect(parsePrice('Rs. 1,999.00')).toBe(1999);
    expect(parsePrice('$49.99')).toBe(50);
    expect(() => parsePrice('')).toThrow();
    expect(() => parsePrice('N/A')).toThrow();
  });

  test('parseCount, parsePercent and parseRating extract numbers', () => {
    expect(parseCount('(12,345)')).toBe(12345);
    expect(parseCount('1,245 ratings')).toBe(1245);
    expect(parseCount(null)).toBe(0);
    expect(parsePercent('33% off')).toBe(33);
    expect(parsePercent('no discount')).toBe(0);
    expect(parseRating('4.3 ★')).toBe(4.3);
  });

  test('expectedDiscount rounds like the storefront', () => {
    expect(expectedDiscount(799, 1099)).toBe(27);
    expect(expectedDiscount(1000, 1000)).toBe(0);
    expect(expectedDiscount(1200, 1000)).toBe(0);
  });

  test('toCsv escapes commas and quotes', () => {
    const csv = toCsv([
      {
        id: '1',
        title: 'Phone, "Pro" edition',
        url: 'http://x/product/1',
        price: 10,
        mrp: 20,
        discountPercent: 50,
        rating: 4,
        ratingsCount: 1,
        inStock: true,
        position: 1,
        page: 1,
        scrapedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
    expect(csv.split('\n')[1]).toContain('"Phone, ""Pro"" edition"');
  });
});
