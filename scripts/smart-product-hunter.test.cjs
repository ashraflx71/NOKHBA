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

test("eligible candidate enters human review only, never publication", () => {
  const result = runHunter([validCandidate()]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.report.summary.eligibleForHumanReview, 1);
  assert.equal(result.report.results[0].decision, "eligible_for_human_review");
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
