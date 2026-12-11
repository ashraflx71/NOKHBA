"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const sourceScript = path.resolve(__dirname, "smart-product-hunter.cjs");

function runHunter(candidates) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "nokhba-hunter-"));
  try {
    fs.mkdirSync(path.join(root, "scripts"));
    fs.copyFileSync(sourceScript, path.join(root, "scripts", "smart-product-hunter.cjs"));
    fs.mkdirSync(path.join(root, "data"));
    fs.writeFileSync(path.join(root, "data", "candidates.json"), JSON.stringify(candidates));
    const result = spawnSync(process.execPath, [
      path.join(root, "scripts", "smart-product-hunter.cjs"),
      "data/candidates.json"
    ], { encoding: "utf8" });
    const reportPath = path.join(root, "nokhba-hunter-review.json");
    const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, "utf8")) : null;
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, report };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function validCandidate(overrides = {}) {
  return {
    id: "sample-product-001",
    name: "منتج تجريبي للاختبار",
    store: "noon",
    url: "https://www.noon.com/egypt-en/sample-product/p/",
    image: "https://cdn.example.com/sample-product.jpg",
    price: 1250,
    currency: "EGP",
    priceCheckedAt: new Date().toISOString(),
    source: "https://partner.example.com/feed/item-001",
    seller: "Official Store",
    rating: 4.5,
    reviewCount: 120,
    inStock: true,
    warranty: "ضمان سنة",
    returns: "إرجاع خلال 14 يومًا",
    ...overrides
  };
}

test("valid candidate enters mandatory human review, never approval or publication", () => {
  const result = runHunter([validCandidate()]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.summary.readyForHumanReview, 1);
  assert.equal(result.report.results[0].decision, "needs_human_review");
  assert.equal(result.report.results[0].mandatoryHumanReview.required, true);
  assert.equal(result.report.results[0].mandatoryHumanReview.imageRightsAndAccuracy, "pending");
  assert.equal(result.report.results[0].mandatoryHumanReview.warrantyTerms, "pending");
  assert.equal(result.report.results[0].mandatoryHumanReview.returnsPolicy, "pending");
  assert.equal(result.report.results[0].mandatoryHumanReview.sourceAuthenticity, "pending");
  assert.equal(result.report.results[0].priceEvidence.sourceHost, "partner.example.com");
  assert.equal(result.report.automaticPublishing, false);
  assert.equal(result.report.productsDatabaseChanged, false);
});

test("stale price is rejected", () => {
  const old = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const result = runHunter([validCandidate({ priceCheckedAt: old })]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.results[0].decision, "rejected");
  assert.ok(result.report.results[0].reasons.includes("price_not_verified_within_24h"));
});

test("unsupported store URL is rejected", () => {
  const result = runHunter([validCandidate({ url: "https://example.org/fake-product" })]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.results[0].decision, "rejected");
  assert.ok(result.report.results[0].reasons.includes("invalid_direct_product_url"));
});

test("Amazon short links are rejected because they are not direct product URLs", () => {
  for (const url of ["https://amzn.to/example", "https://amzn.eu/example"]) {
    const result = runHunter([validCandidate({ store: "amazon", url })]);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.report.results[0].reasons.includes("invalid_direct_product_url"));
  }
});

test("missing seller, warranty, stock, and review evidence are rejected", () => {
  const result = runHunter([validCandidate({
    seller: "",
    warranty: "",
    inStock: false,
    rating: null,
    reviewCount: null
  })]);
  assert.equal(result.status, 0, result.stderr);
  const reasons = result.report.results[0].reasons;
  assert.ok(reasons.includes("missing_seller"));
  assert.ok(reasons.includes("warranty_not_recorded"));
  assert.ok(reasons.includes("availability_not_confirmed"));
  assert.ok(reasons.includes("missing_or_invalid_rating"));
  assert.ok(reasons.includes("missing_or_invalid_review_count"));
});

test("duplicate products by normalized store URL are rejected in both records", () => {
  const first = validCandidate();
  const second = validCandidate({
    id: "sample-product-002",
    url: "https://www.noon.com/egypt-en/sample-product/p/?utm_source=feed#details"
  });
  const result = runHunter([first, second]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.summary.rejected, 2);
  for (const item of result.report.results) {
    assert.equal(item.decision, "rejected");
    assert.ok(item.reasons.includes("duplicate_product_in_batch"));
  }
});

test("source evidence provenance records URL, host, and exact check time", () => {
  const candidate = validCandidate();
  const result = runHunter([candidate]);
  const evidence = result.report.results[0].priceEvidence;
  assert.equal(evidence.sourceUrl, candidate.source);
  assert.equal(evidence.sourceHost, "partner.example.com");
  assert.equal(evidence.checkedAt, candidate.priceCheckedAt);
  assert.equal(evidence.sourceAuthenticity, "not_independently_verified");
});

test("invalid non-HTTPS source evidence is rejected", () => {
  const result = runHunter([validCandidate({ source: "http://partner.example.com/item" })]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.report.results[0].reasons.includes("missing_source_evidence"));
});


test("duplicate store product IDs are rejected even when URLs differ", () => {
  const first = validCandidate({ storeProductId: "NOON-123" });
  const second = validCandidate({
    id: "sample-product-002",
    storeProductId: " noon-123 ",
    url: "https://www.noon.com/egypt-en/another-product/p/"
  });
  const result = runHunter([first, second]);
  assert.equal(result.status, 0, result.stderr);
  for (const item of result.report.results) {
    assert.equal(item.decision, "rejected");
    assert.ok(item.reasons.includes("duplicate_product_in_batch"));
  }
});

test("same URL on different stores is not treated as a cross-store duplicate", () => {
  const first = validCandidate();
  const second = validCandidate({
    id: "sample-product-002",
    store: "amazon",
    url: "https://www.amazon.eg/dp/B0EXAMPLE01"
  });
  const result = runHunter([first, second]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.summary.readyForHumanReview, 2);
  assert.equal(result.report.summary.rejected, 0);
});

test("malformed JSON input fails closed", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "nokhba-hunter-invalid-"));
  try {
    fs.mkdirSync(path.join(root, "scripts"));
    fs.copyFileSync(sourceScript, path.join(root, "scripts", "smart-product-hunter.cjs"));
    fs.writeFileSync(path.join(root, "broken.json"), "{not-json");
    const result = spawnSync(process.execPath, [
      path.join(root, "scripts", "smart-product-hunter.cjs"),
      "broken.json"
    ], { encoding: "utf8" });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /valid JSON/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test("prototype store names are rejected without aborting the batch", () => {
  const result = runHunter([
    validCandidate({ store: "constructor" }),
    validCandidate({ id: "sample-product-002" })
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.summary.received, 2);
  assert.ok(result.report.results[0].reasons.includes("unsupported_store"));
  assert.equal(result.report.results[1].decision, "needs_human_review");
});

test("store homepages and category pages are not accepted as product URLs", () => {
  const cases = [
    { store: "amazon", url: "https://www.amazon.eg/" },
    { store: "noon", url: "https://www.noon.com/egypt-en/electronics/" },
    { store: "jumia", url: "https://www.jumia.com.eg/" }
  ];
  for (const candidate of cases) {
    const result = runHunter([validCandidate(candidate)]);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.report.results[0].reasons.includes("invalid_direct_product_url"));
  }
});

test("numeric evidence rejects booleans, arrays, and objects without aborting batch processing", () => {
  const malformed = [
    validCandidate({ price: true }),
    validCandidate({ id: "sample-product-002", rating: [4.5] }),
    validCandidate({ id: "sample-product-003", reviewCount: true })
  ];
  const result = runHunter(malformed);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.summary.received, 3);
  assert.equal(result.report.summary.readyForHumanReview, 0);
  assert.ok(result.report.results[0].reasons.includes("missing_or_invalid_price"));
  assert.ok(result.report.results[1].reasons.includes("missing_or_invalid_rating"));
  assert.ok(result.report.results[2].reasons.includes("missing_or_invalid_review_count"));
});

test("strict numeric strings remain supported for price, rating, and review count", () => {
  const result = runHunter([validCandidate({ price: "1250.50", rating: "4.5", reviewCount: "120" })]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.results[0].decision, "needs_human_review");
  assert.equal(result.report.results[0].price, 1250.5);
  assert.equal(result.report.results[0].rating, 4.5);
  assert.equal(result.report.results[0].reviewCount, 120);
});
