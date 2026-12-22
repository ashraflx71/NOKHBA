import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const sourcePath = fileURLToPath(new URL("../functions/api/assistant.js", import.meta.url));
const source = readFileSync(sourcePath, "utf8");
const centralStart = source.indexOf("async function runCentralGateway");
const centralEnd = source.indexOf("export async function onRequestPost", centralStart);
assert.ok(centralStart >= 0 && centralEnd > centralStart, "central gateway function exists");
const central = source.slice(centralStart, centralEnd);

test("central NOKHBA requests send only user messages accepted by AI CORE", () => {
  assert.match(central, /messages:\s*\[\s*\{\s*role:\s*"user",\s*content:\s*prompt\s*\}\s*\]/);
  assert.doesNotMatch(central, /role:\s*"system"/);
});

test("NOKHBA assistant never bypasses AI CORE with a direct Workers AI fallback", () => {
  assert.match(central, /Bearer \$\{env\.NOKHBA_APP_KEY\}/);
  assert.match(source, /typeof env\.NOKHBA_APP_KEY === "string"/);
  assert.doesNotMatch(source, /env\.AI\.run\s*\(/);
  assert.doesNotMatch(source, /\bMODEL\b|\bSYSTEM_PROMPT\b/);
});
