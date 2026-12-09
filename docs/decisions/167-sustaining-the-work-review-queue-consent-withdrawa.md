# Decision 167: Sustaining the work: review queue, consent withdrawal, visit sync, gap report, place sp...

**Decision.** **Sustaining the work: review queue, consent withdrawal, visit sync, gap report, place spine, releases, monitoring and a runbook** (9 Dec 2026). (1) One review queue (scripts/review/queue.mjs) for speaker submissions, field visits and manual items; decisions record the reviewer and date. (2) Consent withdrawal by contributor code (scripts/consent/withdraw.mjs): dry run first, then removes submissions, marks content withdrawn and logs only the code, the date and the counts. (3) Visits become dated events on each place (scripts/fieldwork/visit-sync.mjs), never overwriting a facility record, and are queued for review. (4) A generated gap report (scripts/check/gaps.mjs), a place spine (scripts/places/spine.mjs), versioned open-data releases with checksums (scripts/release/snapshot.mjs), Kobo submission counts (scripts/monitor/kobo-counts.mjs), and docs/RUNBOOK.md for the team. Partnerships and funding are kept in the runbook, not in code.

**Why.** The work has to continue with other people: decisions, withdrawals and visits need one route each, and gaps must be visible without reading code.

[Back to the decisions index](../DECISIONS.md)
