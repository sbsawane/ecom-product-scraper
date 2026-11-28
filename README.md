# E-commerce Product Scraper · Playwright + TypeScript + Docker

[![CI](https://github.com/<your-username>/ecom-product-scraper/actions/workflows/ci.yml/badge.svg)](https://github.com/<your-username>/ecom-product-scraper/actions/workflows/ci.yml)
![Playwright](https://img.shields.io/badge/Playwright-1.65-2EAD33?logo=playwright&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

UI automation framework that **searches an e-commerce storefront, walks the paginated results, opens every product page and extracts clean, validated product data** (price, MRP, discount, rating, stock, seller, highlights, specifications) to JSON and CSV. The same page objects also power a cross-browser **regression suite** that checks the storefront behaves correctly.

Everything runs in Docker and on every push through GitHub Actions, across Chromium, Firefox, WebKit and a mobile viewport.

---

## Highlights

| Area                  | What's in here                                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Framework design**  | Page Object Model, custom Playwright fixtures, typed models, no `waitForTimeout` sleeps anywhere                                                                                                        |
| **Data extraction**   | Paginated listing scrape + parallel detail-page enrichment (tab pool), JSON/CSV export, CLI                                                                                                             |
| **Data quality**      | Every record validated with **zod** schemas, so a markup change fails loudly instead of silently producing bad data                                                                                     |
| **Test coverage**     | Search relevance, empty state, sorting, filters, pagination integrity, discount maths, listing ↔ detail consistency, **UI ↔ API consistency**, API contract, 404s                                       |
| **Async UI handling** | Specs hydrate client-side; tests use network interception (`page.route`) to assert the loading state deterministically                                                                                  |
| **Containerisation**  | Separate images for the app under test and the test runner, Compose with health-checked `depends_on`, on-demand scraper service                                                                         |
| **CI/CD**             | Lint + typecheck gate → 4-way browser matrix in containers with GHA layer cache → HTML reports & traces as artifacts → report on GitHub Pages → images pushed to GHCR. Weekly scheduled run, Dependabot |

## Architecture

```mermaid
flowchart LR
  subgraph compose[Docker Compose network]
    store[(ShopLite mock store<br/>Express · HTML + JSON API)]
    tests[Playwright test runner<br/>mcr.microsoft.com/playwright]
    scraper[Scraper CLI<br/>profile: scrape]
  end
  tests -- BASE_URL=http://store:3000 --> store
  scraper --> store
  tests --> report[HTML report · traces · JSON]
  scraper --> data[output/*.json · *.csv]
  gha[GitHub Actions] -- build · run matrix --> compose
  gha --> pages[GitHub Pages report]
  gha --> ghcr[GHCR images]
```

```
src/
  pages/            SearchResultsPage, ProductDetailPage   (page objects)
  scraper/          ProductScraper                         (search → paginate → enrich)
  models/           zod schemas + inferred types
  utils/            price/rating parsers, JSON/CSV export
  fixtures.ts       injects page objects into tests
tests/              search, product-detail, api-consistency, scraper, unit/
scripts/scrape.ts   CLI entry point
mock-store/         ShopLite storefront (target app) + Dockerfile
docker/             test-runner Dockerfile
.github/workflows/  CI pipeline
```

## Why a mock storefront?

Live marketplaces such as Amazon and Flipkart block automated traffic from cloud IP ranges (CAPTCHAs, bot detection), and their terms of service don't allow scraping. A test suite pointed at them is flaky by design, so a CI badge would mean nothing.

So this repo ships **ShopLite**, a small Flipkart-style storefront (search, category filter, sorting, pagination, product pages with client-side hydration, and a JSON API) seeded with a deterministic 60-product catalogue. The framework only depends on the storefront's URL and selectors, so pointing it at another site means changing `BASE_URL` and the locators in the page objects.

## Quick start

**Prerequisites:** Node 20+ (local run) or Docker (container run).

```bash
npm ci
npx playwright install --with-deps

npm test                       # full matrix; Playwright starts the mock store for you
npm run test:chromium          # one browser
npx playwright test --grep @smoke
npm run report                 # open the HTML report
```

### In Docker (same as CI)

```bash
npm run test:docker            # builds both images, runs the suite, exits with the test result
docker compose run --rm tests --project=firefox --grep @smoke
LATENCY_MS=300 docker compose up --build --exit-code-from tests   # simulate a slow backend
```

### Scrape products

```bash
npm run store &                                     # start ShopLite on :3000
npm run scrape -- --query headphones --pages 2 --sort price_asc
npm run scrape -- --category laptops --no-details   # listing data only, much faster
npm run scrape -- --query phone --limit 5 --headed  # watch it run

# or fully containerised
docker compose run --rm scraper --query smartwatch --pages 2
```

Output lands in `output/` as `products-<query>-<timestamp>.json` and `.csv`:

```json
{
  "id": "1011",
  "title": "Nimbus Air7 Noise Cancelling Headphones",
  "price": 799,
  "mrp": 1099,
  "discountPercent": 27,
  "rating": 3.3,
  "ratingsCount": 39608,
  "inStock": true,
  "page": 1,
  "position": 1,
  "details": {
    "brand": "Nimbus",
    "seller": "GadgetGalaxy",
    "specs": { "Connectivity": "Bluetooth 5.0", "Battery Life": "21 hours", "...": "..." }
  }
}
```

| Flag             | Default                                | Meaning                                                         |
| ---------------- | -------------------------------------- | --------------------------------------------------------------- |
| `-q, --query`    | `""`                                   | Search text (empty = all products)                              |
| `-c, --category` | —                                      | `headphones`, `smartphones`, `laptops`, `smartwatches`, `shoes` |
| `-s, --sort`     | `relevance`                            | `price_asc`, `price_desc`, `rating`                             |
| `-p, --pages`    | `1`                                    | Max result pages to walk                                        |
| `-l, --limit`    | —                                      | Stop after N products                                           |
| `--no-details`   | off                                    | Skip product pages                                              |
| `--headed`       | off                                    | Show the browser                                                |
| `--channel`      | —                                      | Use an installed browser, e.g. `chrome`                         |
| `--base-url`     | `$BASE_URL` or `http://localhost:3000` | Storefront to scrape                                            |

## CI pipeline

1. **quality**: ESLint (incl. `eslint-plugin-playwright`), `tsc --noEmit`, unit tests
2. **e2e** (matrix: chromium · firefox · webkit · mobile-chrome): builds both images with Buildx + GitHub Actions cache, starts the store with `--wait` on its health check, runs the suite in the Playwright container, uploads the HTML report (and traces on failure)
3. **scrape**: runs the containerised scraper and uploads the dataset as an artifact
4. **publish-report** _(main only)_: deploys the Chromium report to GitHub Pages. To turn it on, go to Settings → Pages → Source: GitHub Actions, then add the repo variable `ENABLE_PAGES=true`
5. **push-images** _(main only)_: pushes `ecom-scraper-store` and `ecom-scraper-tests` to GHCR

## Tech stack

Playwright Test · TypeScript (strict) · zod · Express · Docker / Docker Compose · GitHub Actions · ESLint · Prettier · tsx

## License

MIT
