# Decision 53: Facility observations use reviewed descriptive capability labels

**Decision.** **Facility observations use reviewed descriptive capability labels** (26 Oct 2026, owner-approved). An observation is scoped to its facility's existing category and uses a descriptive capability label rather than an invented controlled vocabulary. Each published record requires a stable observation ID, status (`reported-available`, `reported-unavailable`, or `unknown`), observation date, source/reference, evidence label, scope, UTC review timestamp and UTC publication timestamp. Keep every published record in history. The latest observation date is summarized; different statuses on that same date resolve to `unknown` with a conflict marker. No registry fields are promoted into observations.

**Why.** A flexible evidence model can begin without inventing category taxonomies; strict validation and conservative conflict handling preserve uncertainty and history.

[Back to the decisions index](../DECISIONS.md)
