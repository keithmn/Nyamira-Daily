# Decision 33: Project progress summaries use reviewed IDs and dated physical-progress observations

**Decision.** **Project progress summaries use reviewed IDs and dated physical-progress observations** (25 Oct 2026). Count each `projectId` once, selecting its latest valid observation date. Accept an explicit `observedOn` date or an explicit “as at” date in the legacy period field; never treat a financial year or source publication date as an observation date. Parse only physically labelled progress/completion/implementation percentages or supported completion wording; reject financial, target, procurement and mobilisation values, invalid values and conflicting values. Exclude and disclose projects with undated percentages, same-date conflicts, unsupported progress text or missing IDs. Do not treat expenditure percentages as physical progress, or physical completion as proof a service operates.

**Why.** Row order and display names do not establish project identity or chronology. Unknown evidence stays visible instead of becoming a guessed result.

[Back to the decisions index](../DECISIONS.md)
