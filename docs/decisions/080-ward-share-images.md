# Decision 80: Ward share images

**Decision.** **Ward share images** (31 Oct 2026). Each ward page uses its own 1200×630 preview, `public/brand/share/ward-<slug>.png`, made by `scripts/build-share-cards.mjs` (Playwright, run by hand; PNGs committed, about 25 KB each): ward and constituency, the FY2025/26 ward projects budget with its label and source, and, where budget lines are printed as KSh 0, that caveat on the card. The brand logo is used unchanged.

**Why.** WhatsApp is where readers share; a ward's own figure travels further than the default card.

[Back to the decisions index](../DECISIONS.md)
