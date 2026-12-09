# Decision 35: Project amount states stay distinct

**Decision.** **Project amount states stay distinct** (25 Oct 2026). Numeric zero means the source reported KSh 0; `null`/missing means no amount is available. Ward project totals are calculated from their component budget lines and remain unavailable if any line amount is unavailable. Charts do not draw unknown amounts as zero. Project CSV v2 includes `amount_status` (`reported_zero`, `reported_amount`, `unavailable`); v1 remains unchanged.

**Why.** A missing value must not lower a ward's total or look like a reported zero.

[Back to the decisions index](../DECISIONS.md)
