const CORE_IMAGE_URL = "https://nokhba-ai-core.ashraflx71.workers.dev/api/image";
const MAX_BODY_BYTES = 4 * 1024;
const MAX_PROMPT_LENGTH = 1800;
const MIN_APP_KEY_LENGTH = 32;
const MAX_APP_KEY_LENGTH = 512;
const MAX_GATEWAY_RESPONSE_BYTES = 12 * 1024 * 1024;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

async function readBoundedJson(request) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null &&
      (!/^[0-9]+$/.test(declaredLength) || !Number.isSafeInteger(Number(declaredLength)) ||
       Number(declaredLength) > MAX_BODY_BYTES)) {
    return { error: "حجم الطلب غير صالح أو أكبر من المسموح.", status: 413 };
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
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { body: JSON.parse(raw) };
  } catch {
    return { error: "تعذر قراءة الطلب بصيغة JSON صحيحة.", status: 400 };
  }
}


async function readBoundedResponse(response) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null &&
      (!/^[0-9]+$/.test(declaredLength) || Number(declaredLength) > MAX_GATEWAY_RESPONSE_BYTES)) {
    return null;
  }
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_GATEWAY_RESPONSE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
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

  if (typeof env.NOKHBA_APP_KEY !== "string" ||
      env.NOKHBA_APP_KEY.length < MIN_APP_KEY_LENGTH ||
      env.NOKHBA_APP_KEY.length > MAX_APP_KEY_LENGTH) {
    return json({ error: "بوابة الصور المركزية غير مهيأة لهذا الموقع. يرجى المحاولة لاحقًا." }, 503);
  }

  const parsed = await readBoundedJson(request);
  if (parsed.error) return json({ error: parsed.error }, parsed.status);
  const prompt = parsed.body && typeof parsed.body === "object" && !Array.isArray(parsed.body) &&
    typeof parsed.body.prompt === "string" ? parsed.body.prompt.trim() : "";
  if (!prompt) return json({ error: "اكتب وصف الصورة أولًا." }, 400);
  if (prompt.length > MAX_PROMPT_LENGTH) {
    return json({ error: "الوصف طويل جدًا. الحد الأقصى 1800 حرف." }, 413);
  }

  try {
    const response = await fetch(CORE_IMAGE_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.NOKHBA_APP_KEY}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ prompt }),
      redirect: "manual",
      signal: AbortSignal.timeout(90_000)
    });

    if (!response.ok) {
      if (response.status === 429) {
        return json({ error: "وصل استوديو الصور إلى حد الاستخدام المؤقت. حاول بعد قليل." }, 429);
      }
      if (response.status === 503) {
        return json({ error: "خدمة الصور المركزية غير متاحة مؤقتًا." }, 503);
      }
      return json({ error: "تعذر توليد الصورة من الخدمة المركزية." }, 502);
    }

    const data = await readBoundedResponse(response);
    if (!data || typeof data.image !== "string" ||
        !/^data:image\/[a-z0-9.+-]+;charset=utf-8;base64,[A-Za-z0-9+/]+={0,2}$/i.test(data.image)) {
      return json({ error: "لم تصل صورة صالحة من الخدمة المركزية." }, 502);
    }
    return json({
      image: data.image,
      model: typeof data.model === "string" ? data.model : "central-image",
      note: "يخضع التوليد للحصة المجانية اليومية المتاحة في Cloudflare Workers AI."
    });
  } catch {
    return json({ error: "تعذر الاتصال بخدمة الصور المركزية. حاول لاحقًا." }, 502);
  }
}

export async function onRequestGet() {
  return json({ status: "NOKHBA image endpoint ready; central gateway required" });
}
