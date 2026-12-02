# NOKHBA AI CORE — staged server-side integration

This branch adds an **optional** server-to-server route for the NOKHBA text assistant.
It does not change the live site, deploy anything, or create Cloudflare settings.

## Runtime configuration (only after review)

Configure these values in the NOKHBA Cloudflare Pages **Functions runtime** for a
preview deployment first:

- `NOKHBA_AI_CORE_URL`: HTTPS base URL of the deployed `nokhba-ai-core` Worker.
  Do not include a query string or fragment. The function appends `/api/ai`.
- `NOKHBA_APP_KEY`: secret value for the NOKHBA application, at least 32 characters.
  Store it as a server-side secret. Never place it in HTML, browser JavaScript,
  public build variables, GitHub files, or client-side storage.

Do not copy a secret into this repository or send it in chat.

## Behavior

- When both variables are present and valid, the Pages Function calls Core using
  an HTTPS Bearer credential and a 20-second timeout.
- The browser continues to call the existing `/api/assistant` endpoint. It never
  receives the Core key.
- If Core is not configured or unavailable, the existing local Workers AI binding
  remains the fallback, preserving current behavior during staged testing.
- The image-generation endpoint is intentionally unchanged; Core currently exposes
  the text capability for this application.
- The existing per-isolate throttle remains in place; it is not a replacement for
  the Core Durable Object rate limiter.

## Preview verification checklist

1. Confirm the exact Core Worker URL from the Cloudflare dashboard.
2. Confirm the Core Worker has its AI and Durable Object bindings and that the
   NOKHBA app credential is configured there. Do not reveal the secret value.
3. Add the two runtime settings to a **preview-only** Pages environment.
4. Test a normal Arabic prompt, a rejected/invalid credential, and Core timeout.
5. Confirm the response is returned and no credential appears in browser traffic,
   logs, or responses.
6. Keep production variables and deployment unchanged until separately approved.

A successful repository test does not prove that Cloudflare runtime settings exist
or that the live Pages site is connected.
