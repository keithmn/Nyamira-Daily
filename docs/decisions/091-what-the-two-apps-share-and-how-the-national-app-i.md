# Decision 91: What the two apps share, and how the national app is tested

**Decision.** **What the two apps share, and how the national app is tested** (2 Nov 2026, Claude Code; approved by the owner 3 Nov 2026; applies #83). `EvidenceLabel`, `ChartFrame` and the number formats moved into `packages/engine`, because both apps need them. The main site keeps thin wrappers, so its call sites did not change, and each site passes its own name. The national app's other components are its own, and the rest of the main-site list in `DESIGN.md` moves over when a page needs it. Browser checks use Playwright and axe as pinned dev dependencies, with the Chrome already on the machine, so installing the repo downloads no browser. `/dev/components/` exists only in preview builds. The build writes `_headers` itself and hashes every inline script it finds. Saved visual pictures run on the laptop only, because fonts render differently on other systems.

**Why.** Moving code is the only part of this phase that could harm the live site, so it was kept to three pieces and proved: 2,935 of 2,937 main-site files stayed byte-identical, and the other two differ only in their build time. A policy written by hand would go stale the first time an inline script changed.

[Back to the decisions index](../DECISIONS.md)
