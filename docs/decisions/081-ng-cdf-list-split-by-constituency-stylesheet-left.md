# Decision 81: NG-CDF list split by constituency; stylesheet left as one file

**Decision.** **NG-CDF list split by constituency; stylesheet left as one file** (1 Nov 2026). `/tracker/ng-cdf/` now shows the four constituencies, each linking to its own list at `/tracker/ng-cdf/<constituency>/` (the single list of 1,131 records was a 616 KB page). Old `?const=` links redirect; ward and constituency pages link straight to the constituency list. The shared stylesheet was measured at about 20 KB compressed (97 KB raw) and is cached after the first page, so it stays one file: pruning it would risk breaking classes added by scripts for little gain.

**Why.** Phones load only the constituency the reader wants, without a risky style rewrite.

[Back to the decisions index](../DECISIONS.md)
