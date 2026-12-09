# Decision 99: Infographics are photographed from HTML cards and committed, with a release check

**Decision.** **Infographics are photographed from HTML cards and committed, with a release check** (3 Nov 2026, Claude Code; approved by the owner 3 Nov 2026; applies build brief 5.12 and #80). Each of 62 topics (the budget in 10 numbers, KSh 100, debt, 12 sector groups, 47 counties) has a card page at its exact size, 1080 × 1350 and 1200 × 630, in both languages. `apps/national/e2e/infographics.mjs`, run by hand, photographs them into `public/img/infographics/` and writes a manifest with the data release. The browser checks fail when the manifest's release is older than the registry's, and when a card overflows its frame. The landscape picture is each county and infographic page's link preview.

**Why.** Cloudflare Pages cannot run a browser at build time, so the pictures are made on the laptop, as the main site's share cards are. A picture showing an old release must not ship, and the release date is printed in every picture.

[Back to the decisions index](../DECISIONS.md)
