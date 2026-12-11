# NOKHBA SMART PRODUCT HUNTER

## Safe candidate intake

The hunter accepts candidate records supplied by an approved feed/export or trusted sourcing process. It does not connect to stores, scrape pages, fetch live prices, modify the live catalog, approve products, or publish listings.

### Validation and duplicate protection

- Validates supported direct product URLs for Amazon Egypt, Noon, and Jumia Egypt.
- Requires a positive EGP price with a timestamp no older than 24 hours.
- Records the exact evidence URL, evidence host, and price-check timestamp in the review report.
- Normalizes product URLs by removing common tracking parameters and fragments, then rejects every record sharing a duplicate store+URL or store+product-ID key in the same intake batch.
- A source URL being HTTPS is **not proof** that the source is authorized or authentic. Source authenticity remains explicitly unverified and must be checked by a human.

### Mandatory human review

Every structurally valid candidate is marked \`needs_human_review\`, never approved. Review must explicitly cover:

1. Product image accuracy and image-use rights.
2. Warranty terms and their source.
3. Returns policy and its source.
4. Source/feed authenticity and permission to use the evidence.

A quality score is only a triage aid; it is not proof of product quality, authenticity, availability, or legal rights.

### Run locally

\`\`\`sh
node scripts/smart-product-hunter.cjs
\`\`\`

Optional input path:

\`\`\`sh
node scripts/smart-product-hunter.cjs data/my-candidates.json
\`\`\`

Input is a JSON array. Each candidate uses \`id\`, \`name\`, \`store\`, \`url\`, \`image\`, \`price\`, \`currency\`, \`priceCheckedAt\`, \`source\`, \`seller\`, \`rating\`, \`reviewCount\`, \`inStock\`, \`warranty\`, and \`returns\`. Optional \`storeProductId\` strengthens duplicate detection.

Output: \`nokhba-hunter-review.json\`.

## Safety boundaries

- No store scraping or live price retrieval.
- No credentials, paid services, or new external integrations are required.
- No writes to \`products.js\` or \`products-multi.js\`.
- No automatic approval, catalog insertion, or publication.
- Production changes remain subject to separate review and approval.
