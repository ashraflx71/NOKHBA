# NOKHBA AI CORE text-assistant migration

This change adds an optional server-to-server route for the NOKHBA text assistant.

## Current behavior

- The browser continues to call the same same-origin endpoint: `/api/assistant`.
- The Pages Function forwards requests to the fixed NOKHBA AI CORE endpoint only when the server-side `NOKHBA_APP_KEY` secret is present.
- The key is sent only in the Authorization header from the Pages Function to the Core Worker. It is never included in browser JavaScript or returned to the browser.
- If the secret is absent, the existing local Workers AI route remains active. This keeps the existing experience working during staged setup.
- If the secret is present but invalid, or the Core is unavailable, the function fails closed and does not silently bypass the Core.
- Image generation remains on its existing separate endpoint and is not changed by this migration.

## Required Cloudflare Pages configuration (not performed by this code change)

Before enabling central routing, configure the NOKHBA Pages project:

1. Add `NOKHBA_APP_KEY` as an encrypted Pages Function secret. Use the dedicated NOKHBA application credential generated and stored securely for the Core Worker. Never paste the value into GitHub, source files, browser settings, or chat.
2. Confirm the Core Worker has the matching secret configured as `NOKHBA_APP_KEY`.
3. Confirm the Core Worker AI binding and Durable Object rate-limiter binding are active.
4. Optionally configure `NOKHBA_ALLOWED_ORIGINS` on the Core Worker with the exact production origin(s) if browser-origin calls will be used. This migration is server-to-server and does not send an Origin header.
5. Test the Pages Function in a preview environment before enabling the secret in production.

The Pages project secret is intentionally not created or changed by this pull request. Production activation requires a separate operator action and review.

## Validation boundaries

This source change does not prove that the Core credential is installed, that the Core Worker can perform inference, or that the Pages deployment has the required secret. Those must be verified in a preview environment after secure configuration.
