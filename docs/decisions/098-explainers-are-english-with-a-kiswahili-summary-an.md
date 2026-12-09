# Decision 98: Explainers are English with a Kiswahili summary, and use only loaded figures and law

**Decision.** **Explainers are English with a Kiswahili summary, and use only loaded figures and law** (3 Nov 2026, Claude Code; approved by the owner 3 Nov 2026, and an editor still reads the explainers; applies #87 and build brief 5.11). Ten explainers live in `apps/national/src/lib/learn.js`. Every number in them comes from the registry at build time, and every legal date from the PFM Act text already read. Each has a key figure card, two self-check questions in `<details>`, which need no JavaScript, and a Kiswahili summary. On `/sw/` pages the summary comes first and the English text is marked `lang="en"`. The brief's explainer on audit opinions is replaced by own-source revenue until the Auditor-General's reports are loaded.

**Why.** Prose that quotes a figure by hand goes stale at the next release; one that reads the registry cannot. An explainer on audit opinions with no audit report behind it would be the only page without a source.

[Back to the decisions index](../DECISIONS.md)
