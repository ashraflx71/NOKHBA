import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const functionStart = source.indexOf("function isApproved(product)");
assert.notEqual(functionStart, -1, "product approval function exists");
const functionBodyStart = source.indexOf("{", functionStart);
let braceDepth = 0;
let functionEnd = -1;
for (let i = functionBodyStart; i < source.length; i += 1) {
  if (source[i] === "{") braceDepth += 1;
  if (source[i] === "}") braceDepth -= 1;
  if (braceDepth === 0) { functionEnd = i + 1; break; }
}
assert.notEqual(functionEnd, -1, "product approval function closes");
const match = [source.slice(functionStart, functionEnd)];
assert.ok(match, "product approval function exists");
const isApproved = vm.runInNewContext("(" + match[0] + ")");

test("only explicit approved statuses allow a product into the public catalog", () => {
  for (const status of ["approved", "verified", "active", "published", "ready", " APPROVED "]) {
    assert.equal(isApproved({ status }), true, status);
  }
});

test("missing, unknown, and review or rejection statuses fail closed", () => {
  for (const product of [
    {},
    { status: "" },
    { status: "unknown" },
    { status: "pending" },
    { status: "pending_review" },
    { status: "pending_verification" },
    { status: "pending_image" },
    { status: "rejected" },
    { status: "disabled" },
    { status: "inactive" },
    { status: "draft" },
    { status: "blocked" }
  ]) {
    assert.equal(isApproved(product), false, JSON.stringify(product));
  }
});
