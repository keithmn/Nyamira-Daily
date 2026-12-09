# Decision 152: People-tree framework and History shell

**Decision.** **People-tree framework and History shell** (29 Nov 2026; build item 13; brief 5.3). (1) `src/data/people-tree.json` and `src/lib/people-tree.js`: five configurable levels (Abagusii, clan group, clan, lineage or branch, family), the seven clan groups as the sources give them, each cited and marked to confirm, in alphabetical order. Per entry, history, traits, totem and tales fields with `council_status`, `approved_ref` and consent; content renders only when approved with a reference and consent. Validation rejects map, place, size and rank field names. (2) Pages `/gusii/clans/`, `/gusii/clans/<slug>/` (seven, name, citation, confirm note and an empty state only) and `/gusii/history/` (shell and reading list: Mayer 1949, LeVine and LeVine 1966, Ochieng' 1974, not yet read in full); `/gusii/clans/` leaves the planned set; nav, registry and search updated; link from The Abagusii. (3) `docs/PEOPLE_TREE.md`: rules, approval workflow, checklist, open questions. Ekegusii terms (egesaku, abaamate, omochie) appear only as quoted, cited and to confirm.

**Why.** The owner decided that clan groups are shown, not hidden, with no detail until the Knowledge Council approves; the levels are held flexibly because the sources disagree on count, labels and spellings.

[Back to the decisions index](../DECISIONS.md)
