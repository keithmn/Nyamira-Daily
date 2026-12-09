# Decision 37: Opportunity availability is calculated consistently in Nairobi time

**Decision.** **Opportunity availability is calculated consistently in Nairobi time** (25 Oct 2026). A stated EAT deadline is the closing instant; a date with no time closes at 23:59:59 EAT. Explicit closed/cancelled states remain distinct. An open source item with a missing or unparseable deadline is `deadline_unknown`, never open. Page counts, search entries and JSON availability use the shared helper; static pages disclose build time.

**Why.** A stale badge or count must not imply that an opportunity is still open.

[Back to the decisions index](../DECISIONS.md)
