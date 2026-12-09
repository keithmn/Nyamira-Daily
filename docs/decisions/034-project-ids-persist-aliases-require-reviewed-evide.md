# Decision 34: Project IDs persist; aliases require reviewed evidence

**Decision.** **Project IDs persist; aliases require reviewed evidence** (25 Oct 2026). The ID-generation script preserves existing `projectId` values instead of regenerating them from the current name. New rows with an existing normalized ward/name key reuse that ID; a different key requires an explicit alias entry naming the existing ID plus a reason and source. Keep similar work packages at the same facility distinct unless evidence confirms they are the same project. Never silently migrate existing IDs or public URLs.

**Why.** Names can change and multiple projects can share a facility. Stable IDs preserve links; evidence-backed aliases avoid guessed identity merges.

[Back to the decisions index](../DECISIONS.md)
