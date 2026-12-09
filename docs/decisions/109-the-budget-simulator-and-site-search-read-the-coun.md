# Decision 109: The budget simulator and site search read the county registry; the two old money files...

**Decision.** **The budget simulator and site search read the county registry; the two old money files wait to be retired** (4 Nov 2026, Claude Code, for the owner to review; phase C4 of #105). The simulator now takes its 24 votes from the registry (`src/lib/budget.js`), and search lists the money pages, all 24 departments and all 78 programmes. No page reads `src/data/money.json` or `src/data/budget-sectors.json` any more; they are kept only because the county check compares them with the registry. Deleting them needs the owner's go-ahead (AGENTS.md). `npm run check:county:pages` checks a build: every department and programme has its page, no money page has a broken internal link, and none sends more than 60 KB of compressed HTML. Small tap targets found on the money pages (breadcrumbs, the "Download these figures (CSV)" link, the history table's source links) belong to shared components; axe passes them under WCAG 2.2, so changing them is left to a site-wide pass.

**Why.** One source for every money figure on the site, and checks that keep it that way after the build.

[Back to the decisions index](../DECISIONS.md)
