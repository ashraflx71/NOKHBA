import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/api/assistant.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { onRequestPost } = await import(moduleUrl);

function makeRequest(contentType = "application/json") {
  return new Request("https://nokhba.example/api/assistant", {
    method: "POST",
    headers: { "content-type": contentType },
    body: JSON.stringify({ prompt: "اكتب وصفًا مختصرًا" })
  });
}

test("fails closed when the central app credential is missing, even if local AI exists", async () => {
  let localAiCalls = 0;
  const response = await onRequestPost({
    request: makeRequest(),
    env: {
      AI: {
        run: async () => {
          localAiCalls += 1;
          return { response: "must not run" };
        }
      }
    }
  });

  assert.equal(response.status, 503);
  assert.equal(localAiCalls, 0);
  const body = await response.json();
  assert.match(body.error, /المركزية غير مهيأة/);
});

test("rejects JSON-like invalid media types before invoking AI", async () => {
  let localAiCalls = 0;
  const response = await onRequestPost({
    request: makeRequest("application/jsonp"),
    env: {
      NOKHBA_APP_KEY: "test-only-placeholder",
      AI: { run: async () => { localAiCalls += 1; } }
    }
  });

  assert.equal(response.status, 415);
  assert.equal(localAiCalls, 0);
});
