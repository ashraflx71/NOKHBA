import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/assistant.js";

const originalFetch = globalThis.fetch;

function makeRequest() {
  return new Request("https://nokhba-108.pages.dev/api/assistant", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "origin": "https://nokhba-108.pages.dev",
      "cf-connecting-ip": "192.0.2.10"
    },
    body: JSON.stringify({ prompt: "اكتب وصفًا مختصرًا" })
  });
}

test("uses Core server-to-server and keeps the app key out of the response", async () => {
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url: String(url), options };
    return new Response(JSON.stringify({ response: "رد من Core" }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: {
        NOKHBA_AI_CORE_URL: "https://core.example.workers.dev",
        NOKHBA_APP_KEY: "x".repeat(40)
      }
    });
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.answer, "رد من Core");
    assert.equal(sent.url, "https://core.example.workers.dev/api/ai");
    assert.equal(sent.options.headers.authorization, "Bearer " + "x".repeat(40));
    assert.equal(JSON.parse(sent.options.body).messages[0].role, "user");
    assert.equal(JSON.stringify(data).includes("x".repeat(40)), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("falls back to existing Workers AI if Core is unavailable", async () => {
  globalThis.fetch = async () => new Response("unavailable", { status: 503 });

  try {
    const response = await onRequestPost({
      request: makeRequest(),
      env: {
        NOKHBA_AI_CORE_URL: "https://core.example.workers.dev",
        NOKHBA_APP_KEY: "x".repeat(40),
        AI: {
          run: async (_model, input) => {
            assert.equal(input.messages[0].role, "system");
            return { response: "رد محلي احتياطي" };
          }
        }
      }
    });
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.answer, "رد محلي احتياطي");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
