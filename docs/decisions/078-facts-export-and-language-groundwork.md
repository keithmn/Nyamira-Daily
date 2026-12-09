# Decision 78: Facts export and language groundwork

**Decision.** **Facts export and language groundwork** (31 Oct 2026). `/api/facts.json` (`src/lib/facts.js`, tested) lists every published money and ward figure as one row with its period, value, unit, evidence label and source; unknown values have no row. It is the only knowledge base the planned "Ask Gusii Daily" assistant may answer from, quoting the source with each answer. Languages are listed in `src/county.js`: English live, Kiswahili summaries (`lang="sw"`), Ekegusii planned as `lang="guz"` using the same summary-and-switch pattern, with audio first.

**Why.** The assistant can only repeat what the site can prove, and the Ekegusii work has a place to land.

[Back to the decisions index](../DECISIONS.md)
