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

test("sends only user messages so the central gateway owns application system policy", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), headers: options.headers, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({ response: "وصف مناسب" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: { NOKHBA_APP_KEY: "nokhba-test-credential-value-long-enough-32" }
    });
    assert.equal(response.status, 200);
    assert.equal(captured.url, "https://nokhba-ai-core.ashraflx71.workers.dev/api/ai");
    assert.equal(captured.headers.authorization, "Bearer nokhba-test-credential-value-long-enough-32");
    assert.deepEqual(captured.body.messages, [{ role: "user", content: "اكتب وصفًا مختصرًا" }]);
    assert.ok(captured.body.messages.every(message => message.role !== "system" && message.role !== "developer"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects oversized assistant request bodies before contacting the central gateway", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("must not call"); };
  try {
    const response = await onRequestPost({
      request: new Request("https://nokhba.example/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: "x".repeat(5000) })
      }),
      env: { NOKHBA_APP_KEY: "nokhba-test-credential-value-long-enough-32" }
    });
    assert.equal(response.status, 413);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("returns a controlled Arabic timeout response without masking other gateway errors", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new DOMException("timed out", "TimeoutError"); };
  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: { NOKHBA_APP_KEY: "nokhba-test-credential-value-long-enough-32" }
    });
    assert.equal(response.status, 504);
    assert.equal((await response.json()).error, "استغرق الاتصال بالمساعد وقتًا أطول من المعتاد. حاول مرة أخرى.");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("preserves the existing gateway rate-limit response", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "limited" }), { status: 429 });
  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: { NOKHBA_APP_KEY: "nokhba-test-credential-value-long-enough-32" }
    });
    assert.equal(response.status, 429);
    assert.match((await response.json()).error, /حد الاستخدام المؤقت/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects JSON null, arrays, and scalar bodies without throwing", async () => {
  for (const body of ["null", "[]", "42", '"text"']) {
    const response = await onRequestPost({
      request: new Request("https://nokhba.example/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body
      }),
      env: { NOKHBA_APP_KEY: "nokhba-test-credential-value-long-enough-32" }
    });
    assert.equal(response.status, 400);
  }
});


test("rejects central credentials shorter than AI CORE's 32-character minimum", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("must not call"); };
  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: { NOKHBA_APP_KEY: "x".repeat(31) }
    });
    assert.equal(response.status, 503);
    assert.equal(calls, 0);
    assert.match((await response.json()).error, /المركزية غير مهيأة/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects central credentials longer than AI CORE's 512-character maximum", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("must not call"); };
  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: { NOKHBA_APP_KEY: "x".repeat(513) }
    });
    assert.equal(response.status, 503);
    assert.equal(calls, 0);
    assert.match((await response.json()).error, /المركزية غير مهيأة/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
