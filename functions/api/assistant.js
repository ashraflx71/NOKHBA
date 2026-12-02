const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_PROMPT_LENGTH = 1800;
const MAX_OUTPUT_TOKENS = 650;
const CORE_TIMEOUT_MS = 20000;
const NOKHBA_ASSISTANT_INSTRUCTIONS = "أنت مساعد عربي داخل موقع نخبة NOKHBA المصري. أجب بالعربية الواضحة والعملية. ساعد في كتابة الأفكار والإعلانات وأوصاف المنتجات. لا تختلق أسعارًا أو تقييمات أو مواصفات أو روابط أو حقائق عن منتج لم يذكرها المستخدم. إذا نقصت البيانات فاذكر ذلك بوضوح. اجعل الإجابة موجزة ومنظمة، ولا تدّع أنك تحققت من معلومات مباشرة.";

// Small per-isolate safety throttle. This is a basic guard, not a global rate limiter.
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

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "الطلب غير مسموح من هذا المصدر." }, 403);
  }

  const coreConfigured = typeof env.NOKHBA_AI_CORE_URL === "string" &&
    typeof env.NOKHBA_APP_KEY === "string" &&
    env.NOKHBA_APP_KEY.length >= 32;
  const localAIAvailable = env.AI && typeof env.AI.run === "function";
  if (!coreConfigured && !localAIAvailable) {
    return json({
      error: "خدمة الذكاء الاصطناعي غير مهيأة حاليًا. يرجى المحاولة لاحقًا."
    }, 503);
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
    let answer = "";

    // Optional server-to-server Core route. The application key is read only
    // from the Pages Function environment and is never sent to the browser.
    if (coreConfigured) {
      try {
        const configuredUrl = new URL(env.NOKHBA_AI_CORE_URL);
        if (configuredUrl.protocol !== "https:" ||
            configuredUrl.username || configuredUrl.password ||
            configuredUrl.search || configuredUrl.hash) {
          throw new Error("Invalid Core URL configuration");
        }
        const basePath = configuredUrl.pathname.replace(/\/+$/, "");
        configuredUrl.pathname = basePath.endsWith("/api/ai")
          ? basePath
          : basePath + "/api/ai";

        const coreResponse = await fetch(configuredUrl.toString(), {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "authorization": "Bearer " + env.NOKHBA_APP_KEY
          },
          body: JSON.stringify({
            messages: [{
              role: "user",
              content: "تعليمات المساعد الخاصة بتطبيق نخبة: " + NOKHBA_ASSISTANT_INSTRUCTIONS + "\n\nطلب المستخدم: " + prompt
            }]
          }),
          signal: AbortSignal.timeout(CORE_TIMEOUT_MS)
        });

        if (!coreResponse.ok) throw new Error("Core request unavailable");
        const coreData = await coreResponse.json();
        if (typeof coreData?.response === "string" && coreData.response.trim()) {
          answer = coreData.response.trim();
        } else {
          throw new Error("Core returned no usable response");
        }
      } catch {
        // Keep the existing local Workers AI route available during staged rollout.
        answer = "";
      }
    }

    if (!answer && localAIAvailable) {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: NOKHBA_ASSISTANT_INSTRUCTIONS },
          { role: "user", content: prompt }
        ],
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.6
      });

      answer = typeof result === "string"
        ? result
        : (result?.response || result?.output_text || result?.result || "");
    }

    if (!answer || typeof answer !== "string") {
      return json({ error: "تعذر تشغيل المساعد الآن. حاول مرة أخرى لاحقًا." }, 502);
    }

    return json({ answer });
  } catch (error) {
    return json({
      error: "تعذر تشغيل المساعد الآن. قد تكون الحصة المجانية انتهت أو توجد مشكلة مؤقتة في النموذج."
    }, 502);
  }
}

export async function onRequestGet() {
  return json({ status: "NOKHBA AI endpoint ready", model: MODEL }, 200);
}
