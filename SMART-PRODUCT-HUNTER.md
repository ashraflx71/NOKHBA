# NOKHBA SMART PRODUCT HUNTER

## Current implementation: safe candidate intake

The hunter accepts candidate records exported by an approved store feed or entered by a trusted sourcing process. It validates direct product URLs, HTTPS images, EGP price freshness (maximum 24 hours), seller, rating, review count, stock, warranty, returns policy, and a minimum quality score.

### Run locally

```sh
node scripts/smart-product-hunter.cjs
```

An optional input path can be supplied:

```sh
node scripts/smart-product-hunter.cjs data/my-candidates.json
```

Input must be a JSON array. Each candidate uses these fields:

- `id`, `name`, `store` (`amazon`, `noon`, or `jumia`)
- `url` (direct product page), `image` (HTTPS image URL)
- `price` (positive number), `currency` (`EGP`), `priceCheckedAt` (ISO timestamp)
- `source` (HTTPS evidence/source URL), `seller`, `rating` (0–5), `reviewCount`
- `inStock` (must be true), `warranty`, `returns`

Output: `nokhba-hunter-review.json`. A passing candidate is only marked `eligible_for_human_review`; it is **not** automatically approved, inserted into the product database, or published.

## Important boundaries

- This script does not scrape Amazon, Noon, or Jumia and does not fetch live prices.
- Connect only official/authorized affiliate APIs, feeds, or partner exports after credentials and terms are verified.
- If price evidence is absent or older than 24 hours, the candidate is rejected.
- The existing product database and production branch are not modified by this intake tool.
- Do not enable automatic publication until source authenticity, image rights, price freshness, duplicate detection, and rollback have independent tests.
