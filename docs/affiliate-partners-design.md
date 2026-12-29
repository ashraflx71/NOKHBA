# NOKHBA affiliate partner tools — short design

- Intent: introduce relevant creator and commerce tools to NOKHBA visitors and create a transparent path to qualified affiliate referrals.
- Audience: Arabic-speaking creators and entrepreneurs visiting the existing NOKHBA shopping platform.
- Scope: add a responsive two-card section for Meshy 3D Agent and Shopify; use only the exact ACTIVE tracking links present in the supplied Impact exports; add clear disclosure beside each link and expand the disclosure policy.
- Exclusions: do not embed Japanese PixVerse creatives in the Arabic page; do not claim a free trial, discount, earnings, or guaranteed results; do not publish or merge to the production branch as part of this change.
- Approaches considered: (1) a new landing page (unnecessary duplication); (2) separate cards on the existing homepage (chosen because the homepage already has an AI studio and product sections); (3) generic ad banners (rejected because the CSV exports contain creative names rather than hosted creative assets).
- Design: a navigation link opens an Arabic section with one Meshy card and one Shopify card. Each card contains a factual description, the exported affiliate URL, and a nearby commission disclosure. The disclosure page names both programs and explains that commissions depend on qualified actions under partner terms.
- Verification: Node regression tests assert exact tracking URLs, disclosure text, sponsored-link attributes, and exclusion of unlocalized PixVerse creative; existing quality workflow runs the new test.
- Deployment: prepare a review branch and pull request only; production deployment requires a separate explicit approval after CI and link checks.
