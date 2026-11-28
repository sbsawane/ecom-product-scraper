import { z } from 'zod';

/** A product as it appears on a search results card. */
export const ListingItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  url: z.url(),
  price: z.number().int().positive(),
  mrp: z.number().int().positive(),
  discountPercent: z.number().int().min(0).max(100),
  rating: z.number().min(0).max(5),
  ratingsCount: z.number().int().nonnegative(),
  inStock: z.boolean(),
  position: z.number().int().positive(),
  page: z.number().int().positive(),
});
export type ListingItem = z.infer<typeof ListingItemSchema>;

/** Extra fields only available on the product detail page. */
export const ProductDetailSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  brand: z.string().min(1),
  category: z.string().min(1),
  price: z.number().int().positive(),
  mrp: z.number().int().positive(),
  discountPercent: z.number().int().min(0).max(100),
  rating: z.number().min(0).max(5),
  ratingsCount: z.number().int().nonnegative(),
  inStock: z.boolean(),
  seller: z.string().min(1),
  highlights: z.array(z.string()).min(1),
  specs: z.record(z.string(), z.string()),
});
export type ProductDetail = z.infer<typeof ProductDetailSchema>;

/** Final scraped record: listing data merged with detail-page data. */
export const ProductRecordSchema = ListingItemSchema.extend({
  details: ProductDetailSchema.optional(),
  scrapedAt: z.iso.datetime(),
});
export type ProductRecord = z.infer<typeof ProductRecordSchema>;

/** Shape returned by the storefront's JSON API (used for UI-vs-API consistency checks). */
export const ApiProductSchema = z.object({
  id: z.string(),
  title: z.string(),
  brand: z.string(),
  category: z.string(),
  categoryLabel: z.string(),
  price: z.number(),
  mrp: z.number(),
  rating: z.number(),
  ratingsCount: z.number(),
  inStock: z.boolean(),
  seller: z.string(),
  highlights: z.array(z.string()),
  specs: z.record(z.string(), z.string()),
});
export const ApiSearchResponseSchema = z.object({
  items: z.array(ApiProductSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().positive(),
});
export type ApiSearchResponse = z.infer<typeof ApiSearchResponseSchema>;
