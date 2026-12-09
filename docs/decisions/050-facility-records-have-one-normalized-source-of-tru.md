# Decision 50: Facility records have one normalized source of truth

**Decision.** **Facility records have one normalized source of truth** (27 Oct 2026). `src/data/facilities.json` holds facility details under the existing IDs; `wards.json` holds ward metadata and references those IDs. The shared resolver derives the ward service lists and category counts from the registry, so those values are not maintained twice. Existing source references, evidence notes and candidate coordinates are retained, but coordinates are not promoted to map points without review. Missing owner and level values are explicit `null`; no dates or capabilities are inferred. The existing v1 facility CSV is generated from the registry with its current columns.

**Why.** A single ID-based registry supports profile pages and future cross-dataset links without changing existing IDs, duplicating facility facts or guessing location/capability evidence.

[Back to the decisions index](../DECISIONS.md)
