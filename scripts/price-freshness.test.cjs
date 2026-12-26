"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const freshnessMatch = source.match(/function hasFreshPriceVerification\(product\) \{[\s\S]*?\n  \}/);
assert.ok(freshnessMatch, "app.js must define hasFreshPriceVerification");

const sanitizeMatch = source.match(/function sanitizeDescription\(value\) \{[\s\S]*?\n  \}/);
assert.ok(sanitizeMatch, "app.js must define sanitizeDescription");

const fixedNow = Date.parse("2026-12-26T12:00:00.000Z");
class FixedDate extends Date {
  static now() { return fixedNow; }
}

const isFresh = vm.runInNewContext("(" + freshnessMatch[0] + ")", {
  Date: FixedDate
});
const sanitizeDescription = vm.runInNewContext("(" + sanitizeMatch[0] + ")", {});

const ago = milliseconds => new Date(fixedNow - milliseconds).toISOString();
const ahead = milliseconds => new Date(fixedNow + milliseconds).toISOString();

test("hides a price with no verification timestamp", () => {
  assert.equal(isFresh({}), false);
});

test("hides a price with an invalid timestamp", () => {
  assert.equal(isFresh({ priceCheckedAt: "not-a-date" }), false);
});

test("accepts a verification within the last 24 hours", () => {
  assert.equal(isFresh({ priceCheckedAt: ago(23 * 60 * 60 * 1000) }), true);
});

test("accepts the exact 24-hour boundary", () => {
  assert.equal(isFresh({ priceCheckedAt: ago(24 * 60 * 60 * 1000) }), true);
});

test("rejects a verification older than 24 hours", () => {
  assert.equal(isFresh({ priceCheckedAt: ago(24 * 60 * 60 * 1000 + 1) }), false);
});

test("accepts the alternate priceVerifiedAt field and small clock skew", () => {
  assert.equal(isFresh({ priceVerifiedAt: ahead(5 * 60 * 1000) }), true);
});

test("rejects timestamps more than five minutes in the future", () => {
  assert.equal(isFresh({ priceCheckedAt: ahead(5 * 60 * 1000 + 1) }), false);
});

test("removes dated historical price sentences from descriptions", () => {
  const result = sanitizeDescription("ساعة ذكية بشاشة واضحة. السعر المسجل 135 جنيهًا وقت المراجعة في 17 نوفمبر 2026. مناسبة للاستخدام اليومي.");
  assert.equal(result, "ساعة ذكية بشاشة واضحة. مناسبة للاستخدام اليومي.");
});

test("removes historical price claims without a date", () => {
  const result = sanitizeDescription("يد تحكم ممتازة. السعر المسجل 799 جنيهًا وقت المراجعة. بها زران خلفيان.");
  assert.equal(result, "يد تحكم ممتازة. بها زران خلفيان.");
});

test("preserves descriptions that contain no price claim", () => {
  const result = sanitizeDescription("شاحن USB-C بقدرة 30W. يدعم الحماية من الحرارة.");
  assert.equal(result, "شاحن USB-C بقدرة 30W. يدعم الحماية من الحرارة.");
});
