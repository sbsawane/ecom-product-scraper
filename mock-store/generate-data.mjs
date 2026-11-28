// Generates a deterministic product catalogue for the mock storefront.
// Run with: node mock-store/generate-data.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Small seeded PRNG (mulberry32) so the catalogue is identical on every run.
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261128);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => Math.floor(rand() * (max - min + 1)) + min;

const brands = ['Sonora', 'Voltix', 'Nimbus', 'Aurex', 'Kestrel', 'Trailo', 'Zenvo', 'Lumora'];
const sellers = ['RetailHub', 'GadgetGalaxy', 'PrimeTraders', 'UrbanCart', 'TechNest'];

const categories = {
  headphones: {
    label: 'Headphones',
    models: [
      'Wireless Over-Ear Headphones',
      'True Wireless Earbuds',
      'Noise Cancelling Headphones',
      'Neckband Earphones',
    ],
    price: [799, 14999],
    specs: () => ({
      Connectivity: pick(['Bluetooth 5.3', 'Bluetooth 5.4', 'Bluetooth 5.0']),
      'Battery Life': `${between(20, 60)} hours`,
      'Noise Cancellation': pick(['Active (ANC)', 'Passive', 'Hybrid ANC']),
      Weight: `${between(40, 280)} g`,
    }),
  },
  smartphones: {
    label: 'Smartphones',
    models: ['5G Smartphone', 'Pro Max 5G', 'Lite 4G Smartphone', 'Ultra 5G'],
    price: [8999, 89999],
    specs: () => ({
      Display: `${pick(['6.5', '6.67', '6.78', '6.1'])} inch AMOLED`,
      RAM: `${pick([4, 6, 8, 12])} GB`,
      Storage: `${pick([64, 128, 256, 512])} GB`,
      Battery: `${between(4000, 6000)} mAh`,
    }),
  },
  laptops: {
    label: 'Laptops',
    models: ['Thin & Light Laptop', 'Gaming Laptop', 'Business Ultrabook', '2-in-1 Convertible'],
    price: [32999, 159999],
    specs: () => ({
      Processor: pick(['Octa-core 3.2 GHz', 'Hexa-core 2.8 GHz', '12-core 4.1 GHz']),
      RAM: `${pick([8, 16, 32])} GB`,
      SSD: `${pick([256, 512, 1024])} GB`,
      'Screen Size': `${pick(['14', '15.6', '16'])} inch`,
    }),
  },
  smartwatches: {
    label: 'Smartwatches',
    models: ['Fitness Smartwatch', 'AMOLED Smartwatch', 'Rugged Outdoor Watch', 'Calling Smartwatch'],
    price: [1499, 29999],
    specs: () => ({
      Display: `${pick(['1.43', '1.85', '1.96'])} inch`,
      'Battery Life': `${between(5, 14)} days`,
      'Water Resistance': pick(['IP67', 'IP68', '5 ATM']),
      GPS: pick(['Built-in', 'Connected', 'No']),
    }),
  },
  shoes: {
    label: 'Shoes',
    models: ['Running Shoes', 'Casual Sneakers', 'Trail Running Shoes', 'Walking Shoes'],
    price: [999, 9999],
    specs: () => ({
      'Upper Material': pick(['Mesh', 'Knit', 'Synthetic Leather']),
      Sole: pick(['EVA', 'Rubber', 'Phylon']),
      Closure: pick(['Lace-up', 'Slip-on']),
      Weight: `${between(220, 380)} g`,
    }),
  },
};

const roundPrice = (n) => Math.round(n / 100) * 100 - 1;

const products = [];
let id = 1001;
for (const [slug, cat] of Object.entries(categories)) {
  for (let i = 0; i < 12; i++) {
    const brand = pick(brands);
    const model = pick(cat.models);
    const series = `${pick(['X', 'Air', 'Neo', 'Pro', 'Max', 'One'])}${between(1, 9)}`;
    const price = roundPrice(between(cat.price[0], cat.price[1]));
    const discountPct = between(5, 60);
    const mrp = roundPrice(price / (1 - discountPct / 100));
    products.push({
      id: String(id++),
      title: `${brand} ${series} ${model}`,
      brand,
      category: slug,
      categoryLabel: cat.label,
      price,
      mrp,
      rating: Math.round((3 + rand() * 2) * 10) / 10,
      ratingsCount: between(12, 48000),
      inStock: rand() > 0.12,
      seller: pick(sellers),
      highlights: [
        `${cat.label.replace(/s$/, '')} by ${brand}`,
        `${between(6, 24)} months warranty`,
        pick(['Free delivery', 'Cash on delivery available', '7-day replacement']),
      ],
      specs: cat.specs(),
    });
  }
}

const out = join(dirname(fileURLToPath(import.meta.url)), 'data', 'products.json');
writeFileSync(out, JSON.stringify(products, null, 2) + '\n');
console.log(`Wrote ${products.length} products to ${out}`);
