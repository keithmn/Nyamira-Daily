# Decision 66: Full-width home map with a floating card

**Decision.** **Full-width home map with a floating card** (29 Oct 2026, owner). The home hero keeps the centred title and ward picker, then runs the county map across the whole page, with the neighbouring counties filling the sides (`neighbours.json` rebuilt with a wider frame). The question card (and the ward card on hover) floats beside the county as a glass widget, joined to the highlighted ward by a thin line, and never covers the county; moving onto it keeps a ward's card open. Phones: the map spans the screen and the card docks under it, overlapping slightly. Without JavaScript the map and card still show, stacked.

**Why.** The map is the site's most characteristic thing; giving it the full width and floating the card over it makes the opening feel like an atlas, not a column of parts.

[Back to the decisions index](../DECISIONS.md)
