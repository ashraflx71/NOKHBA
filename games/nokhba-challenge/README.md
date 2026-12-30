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

## Revenue plan (free-first)

The product should earn revenue without charging the owner upfront. Revenue is a goal, not a guarantee; do not claim earnings until a sponsor, advertiser, or customer has actually paid.

1. **Direct sponsorship pilot (first priority):** prepare a clearly labelled sponsored challenge for one relevant business. Agree in writing on placement, duration, deliverables, price, payment timing, content rights, and cancellation before publishing. No sponsor logo or promotional material is added without permission.
2. **Business-branded quiz packages:** offer a small custom quiz for a shop, training provider, or local business. Validate demand with a sample and a written quote before building custom features.
3. **Advertising network (later):** consider only after the site has real traffic and meets the provider's current eligibility, privacy, consent, and disclosure requirements. Ads remain disabled in this MVP.
4. **Optional premium features (later):** test demand before implementing paid accounts, subscriptions, or payment processing. Do not add payment handling until the owner explicitly approves the provider, fees, legal terms, and account-impacting setup.

### No-upfront-cost operating rules
- Use free hosting and free development tools where their limits are sufficient.
- Do not buy traffic, credits, subscriptions, domains, or store listings without explicit approval.
- Do not promise guaranteed income, user counts, prizes, or sponsor results.
- Keep gameplay usable without clicking advertisements; never disguise ads as game controls.
- Label sponsorships and affiliate links clearly, and publish only approved, relevant offers.
- Track actual visits, completed rounds, returning players, sponsor enquiries, and money received separately. Views and clicks are not revenue.

## Important limits
- Leaderboard is local-only; no global ranking or anti-cheat backend is included.
- Monetization is intentionally disabled until audience, consent, privacy, and platform requirements are reviewed.
- This branch is a development preview. Do not merge or publish to production until tests and owner review are complete.
