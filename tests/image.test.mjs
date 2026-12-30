import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/image.js";

const key = "nokhba-test-credential-value-long-enough-32";
function makeRequest({ origin = "https://nokhba.example", contentType = "application/json", body = { prompt: "A clean product photo" } } = {}) {
  return new Request("https://nokhba.example/api/image", {
    method: "POST",
    headers: { origin, "content-type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

test("relays image requests only to the central gateway with the server-side app key", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), headers: options.headers, body: JSON.parse(options.body), signal: options.signal };
    return new Response(JSON.stringify({
      image: "data:image/jpeg;charset=utf-8;base64,aGVsbG8=",
      model: "@cf/black-forest-labs/flux-1-schnell"
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await onRequestPost({ request: makeRequest(), env: { NOKHBA_APP_KEY: key } });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).image, "data:image/jpeg;charset=utf-8;base64,aGVsbG8=");
    assert.equal(captured.url, "https://nokhba-ai-core.ashraflx71.workers.dev/api/image");
    assert.equal(captured.headers.authorization, `Bearer ${key}`);
    assert.deepEqual(captured.body, { prompt: "A clean product photo" });
    assert.ok(captured.signal instanceof AbortSignal);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fails closed without the server-side central application credential", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("must not call"); };
  try {
    const response = await onRequestPost({ request: makeRequest(), env: {} });
    assert.equal(response.status, 503);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects central credentials outside the shared 32-512 character bounds", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("must not call"); };
  try {
    for (const invalidKey of ["x".repeat(31), "x".repeat(513)]) {
      const response = await onRequestPost({ request: makeRequest(), env: { NOKHBA_APP_KEY: invalidKey } });
      assert.equal(response.status, 503);
    }
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects cross-origin requests and JSON-like invalid media types", async () => {
  const crossOrigin = await onRequestPost({
    request: makeRequest({ origin: "https://attacker.example" }),
    env: { NOKHBA_APP_KEY: key }
  });
  assert.equal(crossOrigin.status, 403);
  const invalidType = await onRequestPost({
    request: makeRequest({ contentType: "application/jsonp" }),
    env: { NOKHBA_APP_KEY: key }
  });
  assert.equal(invalidType.status, 415);
});

test("rejects malformed, oversized, and empty prompts before contacting the gateway", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; throw new Error("must not call"); };
  try {
    for (const body of ["{", { prompt: " " }, { prompt: "x".repeat(1801) }]) {
      const response = await onRequestPost({ request: makeRequest({ body }), env: { NOKHBA_APP_KEY: key } });
      assert.ok([400, 413].includes(response.status));
    }
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maps central quota exhaustion to a safe user-facing 429", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 429 });
  try {
    const response = await onRequestPost({ request: makeRequest(), env: { NOKHBA_APP_KEY: key } });
    assert.equal(response.status, 429);
    assert.match((await response.json()).error, /حد الاستخدام المؤقت/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects oversized central gateway responses without forwarding them", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ image: "data:image/jpeg;charset=utf-8;base64," + "A".repeat(13 * 1024 * 1024) }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
  try {
    const response = await onRequestPost({ request: makeRequest(), env: { NOKHBA_APP_KEY: key } });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /صورة صالحة/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
