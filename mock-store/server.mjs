// ShopLite – a small Flipkart-style storefront used as a deterministic
// target for the UI automation suite. Server-rendered HTML + a JSON API.
import express from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const products = JSON.parse(readFileSync(join(here, 'data', 'products.json'), 'utf8'));
const PORT = Number(process.env.PORT ?? 3000);
// Optional artificial latency to exercise Playwright's auto-waiting.
const LATENCY_MS = Number(process.env.LATENCY_MS ?? 0);
const PAGE_SIZE = 12;

const inr = (n) => '₹' + n.toLocaleString('en-IN');
const discountPct = (p) => Math.round(((p.mrp - p.price) / p.mrp) * 100);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const categories = [...new Map(products.map((p) => [p.category, p.categoryLabel])).entries()];

function query({ q = '', category = '', sort = 'relevance', page = '1' }) {
  const terms = String(q).toLowerCase().split(/\s+/).filter(Boolean);
  let items = products.filter((p) => {
    if (category && p.category !== category) return false;
    const hay = `${p.title} ${p.brand} ${p.categoryLabel}`.toLowerCase();
    return terms.every((t) => hay.includes(t.replace(/s$/, '')));
  });
  const sorters = {
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating || b.ratingsCount - a.ratingsCount,
    relevance: () => 0,
  };
  items = [...items].sort(sorters[sort] ?? sorters.relevance);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, Number.parseInt(page, 10) || 1), totalPages);
  const start = (current - 1) * PAGE_SIZE;
  return { items: items.slice(start, start + PAGE_SIZE), total, page: current, pageSize: PAGE_SIZE, totalPages };
}

const layout = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | ShopLite</title><link rel="stylesheet" href="/static/style.css"></head>
<body><header class="topbar"><a class="logo" href="/">ShopLite</a>
<form class="search" action="/search" method="get" role="search">
<input type="search" name="q" placeholder="Search for products, brands and more" aria-label="Search products" data-testid="search-input">
<button type="submit" data-testid="search-button">Search</button></form></header>
<main>${body}</main></body></html>`;

const app = express();
app.disable('x-powered-by');
app.use('/static', express.static(join(here, 'public')));
app.use((_req, _res, next) => (LATENCY_MS ? setTimeout(next, LATENCY_MS) : next()));

app.get('/health', (_req, res) => res.json({ status: 'ok', products: products.length }));
app.get('/', (_req, res) => res.redirect('/search'));

app.get('/api/products', (req, res) => res.json(query(req.query)));
app.get('/api/products/:id', (req, res) => {
  const p = products.find((x) => x.id === req.params.id);
  return p ? res.json(p) : res.status(404).json({ error: 'Product not found' });
});

app.get('/search', (req, res) => {
  const { q = '', category = '', sort = 'relevance' } = req.query;
  const r = query(req.query);
  const from = r.total ? (r.page - 1) * r.pageSize + 1 : 0;
  const to = (r.page - 1) * r.pageSize + r.items.length;
  const link = (page) => '/search?' + new URLSearchParams({ q, category, sort, page: String(page) });

  const cards = r.items
    .map(
      (p) => `<li class="card" data-testid="product-card" data-product-id="${p.id}">
  <a class="card-title" data-testid="product-title" href="/product/${p.id}">${esc(p.title)}</a>
  <div class="rating"><span data-testid="product-rating">${p.rating.toFixed(1)}</span> ★
    <span class="muted" data-testid="product-ratings-count">(${p.ratingsCount.toLocaleString('en-IN')})</span></div>
  <div class="prices"><span class="price" data-testid="product-price">${inr(p.price)}</span>
    <s class="muted" data-testid="product-mrp">${inr(p.mrp)}</s>
    <span class="off" data-testid="product-discount">${discountPct(p)}% off</span></div>
  ${p.inStock ? '' : '<div class="oos" data-testid="out-of-stock">Out of stock</div>'}
</li>`,
    )
    .join('\n');

  const sortOptions = [
    ['relevance', 'Relevance'],
    ['price_asc', 'Price — Low to High'],
    ['price_desc', 'Price — High to Low'],
    ['rating', 'Customer Rating'],
  ]
    .map(([v, l]) => `<option value="${v}"${v === sort ? ' selected' : ''}>${l}</option>`)
    .join('');
  const catOptions = [['', 'All categories'], ...categories]
    .map(([v, l]) => `<option value="${v}"${v === category ? ' selected' : ''}>${esc(l)}</option>`)
    .join('');

  const body = `<form class="filters" action="/search" method="get" data-testid="filters">
  <input type="hidden" name="q" value="${esc(q)}">
  <label>Category <select name="category" data-testid="category-filter" onchange="this.form.submit()">${catOptions}</select></label>
  <label>Sort by <select name="sort" data-testid="sort-select" onchange="this.form.submit()">${sortOptions}</select></label>
</form>
<p class="summary" data-testid="results-summary">${
    r.total
      ? `Showing ${from}–${to} of ${r.total} results${q ? ` for "${esc(q)}"` : ''}`
      : `No results found${q ? ` for "${esc(q)}"` : ''}`
  }</p>
<ul class="grid" data-testid="product-grid">${cards}</ul>
<nav class="pager" aria-label="Pagination" data-testid="pagination">
  ${r.page > 1 ? `<a href="${link(r.page - 1)}" data-testid="prev-page">Previous</a>` : ''}
  <span data-testid="page-indicator">Page ${r.page} of ${r.totalPages}</span>
  ${r.page < r.totalPages ? `<a href="${link(r.page + 1)}" data-testid="next-page">Next</a>` : ''}
</nav>`;
  res.send(layout(q ? `Search: ${q}` : 'All products', body));
});

app.get('/product/:id', (req, res) => {
  const p = products.find((x) => x.id === req.params.id);
  if (!p) return res.status(404).send(layout('Not found', '<h1 data-testid="not-found">Product not found</h1>'));
  const body = `<article class="pdp" data-testid="product-detail" data-product-id="${p.id}">
  <nav class="crumbs muted" data-testid="breadcrumb"><a href="/search">Home</a> › <a href="/search?category=${p.category}">${esc(p.categoryLabel)}</a></nav>
  <h1 data-testid="pdp-title">${esc(p.title)}</h1>
  <div class="muted">Brand: <span data-testid="pdp-brand">${esc(p.brand)}</span></div>
  <div class="rating"><span data-testid="pdp-rating">${p.rating.toFixed(1)}</span> ★
    <span class="muted"><span data-testid="pdp-ratings-count">${p.ratingsCount.toLocaleString('en-IN')}</span> ratings</span></div>
  <div class="prices"><span class="price big" data-testid="pdp-price">${inr(p.price)}</span>
    <s class="muted" data-testid="pdp-mrp">${inr(p.mrp)}</s>
    <span class="off" data-testid="pdp-discount">${discountPct(p)}% off</span></div>
  <div data-testid="pdp-availability" class="${p.inStock ? 'instock' : 'oos'}">${p.inStock ? 'In stock' : 'Out of stock'}</div>
  <div class="muted">Sold by <span data-testid="pdp-seller">${esc(p.seller)}</span></div>
  <h2>Highlights</h2>
  <ul data-testid="pdp-highlights">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
  <h2>Specifications</h2>
  <!-- Specs are loaded client-side to mimic real storefronts that hydrate content after first paint. -->
  <table class="specs" data-testid="pdp-specs" aria-busy="true"><tbody><tr><td class="muted">Loading…</td></tr></tbody></table>
</article>
<script>
  setTimeout(async () => {
    const res = await fetch('/api/products/${p.id}');
    const data = await res.json();
    const table = document.querySelector('[data-testid="pdp-specs"]');
    table.querySelector('tbody').innerHTML = Object.entries(data.specs)
      .map(([k, v]) => '<tr data-testid="spec-row"><th>' + k + '</th><td>' + v + '</td></tr>').join('');
    table.setAttribute('aria-busy', 'false');
  }, 300);
</script>`;
  res.send(layout(p.title, body));
});

app.listen(PORT, () => console.log(`ShopLite listening on http://localhost:${PORT} (${products.length} products)`));
