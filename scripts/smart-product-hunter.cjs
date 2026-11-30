#!/usr/bin/env node
"use strict";

/*
 * NOKHBA SMART PRODUCT HUNTER — safe intake stage.
 * Reads candidate records supplied by an approved feed/export.
 * It does NOT scrape stores, invent prices, edit products.js, or publish products.
 * Only fresh, complete candidates are placed in the human-review queue.
 */

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const inputPath = path.resolve(root, process.argv[2] || "data/product-candidates.json");
const outputPath = path.join(root, "nokhba-hunter-review.json");
const MAX_PRICE_AGE_MS = 24 * 60 * 60 * 1000;
const ALLOWED_HOSTS = {
  amazon: ["amazon.eg", "amzn.to", "amzn.eu"],
  noon: ["noon.com"],
  jumia: ["jumia.com.eg"]
};

function fail(message) {
  console.error("Hunter error:", message);
  process.exit(1);
}

function validStoreUrl(value, store) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password) return false;
    const host = u.hostname.toLowerCase();
    return (ALLOWED_HOSTS[store] || []).some(
      allowed => host === allowed || host.endsWith("." + allowed)
    );
  } catch {
    return false;
  }
}

function evaluate(candidate, now) {
  const reasons = [];
  const store = String(candidate.store || "").toLowerCase();
  const price = Number(candidate.price);
  const checkedAt = Date.parse(candidate.priceCheckedAt || "");
  const hasRating = candidate.rating !== null && candidate.rating !== undefined && candidate.rating !== "";
  const hasReviewCount = candidate.reviewCount !== null && candidate.reviewCount !== undefined && candidate.reviewCount !== "";
  const rating = hasRating ? Number(candidate.rating) : Number.NaN;
  const reviewCount = hasReviewCount ? Number(candidate.reviewCount) : Number.NaN;

  if (!candidate.id || !/^[a-z0-9][a-z0-9-]{2,79}$/i.test(candidate.id)) reasons.push("invalid_id");
  if (typeof candidate.name !== "string" || candidate.name.trim().length < 4) reasons.push("missing_name");
  if (!ALLOWED_HOSTS[store]) reasons.push("unsupported_store");
  if (!validStoreUrl(candidate.url, store)) reasons.push("invalid_direct_product_url");
  if (!validStoreUrl(candidate.image, store) && !(typeof candidate.image === "string" && /^https:\/\//i.test(candidate.image))) reasons.push("invalid_image_url");
  if (!Number.isFinite(price) || price <= 0) reasons.push("missing_or_invalid_price");
  if (candidate.currency !== "EGP") reasons.push("currency_must_be_EGP");
  if (!Number.isFinite(checkedAt) || checkedAt > now || now - checkedAt > MAX_PRICE_AGE_MS) reasons.push("price_not_verified_within_24h");
  if (typeof candidate.source !== "string" || !/^https:\/\//i.test(candidate.source)) reasons.push("missing_source_evidence");
  if (typeof candidate.seller !== "string" || !candidate.seller.trim()) reasons.push("missing_seller");
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) reasons.push("missing_or_invalid_rating");
  if (!Number.isInteger(reviewCount) || reviewCount < 0) reasons.push("missing_or_invalid_review_count");
  if (candidate.inStock !== true) reasons.push("availability_not_confirmed");
  if (typeof candidate.returns !== "string" || !candidate.returns.trim()) reasons.push("returns_policy_not_recorded");
  if (typeof candidate.warranty !== "string" || !candidate.warranty.trim()) reasons.push("warranty_not_recorded");

  const score = Math.round(
    (Number.isFinite(rating) ? rating / 5 * 40 : 0) +
    (Number.isInteger(reviewCount) && reviewCount >= 20 ? 20 : Number.isInteger(reviewCount) && reviewCount > 0 ? 10 : 0) +
    (candidate.inStock === true ? 10 : 0) +
    (typeof candidate.seller === "string" && candidate.seller.trim() ? 10 : 0) +
    (typeof candidate.returns === "string" && candidate.returns.trim() ? 10 : 0) +
    (typeof candidate.warranty === "string" && candidate.warranty.trim() ? 10 : 0)
  );

  if (score < 70) reasons.push("quality_score_below_70");
  return { id: candidate.id || null, name: candidate.name || null, store, url: candidate.url || null,
    image: candidate.image || null, price: Number.isFinite(price) && price > 0 ? price : null,
    currency: candidate.currency || null, priceCheckedAt: candidate.priceCheckedAt || null,
    seller: candidate.seller || null, rating: Number.isFinite(rating) ? rating : null,
    reviewCount: Number.isInteger(reviewCount) ? reviewCount : null, qualityScore: score,
    decision: reasons.length ? "rejected" : "eligible_for_human_review", reasons };
}

if (!fs.existsSync(inputPath)) fail("Candidate file not found: " + path.relative(root, inputPath));
let candidates;
try {
  candidates = JSON.parse(fs.readFileSync(inputPath, "utf8"));
} catch (error) {
  fail("Candidate file must contain valid JSON: " + error.message);
}
if (!Array.isArray(candidates)) fail("Candidate input must be a JSON array.");

const now = Date.now();
const results = candidates.map(item =>
  item && typeof item === "object" && !Array.isArray(item)
    ? evaluate(item, now)
    : { id: null, name: null, decision: "rejected", reasons: ["candidate_must_be_an_object"] }
);
const report = {
  generatedAt: new Date(now).toISOString(),
  mode: "safe_intake_only",
  liveStoreAccess: false,
  productsDatabaseChanged: false,
  automaticPublishing: false,
  summary: {
    received: results.length,
    eligibleForHumanReview: results.filter(x => x.decision === "eligible_for_human_review").length,
    rejected: results.filter(x => x.decision === "rejected").length
  },
  results
};
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report.summary, null, 2));
console.log("Review report:", path.relative(root, outputPath));
console.log("No product was published or added to the live catalog.");
