# Decision 90: How documents with no clean text are double-entered

**Decision.** **How documents with no clean text are double-entered** (2 Nov 2026, Claude Code; approved by the owner 3 Nov 2026; applies build brief 4.3). Where a scan has one machine-read text layer, the second reading is a second `pdftotext` mode, and every disagreement is resolved from the page image with its reason in `corrections.csv`. Where a table has no text at all, it is typed from the picture and proved against its own columns and against other documents. Both stay on `data-src/national/person-checks.csv` until a person has checked them. County figures of all stages share the grouping `county-allocation`, so one county can be followed through the stages; `stageChange` shows different money units side by side but works out no change between them.

**Why.** Two readings of one text layer catch parser mistakes, not a misread they share; the Act's own arithmetic to the shilling catches those. A person typing 480 rows twice would add little to that, but the rows only a machine or Claude Code has read still need a person's eye. A rounded figure minus an exact one is mostly rounding, so it is not shown as a change.

[Back to the decisions index](../DECISIONS.md)
