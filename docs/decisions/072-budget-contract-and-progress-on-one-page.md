# Decision 72: Budget, contract and progress on one page

**Decision.** **Budget, contract and progress on one page** (30 Oct 2026, owner: "reconcile"). `scripts/reconcile-contracts.py` links a County Government contract to the county's own ward project lines (`wardspend.json` project IDs) only when the evidence is strong: same ward and closely matching names with the same amount to the shilling; or very close names, a single ward and the same or next financial year; or, with no ward, near-identical names and the same amount. Pairs that looked close but failed a rule go to `data-src/contracts/reconcile-review.json`; a person confirms or rejects pairs in `reconcile-overrides.json`. Output `data-src/contracts/project-links.json`, read by `build-contracts.py` (fields `projectIds`, `linkBasis`). Record pages show "In the county's budget" with the linked lines and the basis; project pages show "The contract"; `/tracker/` shows how many matched and says that low numbers are mostly a records gap. Duplicate portal postings are shown as published, not merged.

**Why.** A reader sees what was planned, what was awarded, to whom, and what was reported, without us guessing a link.

[Back to the decisions index](../DECISIONS.md)
