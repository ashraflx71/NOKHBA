const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_PROMPT_LENGTH = 1800;
const MAX_OUTPUT_TOKENS = 650;

// Small per-isolate safety throttle. The central gateway also enforces a durable
// per-application quota when central routing is enabled.
const recentRequests = new Map();

const SYSTEM_PROMPT = "أنت مساعد عربي داخل موقع نخبة NOKHBA المصري. أجب بالعربية الواضحة والعملية. ساعد في كتابة الأفكار والإعلانات وأوصاف المنتجات. لا تختلق أسعارًا أو تقييمات أو مواصفات أو روابط أو حقائق عن منتج لم يذكرها المستخدم. إذا نقصت البيانات فاذكر ذلك بوضوح. اجعل الإجابة موجزة ومنظمة، ولا تدّع أنك تحققت من معلومات مباشرة.";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function consumeLocalLimit(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const limit = 10;
  const timestamps = (recentRequests.get(ip) || []).filter(t => now - t < windowMs);
  if (timestamps.length >= limit) return false;
  timestamps.push(now);
  recentRequests.set(ip, timestamps);
  if (recentRequests.size > 500) {
    for (const [key, values] of recentRequests) {
      if (!values.length || now - values[values.length - 1] >= windowMs) recentRequests.delete(key);
    }
  }
  return true;
}

async function runCentralGateway(env, prompt) {
  if (!env.NOKHBA_CORE_URL || !env.NOKHBA_CORE_API_KEY) {
    return { error: "خدمة المساعد المركزي غير مكتملة الإعداد. يرجى المحاولة لاحقًا.", status: 503 };
  }

  let endpoint;
  try {
    endpoint = new URL(env.NOKHBA_CORE_URL);
    if (
      endpoint.protocol !== "https:" ||
      endpoint.username ||
      endpoint.password ||
      endpoint.port ||
      !/^nokhba-ai-core\.[a-z0-9-]+\.workers\.dev$/i.test(endpoint.hostname)
    ) {
      throw new Error("Invalid gateway URL");
    }
    endpoint.pathname = "/api/ai";
    endpoint.search = "";
    endpoint.hash = "";
  } catch {
    return { error: "إعداد عنوان خدمة المساعد المركزي غير صالح.", status: 503 };
  }

  try {
    const response = await fetch(endpoint.toString(), {
      method: "POST",
      headers: {
        "authorization": `Bearer ${env.NOKHBA_CORE_API_KEY}`,
        "content-type": "application/json"
      },
      // NOKHBA AI CORE deliberately rejects caller-supplied system-role messages.
      // Keep the application guidance in the server-side adapter, but send one
      // user message so the request matches the Core's accepted role contract.
      body: JSON.stringify({
        messages: [
          { role: "user", content: `${SYSTEM_PROMPT}\n\nطلب المستخدم:\n${prompt}` }
        ]
      }),
      signal: AbortSignal.timeout(20000)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429) {
        return { error: "وصلت إلى حد الاستخدام المؤقت للمساعد. انتظر قليلًا ثم حاول مجددًا.", status: 429 };
      }
      if (response.status === 401 || response.status === 403) {
        return { error: "تعذر التحقق من صلاحية المساعد المركزي. يرجى مراجعة الإعدادات.", status: 503 };
      }
      return { error: "المساعد المركزي غير متاح حاليًا. حاول مرة أخرى لاحقًا.", status: 502 };
    }

    const answer = typeof data.response === "string" ? data.response.trim() : "";
    if (!answer) return { error: "لم يصل رد واضح من المساعد المركزي.", status: 502 };
    return { answer };
  } catch {
    return { error: "تعذر الاتصال بالمساعد المركزي الآن. حاول مرة أخرى لاحقًا.", status: 502 };
  }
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

  if (!consumeLocalLimit(request)) {
    return json({ error: "وصلت إلى حد الاستخدام المؤقت. انتظر قليلًا ثم حاول مجددًا." }, 429);
  }

  // Staged migration: central routing is opt-in through a server-side variable.
  // When enabled, failures never fall back to direct provider access.
  if (env.NOKHBA_CORE_ENABLED === "true") {
    const result = await runCentralGateway(env, prompt);
    if (result.error) return json({ error: result.error }, result.status);
    return json({ answer: result.answer });
  }

  // Preserve the existing Cloudflare Workers AI path until the central gateway
  // endpoint and NOKHBA-only credential have been configured and verified.
  if (!env.AI || typeof env.AI.run !== "function") {
    return json({
      error: "لم يتم ربط Workers AI بالموقع بعد. أضف ربط Workers AI باسم AI من إعدادات Cloudflare ثم أعد النشر."
    }, 503);
  }

  try {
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
  } catch {
    return json({
      error: "تعذر تشغيل المساعد الآن. قد تكون الحصة المجانية انتهت أو توجد مشكلة مؤقتة في النموذج."
    }, 502);
  }
}

export async function onRequestGet() {
  return json({ status: "NOKHBA AI endpoint ready", model: MODEL }, 200);
}
