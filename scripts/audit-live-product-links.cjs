#!/usr/bin/env node
"use strict";

/*
 * NOKHBA live product URL audit.
 * Checks approved catalog image and merchant URLs without changing product data.
 * 403/429 and 5xx responses are reported separately because CDNs/stores may block
 * automated checks; only 404/410 are classified as confirmed missing resources.
 */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const window = {};
const sandbox = { window, console: { log() {}, warn() {}, error() {} }, URL, Intl, Number, String, Array, Object, Set, Map };
for (const file of ["products.js", "products-multi.js"]) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) throw new Error("Missing catalog file: " + file);
  vm.runInNewContext(fs.readFileSync(full, "utf8"), sandbox, { filename: file, timeout: 5000 });
}

const arrays = [window.AMAZON_PRODUCTS, window.NOKHBA_PRODUCTS, window.NOKHBA_EXTRA_PRODUCTS].filter(Array.isArray);
const seen = new Set();
const products = [];
for (const list of arrays) {
  if (seen.has(list)) continue;
  seen.add(list);
  products.push(...list.filter(p => p && typeof p === "object"));
}
const approved = products.filter(p => ["approved", "verified", "active", "published", "ready"].includes(String(p.status || "").trim().toLowerCase()));

function pickUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch { return null; }
}

const targets = [];
for (const p of approved) {
  const name = String(p.name || p.id || "Unnamed product");
  const image = pickUrl(p.image || p.imageUrl || p.img || p.thumbnail);
  const merchant = pickUrl(p.amazonUrl || p.amazonLink || p.amazonURL || p.noonUrl || p.noonLink || p.noonURL || p.jumiaUrl || p.jumiaLink || p.jumiaURL || p.url);
  targets.push({ id: p.id || null, name, kind: "image", url: image });
  targets.push({ id: p.id || null, name, kind: "merchant", url: merchant });
}

async function check(target) {
  if (!target.url) return { ...target, status: "invalid_or_missing_url" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(target.url, {
      method: "GET",
      headers: { "Range": "bytes=0-0", "User-Agent": "NOKHBA-Link-Audit/1.0 (+https://nokhba-108.pages.dev/)" },
      redirect: "follow",
      signal: controller.signal
    });
    const code = response.status;
    try { await response.body?.cancel(); } catch {}
    let status = "reachable";
    if (code === 404 || code === 410) status = "confirmed_missing";
    else if (code === 403 || code === 429) status = "blocked_or_rate_limited";
    else if (code >= 500) status = "server_error";
    else if (code >= 400) status = "http_error";
    return { ...target, status, httpStatus: code, finalUrl: response.url };
  } catch (error) {
    return { ...target, status: error && error.name === "AbortError" ? "timeout" : "network_error", error: String(error && error.message || error) };
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit(items, limit, fn) {
  const output = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      output[index] = await fn(items[index]);
    }
  }));
  return output;
}

(async () => {
  const results = await mapLimit(targets, 6, check);
  const counts = {};
  for (const item of results) counts[item.status] = (counts[item.status] || 0) + 1;
  const report = {
    generatedAt: new Date().toISOString(),
    note: "Live reachability snapshot only. No catalog values, prices, affiliate tags, or product approvals were changed.",
    approvedProducts: approved.length,
    checkedTargets: results.length,
    counts,
    results
  };
  fs.writeFileSync(path.join(root, "nokhba-live-link-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log("NOKHBA LIVE PRODUCT LINK AUDIT");
  console.log("Approved products:", approved.length);
  console.log("URLs checked:", results.length);
  for (const [status, count] of Object.entries(counts)) console.log(status + ":", count);
  console.log("Report: nokhba-live-link-report.json");
  console.log("No product data was modified. Review blocked/rate-limited and transient results before replacing any URL.");
})().catch(error => { console.error(error); process.exitCode = 1; });
