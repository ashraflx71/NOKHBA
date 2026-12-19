const CORE_AI_URL = "https://nokhba-ai-core.ashraflx71.workers.dev/api/ai";
const MAX_PROMPT_LENGTH = 1800;
const MAX_BODY_BYTES = 4 * 1024;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}


async function readBoundedJson(request) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null &&
      (!/^[0-9]+$/.test(declaredLength) || !Number.isSafeInteger(Number(declaredLength)) ||
       Number(declaredLength) > MAX_BODY_BYTES)) {
    return { error: "حجم الطلب أكبر من المسموح.", status: 413 };
  }
  if (!request.body) return { error: "الطلب فارغ.", status: 400 };
  try {
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return { error: "حجم الطلب أكبر من المسموح.", status: 413 };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { body: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) };
  } catch {
    return { error: "تعذر قراءة الطلب بصيغة JSON صحيحة.", status: 400 };
  }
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
    redirect: "manual",
    signal: AbortSignal.timeout(45_000)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Do not expose gateway internals or credentials to the browser.
    const error = new Error(response.status === 429
      ? "وصل المساعد إلى حد الاستخدام المؤقت. حاول بعد قليل."
      : "تعذر الاتصال ببوابة الذكاء الاصطناعي المركزية. حاول لاحقًا.");
    error.status = response.status === 429 ? 429 : response.status === 503 ? 503 : 502;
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

  const contentType = request.headers.get("content-type") || "";
  const mediaType = contentType.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    return json({ error: "يجب إرسال الطلب بصيغة JSON." }, 415);
  }

  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const body = parsed.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "صيغة الطلب غير صحيحة." }, 400);
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return json({ error: "اكتب طلبك أولًا." }, 400);
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return json({ error: "الطلب طويل جدًا. اختصره إلى 1800 حرف." }, 413);
  }

  // Fail closed: never bypass the central credential, authentication, or
  // global rate limiter with a direct Workers AI fallback.
  if (typeof env.NOKHBA_APP_KEY !== "string" || env.NOKHBA_APP_KEY.length === 0) {
    return json({
      error: "بوابة الذكاء الاصطناعي المركزية غير مهيأة لهذا الموقع. يرجى المحاولة لاحقًا."
    }, 503);
  }



  try {
    return json({ answer: await runCentralGateway(prompt, env) });
  } catch (error) {
    const isTimeout = error?.name === "TimeoutError";
    return json({
      error: isTimeout
        ? "استغرق الاتصال بالمساعد وقتًا أطول من المعتاد. حاول مرة أخرى."
        : error instanceof Error && error.message
          ? error.message
          : "تعذر تشغيل المساعد الآن. حاول مرة أخرى."
    }, isTimeout ? 504 : Number.isInteger(error?.status) ? error.status : 502);
  }
}

export async function onRequestGet() {
  return json({ status: "NOKHBA AI endpoint ready; central gateway required" }, 200);
}
