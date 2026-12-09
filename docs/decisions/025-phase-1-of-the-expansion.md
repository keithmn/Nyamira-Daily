# Decision 25: Phase 1 of the expansion

**Decision.** **Phase 1 of the expansion** (24 Oct 2026, `docs/EXPANSION_SPEC.md`). (a) **Seven sections:** Today · Wards · Data · Take part · Stories · Government · Learn; the Constitution pages move under Learn (addresses unchanged) so the bar fits one row on phones. (b) **Red on maps means emergency only:** question pings are white (the current one green), health points teal, market points brown; alert levels use shapes as well as colours (red triangle, amber square, blue circle; dashed outline = approximate place). Off the map red still marks gaps in charts, the NY Watch dot and the On air strip; deadlines are Ink. (c) **Content collections** (`src/content/`) for text anyone can add; `draft: true` entries (the EXAMPLE ones) are left out unless built with `ND_DRAFTS=1`. (d) **Machine-readable outputs and embeds** built with the site. (e) **QR codes** for ward sheets are generated at build time with the `qrcode` package (no code reaches readers).

**Why.** Keeps red meaningful where it matters most (a red mark on a map must mean danger), keeps the site static and light, and lets non-developers publish.

[Back to the decisions index](../DECISIONS.md)
