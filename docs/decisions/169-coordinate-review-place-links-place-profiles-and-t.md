# Decision 169: Coordinate review, place links, place profiles and the full verb table

**Decision.** **Coordinate review, place links, place profiles and the full verb table** (9 Dec 2026). (1) scripts/geo/review-coordinates.mjs lists candidate coordinates with map links and records approve or reject with the reviewer id; a candidate outside its ward needs --force and is flagged; scripts/geo/apply-coordinates.mjs writes only approved ones. (2) An optional placeId links language, songs, traditions, material, food, oral-history and heritage entries to a place in the spine; the nature-gated collections (plants, medicine, agriculture, livestock, ecology) never get one, and a test checks both rules. (3) Place profiles (src/data/place-profiles.json, PlaceProfile.astro on facility pages): history, people, demography, economy and social life, each item with a source, date and evidence label, a person only with recorded consent; empty sections say not yet collected. (4) The relative and negative columns of Table A.1 are encoded; rows with fewer than four cells are flagged for a check against the printed table.

**Why.** One place id ties language, knowledge and civic records together, while plants and seeds stay unmapped by design; profiles and the verb table need the same source-and-review discipline as everything else.

[Back to the decisions index](../DECISIONS.md)
