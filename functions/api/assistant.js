const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const CORE_AI_URL = "https://nokhba-ai-core.ashraflx71.workers.dev/api/ai";
const MAX_PROMPT_LENGTH = 1800;
const MAX_OUTPUT_TOKENS = 650;
const SYSTEM_PROMPT = "أنت مساعد عربي داخل موقع نخبة NOKHBA المصري. أجب بالعربية الواضحة والعملية. ساعد في كتابة الأفكار والإعلانات وأوصاف المنتجات. لا تختلق أسعارًا أو تقييمات أو مواصفات أو روابط أو حقائق عن منتج لم يذكرها المستخدم. إذا نقصت البيانات فاذكر ذلك بوضوح. اجعل الإجابة موجزة ومنظمة، ولا تدّع أنك تحققت من معلومات مباشرة.";

// Small per-isolate safety throttle. The central gateway also enforces a
// credential-scoped global limit when NOKHBA_APP_KEY is configured.
const recentRequests = new Map();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function allowLocalAI(request, env) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return false;
  return Boolean(env.AI && typeof env.AI.run === "function");
}

async function runCentralGateway(prompt, env) {
  const response = await fetch(CORE_AI_URL, {
    method: "POST",
    headers: {
      "authorization": `Bearer ${env.NOKHBA_APP_KEY}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      // NOKHBA AI CORE injects the trusted system prompt after authenticating
      // NOKHBA_APP_KEY. Send only caller conversation messages across this boundary.
      messages: [
        { role: "user", content: prompt }
      ]
    }),
    redirect: "manual"
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Do not expose gateway internals or credentials to the browser.
    const error = new Error(response.status === 429
      ? "وصل المساعد إلى حد الاستخدام المؤقت. حاول بعد قليل."
      : "تعذر الاتصال ببوابة الذكاء الاصطناعي المركزية. حاول لاحقًا.");
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }

  const answer = typeof data.response === "string" ? data.response.trim() : "";
  if (!answer) throw new Error("لم يصل رد واضح من المساعد المركزي.");
  return answer;
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "الطلب غير مسموح من هذا المصدر." }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "تعذر قراءة الطلب. حاول مرة أخرى." }, 400);
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return json({ error: "اكتب طلبك أولًا." }, 400);
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return json({ error: "الطلب طويل جدًا. اختصره إلى 1800 حرف." }, 413);
  }

  // Central gateway is preferred whenever its server-side credential exists.
  // Direct Workers AI remains available only during the unconfigured rollout.
  const useCentralGateway = typeof env.NOKHBA_APP_KEY === "string" &&
    env.NOKHBA_APP_KEY.length > 0;
  if (!useCentralGateway && !allowLocalAI(request, env)) {
    return json({
      error: "لم يتم إعداد بوابة الذكاء الاصطناعي أو ربط Workers AI الاحتياطي بالموقع."
    }, 503);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const limit = 10;
  const timestamps = (recentRequests.get(ip) || []).filter(t => now - t < windowMs);
  if (timestamps.length >= limit) {
    return json({ error: "وصلت إلى حد الاستخدام المؤقت. انتظر قليلًا ثم حاول مجددًا." }, 429);
  }
  timestamps.push(now);
  recentRequests.set(ip, timestamps);
  if (recentRequests.size > 500) {
    for (const [key, values] of recentRequests) {
      if (!values.length || now - values[values.length - 1] >= windowMs) recentRequests.delete(key);
    }
  }

  try {
    if (useCentralGateway) {
      return json({ answer: await runCentralGateway(prompt, env) });
    }

    const result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      max_tokens: MAX_OUTPUT_TOKENS,
      temperature: 0.6
    });

    const answer = typeof result === "string"
      ? result
      : (result?.response || result?.output_text || result?.result || "");

    if (!answer || typeof answer !== "string") {
      return json({ error: "لم يصل رد واضح من النموذج. حاول مرة أخرى." }, 502);
    }

    return json({ answer });
  } catch (error) {
    return json({
      error: error instanceof Error && error.message
        ? error.message
        : "تعذر تشغيل المساعد الآن. حاول مرة أخرى."
    }, Number.isInteger(error?.status) ? error.status : 502);
  }
}

export async function onRequestGet() {
  return json({ status: "NOKHBA AI endpoint ready", model: MODEL }, 200);
}
