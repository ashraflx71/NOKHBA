import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/assistant.js";

const originalFetch = globalThis.fetch;
let requestNumber = 0;

function makeRequest(prompt = "اكتب وصفًا مختصرًا") {
  requestNumber += 1;
  return new Request("https://feature-nokhba-central-ai-ga.nokhba-108.pages.dev/api/assistant", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "origin": "https://feature-nokhba-central-ai-ga.nokhba-108.pages.dev",
      "cf-connecting-ip": `192.0.2.${requestNumber}`
    },
    body: JSON.stringify({ prompt })
  });
}

test("central route sends the expected Core contract and keeps the key server-side", async () => {
  const key = "nokhba-test-key-".padEnd(40, "x");
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url: String(url), options };
    return new Response(JSON.stringify({ response: "رد من المركز" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: {
        NOKHBA_CORE_ENABLED: "true",
        NOKHBA_CORE_URL: "https://nokhba-ai-core.ashraflx71.workers.dev",
        NOKHBA_CORE_API_KEY: key,
        AI: { run: async () => { throw new Error("must not fall back"); } }
      }
    });
    const data = await response.json();
    const payload = JSON.parse(sent.options.body);

    assert.equal(response.status, 200);
    assert.equal(data.answer, "رد من المركز");
    assert.equal(sent.url, "https://nokhba-ai-core.ashraflx71.workers.dev/api/ai");
    assert.equal(sent.options.method, "POST");
    assert.equal(sent.options.headers.authorization, `Bearer ${key}`);
    assert.deepEqual(payload.messages.map(({ role }) => role), ["user"]);
    assert.match(payload.messages[0].content, /أنت مساعد عربي داخل موقع نخبة NOKHBA المصري/);
    assert.match(payload.messages[0].content, /طلب المستخدم:\nاكتب وصفًا مختصرًا/);
    assert.equal(payload.messages.some(({ role }) => role === "system"), false);
    assert.equal(JSON.stringify(data).includes(key), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("central authentication failure does not fall back to local Workers AI", async () => {
  let localCalls = 0;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "Unauthorized." }), {
    status: 401,
    headers: { "content-type": "application/json" }
  });

  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: {
        NOKHBA_CORE_ENABLED: "true",
        NOKHBA_CORE_URL: "https://nokhba-ai-core.ashraflx71.workers.dev",
        NOKHBA_CORE_API_KEY: "invalid-test-key",
        AI: { run: async () => { localCalls += 1; return { response: "fallback" }; } }
      }
    });
    assert.equal(response.status, 503);
    assert.equal(localCalls, 0);
    assert.equal((await response.json()).error.includes("صلاحية"), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("local Workers AI remains active while central routing is disabled", async () => {
  let localCalls = 0;
  globalThis.fetch = async () => { throw new Error("Core must not be called"); };

  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: {
        NOKHBA_CORE_ENABLED: "false",
        AI: {
          run: async (_model, input) => {
            localCalls += 1;
            assert.equal(input.messages[1].content, "اكتب وصفًا مختصرًا");
            return { response: "رد محلي" };
          }
        }
      }
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).answer, "رد محلي");
    assert.equal(localCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
