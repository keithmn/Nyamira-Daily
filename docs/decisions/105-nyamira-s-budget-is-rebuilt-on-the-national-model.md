# Decision 105: Nyamira's budget is rebuilt on the national model

**Decision.** **Nyamira's budget is rebuilt on the national model** (4 Nov 2026, owner: "approved"; plan in `docs/county-budget/SITEMAP.md`). The county's money figures move into a registry of their own, `data/county/nyamira/`, in the national shape and checked by `@kbe/engine`; figures the national registry already holds for all 47 counties are read from `data/national/`, never copied. The money section grows under `/data/money/` into a year page, the 24 departments by vote code, their programmes, revenue, this year's spending and the twelve-year history. The engine's stages are used as they are, with county wording (the Fiscal Strategy Paper shows as "Fiscal strategy" under `bps`). Nyamira keeps its own look and its short Kiswahili summaries; the national components it needs move into `packages/engine` with Nyamira's tokens. FY2025/26 leads until the county publishes FY2026/27. Phases C1 data, C2 pages, C3 history, C4 hardening, one branch each.

**Why.** The Money page was a year behind its sibling and could not be drilled into. One registry and one set of rules means a figure is checked once and shows the same everywhere.

[Back to the decisions index](../DECISIONS.md)
