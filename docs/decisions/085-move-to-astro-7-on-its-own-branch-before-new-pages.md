# Decision 85: Move to Astro 7, on its own branch, before new pages are built

**Decision.** **Move to Astro 7, on its own branch, before new pages are built** (1 Nov 2026, owner; replaces the Astro 5 choice in #1; done 2 Nov 2026, Astro 7.4.4, branch `feat/astro-7-upgrade`). `npm audit` reports a critical issue in `astro` whose fix needs the major upgrade, and three files use the affected `define:vars`. The laptop's Node 26 meets Astro 7's requirement, so the reason for #1 no longer applies. The upgrade touches every page, so it gets a full regression check of the existing site and goes ahead of the data engine, because the registry's Zod version comes with Astro.

**Why.** A clean audit is a launch gate for the national product, and the shared components must not be built on a version about to change.

[Back to the decisions index](../DECISIONS.md)
