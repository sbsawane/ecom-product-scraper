/** Helpers that turn storefront display strings into typed values. */

/** "₹1,23,999" | "Rs. 1,999.00" | "$49.99" -> 123999 | 1999 | 50 (rounded to whole units) */
export function parsePrice(text: string | null | undefined): number {
  if (!text) throw new Error('parsePrice: empty input');
  const cleaned = text.replace(/[^\d.]/g, '').replace(/^\./, '');
  const value = Number.parseFloat(cleaned);
  if (Number.isNaN(value)) throw new Error(`parsePrice: cannot parse "${text}"`);
  return Math.round(value);
}

/** "(12,345)" | "1,245 ratings" -> 12345 | 1245 */
export function parseCount(text: string | null | undefined): number {
  if (!text) return 0;
  const digits = text.replace(/[^\d]/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}

/** "33% off" -> 33 */
export function parsePercent(text: string | null | undefined): number {
  const match = text?.match(/(\d+(?:\.\d+)?)\s*%/);
  return match?.[1] ? Math.round(Number.parseFloat(match[1])) : 0;
}

/** "4.3" | "4.3 ★" -> 4.3 */
export function parseRating(text: string | null | undefined): number {
  const match = text?.match(/\d+(?:\.\d+)?/);
  return match ? Number.parseFloat(match[0]) : 0;
}

/** Discount as a storefront would display it. */
export function expectedDiscount(price: number, mrp: number): number {
  if (mrp <= 0 || price > mrp) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}
