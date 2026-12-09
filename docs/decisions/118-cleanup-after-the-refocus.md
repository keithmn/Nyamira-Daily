# Decision 118: Cleanup after the refocus

**Decision.** **Cleanup after the refocus** (16 Nov 2026, Claude Code, at the owner's request before R7). Alerts are gone from the site: the collection, its banner, map marks, keys and badges, the map's Alerts view, and the alert code and tests; the map projection helper the town marks use moved to `src/lib/map-projection.js`. The stylesheet lost 163 rules and 11 selector lists for classes no page uses (about 16 KB); page heights at 390 and 1280px are unchanged. New `/administration/duties/`: the Constitution's Fourth Schedule, Part 2, in plain words, marked as summaries with a link to the official text; place pages link to it from "Who is responsible", and the 32 old Constitution addresses redirect to it. `elections.json`, `budget-groups.js`, the NG-CDF helper and the tracker list component are deleted (nothing used them). PROJECT_BRIEF and ROADMAP are rewritten for the new direction, and DATA.md loses the removed datasets and collections and gains the living data. Kept on purpose: `census-social.json` and `sublocations.json`, for population context on ward pages later.

**Why.** The repo should describe the site it builds, and carry no code for features that are gone.

[Back to the decisions index](../DECISIONS.md)
