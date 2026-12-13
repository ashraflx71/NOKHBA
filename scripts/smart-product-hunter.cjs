#!/usr/bin/env node
"use strict";

/*
 * NOKHBA SMART PRODUCT HUNTER — safe intake stage.
 * Accepts supplied records only. No scraping, live store access, catalog writes,
 * or automatic publication. Every accepted candidate requires human approval.
 */

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const inputPath = path.resolve(root, process.argv[2] || "data/product-candidates.json");
const outputPath = path.join(root, "nokhba-hunter-review.json");
const MAX_PRICE_AGE_MS = 24 * 60 * 60 * 1000;
const ALLOWED_HOSTS = {
  amazon: ["amazon.eg"],
  noon: ["noon.com"],
  jumia: ["jumia.com.eg"]
};

function fail(message) {
  console.error("Hunter error:", message);
  process.exit(1);
}

function hostnameOf(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

function validStoreUrl(value, store) {
  const host = hostnameOf(value);
  if (!host || !Object.hasOwn(ALLOWED_HOSTS, store)) return false;
  const allowedHosts = ALLOWED_HOSTS[store];
  const url = new URL(value);
  const segments = url.pathname.split("/").filter(Boolean);
  const hasProductPath = store === "amazon"
    ? ((segments[0] === "dp" || (segments[0] === "gp" && segments[1] === "product")) &&
       /^[A-Z0-9]{10}$/i.test(segments[segments[0] === "dp" ? 1 : 2] || ""))
    : store === "noon"
      ? segments.includes("p")
      : segments.includes("product") || url.pathname.toLowerCase().endsWith(".html");
  return hasProductPath && allowedHosts.some(
    allowed => host === allowed || host.endsWith("." + allowed)
  );
}

function numericValue(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^-?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(value.trim())) {
    return Number(value);
  }
  return Number.NaN;
}

function normalizedProductUrl(value) {
  try {
    const url = new URL(value);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|tag|ref|ref_|ascsubtag|linkcode|psc)$/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    url.hostname = url.hostname.toLowerCase();
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    url.searchParams.sort();
    return url.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function duplicateKeys(candidate) {
  const store = String(candidate.store || "").toLowerCase();
  const keys = [];
  const urlKey = normalizedProductUrl(candidate.url);
  if (store && urlKey) keys.push("url:" + store + ":" + urlKey);
  if (store && typeof candidate.storeProductId === "string" && candidate.storeProductId.trim()) {
    keys.push("id:" + store + ":" + candidate.storeProductId.trim().toLowerCase());
  }
  return keys;
}

function evaluate(candidate, now, duplicateSet) {
  const reasons = [];
  const store = String(candidate.store || "").toLowerCase();
  const price = numericValue(candidate.price);
  const checkedAt = Date.parse(candidate.priceCheckedAt || "");
  const sourceHost = hostnameOf(candidate.source);
  const imageHost = hostnameOf(candidate.image);
  const hasRating = candidate.rating !== null && candidate.rating !== undefined && candidate.rating !== "";
  const hasReviewCount = candidate.reviewCount !== null && candidate.reviewCount !== undefined && candidate.reviewCount !== "";
  const rating = hasRating ? numericValue(candidate.rating) : Number.NaN;
  const reviewCount = hasReviewCount ? numericValue(candidate.reviewCount) : Number.NaN;
  const keys = duplicateKeys(candidate);
  const duplicate = keys.some(key => duplicateSet.has(key));

  if (!candidate.id || !/^[a-z0-9][a-z0-9-]{2,79}$/i.test(candidate.id)) reasons.push("invalid_id");
  if (typeof candidate.name !== "string" || candidate.name.trim().length < 4) reasons.push("missing_name");
  if (!Object.hasOwn(ALLOWED_HOSTS, store)) reasons.push("unsupported_store");
  if (!validStoreUrl(candidate.url, store)) reasons.push("invalid_direct_product_url");
  if (!imageHost) reasons.push("invalid_image_url");
  if (!Number.isFinite(price) || price <= 0) reasons.push("missing_or_invalid_price");
  if (candidate.currency !== "EGP") reasons.push("currency_must_be_EGP");
  if (!Number.isFinite(checkedAt) || checkedAt > now || now - checkedAt > MAX_PRICE_AGE_MS) reasons.push("price_not_verified_within_24h");
  if (!sourceHost) reasons.push("missing_source_evidence");
  if (typeof candidate.seller !== "string" || !candidate.seller.trim()) reasons.push("missing_seller");
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) reasons.push("missing_or_invalid_rating");
  if (!Number.isInteger(reviewCount) || reviewCount < 0) reasons.push("missing_or_invalid_review_count");
  if (candidate.inStock !== true) reasons.push("availability_not_confirmed");
  if (typeof candidate.returns !== "string" || !candidate.returns.trim()) reasons.push("returns_policy_not_recorded");
  if (typeof candidate.warranty !== "string" || !candidate.warranty.trim()) reasons.push("warranty_not_recorded");
  if (duplicate) reasons.push("duplicate_product_in_batch");

  const score = Math.round(
    (Number.isFinite(rating) ? rating / 5 * 40 : 0) +
    (Number.isInteger(reviewCount) && reviewCount >= 20 ? 20 : Number.isInteger(reviewCount) && reviewCount > 0 ? 10 : 0) +
    (candidate.inStock === true ? 10 : 0) +
    (typeof candidate.seller === "string" && candidate.seller.trim() ? 10 : 0) +
    (typeof candidate.returns === "string" && candidate.returns.trim() ? 10 : 0) +
    (typeof candidate.warranty === "string" && candidate.warranty.trim() ? 10 : 0)
  );
  if (score < 70) reasons.push("quality_score_below_70");

  const rejected = reasons.length > 0;
  return {
    id: candidate.id || null,
    name: candidate.name || null,
    store,
    url: candidate.url || null,
    normalizedProductUrl: normalizedProductUrl(candidate.url) || null,
    image: candidate.image || null,
    imageHost,
    price: Number.isFinite(price) && price > 0 ? price : null,
    currency: candidate.currency || null,
    priceEvidence: {
      sourceUrl: candidate.source || null,
      sourceHost,
      checkedAt: candidate.priceCheckedAt || null,
      freshnessLimitHours: 24,
      sourceAuthenticity: "not_independently_verified"
    },
    seller: candidate.seller || null,
    rating: Number.isFinite(rating) ? rating : null,
    reviewCount: Number.isInteger(reviewCount) ? reviewCount : null,
    qualityScore: score,
    duplicateCheck: { status: duplicate ? "duplicate_rejected" : "unique_in_batch", keys },
    mandatoryHumanReview: {
      required: true,
      imageRightsAndAccuracy: "pending",
      warrantyTerms: "pending",
      returnsPolicy: "pending",
      sourceAuthenticity: "pending"
    },
    decision: rejected ? "rejected" : "needs_human_review",
    readyForHumanReview: !rejected,
    reasons
  };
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
const keyCounts = new Map();
for (const item of candidates) {
  if (!item || typeof item !== "object" || Array.isArray(item)) continue;
  for (const key of duplicateKeys(item)) keyCounts.set(key, (keyCounts.get(key) || 0) + 1);
}
const duplicateSet = new Set([...keyCounts].filter(([, count]) => count > 1).map(([key]) => key));
const results = candidates.map(item =>
  item && typeof item === "object" && !Array.isArray(item)
    ? evaluate(item, now, duplicateSet)
    : { id: null, name: null, decision: "rejected", readyForHumanReview: false, reasons: ["candidate_must_be_an_object"] }
);
const report = {
  generatedAt: new Date(now).toISOString(),
  mode: "safe_intake_only",
  liveStoreAccess: false,
  productsDatabaseChanged: false,
  automaticPublishing: false,
  summary: {
    received: results.length,
    readyForHumanReview: results.filter(x => x.readyForHumanReview).length,
    rejected: results.filter(x => x.decision === "rejected").length
  },
  results
};
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report.summary, null, 2));
console.log("Review report:", path.relative(root, outputPath));
console.log("No product was approved, published, or added to the live catalog.");
