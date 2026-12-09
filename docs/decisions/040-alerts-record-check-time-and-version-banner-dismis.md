# Decision 40: Alerts record check time and version banner dismissals

**Decision.** **Alerts record check time and version banner dismissals** (25 Oct 2026). Published alerts require `checkedAt`; lists, detail pages and RSS expose it separately from content `updatedAt`. A banner dismissal key includes alert ID and update timestamp so an updated version can reappear. Stale information is flagged, not auto-resolved.

**Why.** Readers need to know when information was checked; age alone does not prove resolution.

[Back to the decisions index](../DECISIONS.md)
