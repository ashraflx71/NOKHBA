# NOKHBA Central AI Gateway Adapter

This change adds a staged, server-side adapter for the NOKHBA text assistant.

## Routing behavior

- The existing assistant endpoint and browser request/response shape remain unchanged: the browser still posts `{ "prompt": "..." }` to `/api/assistant` and receives `{ "answer": "..." }`.
- Central routing is enabled only when the Pages Function server environment has `NOKHBA_CORE_ENABLED=true`.
- When central routing is enabled, the function sends the system and user messages to the central Worker's `POST /api/ai` endpoint using a server-side Bearer credential.
- The central response's `response` field is mapped back to the existing browser-facing `answer` field.
- If central routing is enabled but the URL, credential, or gateway is unavailable, the request fails closed. It does not fall back to direct Workers AI.
- If central routing is not enabled, the existing direct Cloudflare Workers AI path remains in place. This allows configuration and validation to be staged before switching traffic.

## Required server-side configuration before enabling

Configure these only in the Cloudflare Pages project environment for NOKHBA, never in browser code or repository files:

| Variable | Type | Purpose |
| --- | --- | --- |
| `NOKHBA_CORE_ENABLED` | non-secret variable | Set to `true` only when ready to route NOKHBA text requests through the central gateway |
| `NOKHBA_CORE_URL` | non-secret variable | HTTPS origin of the verified `nokhba-ai-core` Worker, without a path |
| `NOKHBA_CORE_API_KEY` | secret | NOKHBA-specific application credential accepted by the central gateway |

The exact Worker URL and the presence/configuration of the production secret have not been verified by this code change. Do not guess the Worker URL or paste a credential into GitHub, source files, browser settings, or chat.

## Safe activation checklist

1. Verify the live Worker URL and confirm its deployed `/health` response.
2. Separately approve creation/configuration of the NOKHBA-specific gateway credential in the Cloudflare Pages server environment and the matching central Worker secret.
3. Add only the exact live NOKHBA origin to the central Worker's `NOKHBA_ALLOWED_ORIGINS` setting.
4. Test on a non-production preview with a controlled request and confirm the response shape.
5. Only after review and separate approval, merge and deploy; then enable `NOKHBA_CORE_ENABLED=true`.

## Scope and safety

- This adapter covers text assistance only.
- `functions/api/image.js` is intentionally unchanged; the central gateway currently has no image-generation capability.
- No secret values, Cloudflare settings, production variables, or deployments are changed by this branch.
- Do not enable central routing until the exact endpoint, application credential, and origin allowlist are configured and verified.
