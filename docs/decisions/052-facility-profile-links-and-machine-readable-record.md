# Decision 52: Facility profile links and machine-readable records are additive

**Decision.** **Facility profile links and machine-readable records are additive** (27 Oct 2026, owner-approved). Link ward service rows, relevant health/education counts and search results to the stable profile URLs. Keep `facilities-v1.csv` and current ward APIs unchanged; add `facilities-v2.csv` with profile URLs and a separate `/api/facilities.json`. The new CSV/API omit candidate coordinates until reviewed. In the JSON API, null source/observation dates and capabilities mean unknown/not recorded, not a negative result.

**Why.** Readers and downstream users can follow stable profile references without breaking the existing export/API contract or presenting unreviewed coordinates as usable locations.

[Back to the decisions index](../DECISIONS.md)
