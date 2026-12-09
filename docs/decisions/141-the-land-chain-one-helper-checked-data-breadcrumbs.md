# Decision 141: The land chain: one helper, checked data, breadcrumbs that follow the tree (phase 3 of...

**Decision.** **The land chain: one helper, checked data, breadcrumbs that follow the tree (phase 3 of the hierarchy, owner mandate #140).** (1) `src/lib/hierarchy.js` is the one place that knows county, constituency, ward and place, built from `src/county.js` and the IEBC ward register; `chainFor` returns hrefs to pages that exist only, and flags an unknown ward instead of guessing. (2) `scripts/data-integrity.test.js` checks that every record naming a ward resolves to a county and constituency and that any stored county matches the register; known failures would be listed as exceptions with a TODO (none today). (3) Ward, place and county pages show `Counties / County / Constituency / Ward / Place` through `PageHead`, and `Base` builds the JSON-LD BreadcrumbList from the same chain.

**Why.** Readers always see where a place sits, Kisii and Nyamira are shown the same way, and a bad ward on a new record fails the tests.

[Back to the decisions index](../DECISIONS.md)
