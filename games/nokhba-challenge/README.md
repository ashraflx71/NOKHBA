# NOKHBA CHALLENGE

Arabic-first, mobile-first hybrid mini-game (quick maths, patterns, logic) built as a dependency-free Progressive Web App.

## Current MVP
- 10-question sessions, randomized from a local question bank.
- Score and best score stored locally in the browser.
- Share result/link using Web Share API or clipboard fallback.
- Installable PWA with offline cache after the first successful load.
- No accounts, payments, ads, tracking, external libraries, or network backend.

## Run locally
Serve this directory over HTTP (service workers require a secure context or localhost), then open `index.html`.

## Android
On a supported Android browser, open the hosted HTTPS URL and use the browser's install option. This creates an installable PWA; it is not a Play Store APK. A Play Store release is a separate later task and may involve store fees and policy review.

## Important limits
- Leaderboard is local-only; no global ranking or anti-cheat backend is included.
- Monetization is intentionally disabled until audience, consent, privacy, and platform requirements are reviewed.
- This branch is a development preview. Do not merge or publish to production until tests and owner review are complete.
