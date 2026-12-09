# Decision 59: Road condition reports: one grade plus the reporter's own checks

**Decision.** **Road condition reports: one grade plus the reporter's own checks** (29 Oct 2026). A report gives one grade (Good, Fair, Poor, Impassable, Not sure) with plain definitions on the form, the date seen, a self-declared source category and up to three optional checks in the reporter's words (Yes, No, Not sure). No official public definitions of the Kenya Roads Board's Good/Fair/Poor scale were found (see `data-src/research-notes/roads.md`), so the definitions are Gusii Daily's own and the owner should review them. Reports have their own tables, switch (`ROAD_INTAKE_ENABLED`, `PUBLIC_ROAD_INTAKE_ENABLED`) and limiter (10 per IP per hour), and reuse the review service's Turnstile, Access, retention and import pattern. Editors set every public field; checks can be reworded or dropped. The newest observation date sets a road's condition; disagreeing grades on that date show as Not sure. A road reported complete but graded Poor or Impassable raises that gap as its first question.

**Why.** The owner chose a grade plus specific checks. A single grade lets readers find poor roads; the checks keep what residents actually saw, in their words.

[Back to the decisions index](../DECISIONS.md)
