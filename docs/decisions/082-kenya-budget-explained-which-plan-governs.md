# Decision 82: Kenya Budget Explained: which plan governs

**Decision.** **Kenya Budget Explained: which plan governs** (1 Nov 2026, owner). `national-budget/BUILD_BRIEF.md` is the specification for turning the prototype into a product. Two rules from the owner's brief of the same day sit on top of it: the sitemap and the design system document are approved before any page is built, and each page transfers under 120 KB on first load, excluding fonts. Phases: 0 audit and decisions; 1 sitemap, design document and component list; then the brief's phases in its order, numbered 2 to 7 (data engine, app shell, core journeys, depth, reach, hardening). One branch per phase, `feat/national-phase-<n>`. "Kenya Budget Explained" stays a working name behind one constant, `site.name`.

**Why.** Two briefs disagreed on phase order, page budget and routes. One document now decides, and the build brief is the fuller and later of the two.

[Back to the decisions index](../DECISIONS.md)
