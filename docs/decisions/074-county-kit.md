# Decision 74: County kit

**Decision.** **County kit** (31 Oct 2026, owner: plan for a Kisii edition). County names, constituencies, languages and the publisher are in `src/county.js`; new code reads them from there (footer, About, trust pages, nav constituencies). About 100 older page, component and helper files still have "Nyamira" written in (233 places, 31 Oct 2026); move them over when they are next touched, then the data in `src/data/`.

**Why.** A second county becomes mostly data work, not a rebuild.

[Back to the decisions index](../DECISIONS.md)
