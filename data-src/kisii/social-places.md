# Kisii: social indicators, sub-locations and towns (KNBS 2019)

Sources
- KNBS 2019 KPHC Volume IV (socio-economic characteristics). PDF: knbs.or.ke, 2019-Kenya-population-and-Housing-Census-Volume-4 (4.95 MB, downloaded 9 Dec 2026).
- KNBS 2019 KPHC Volume II, Table 2.4 (population by administrative units, sub-locations). PDF: 2019-...-Volume-2 (3.9 MB, downloaded 9 Dec 2026).
- The same URLs are recorded in src/data/census-social.json and src/data/sublocations.json.

Filled
- Seven Volume IV tables for Kisii, matching the Nyamira tables: 2.15 drinking water (printed p.309), 2.16 human waste (p.316), 2.18 cooking fuel (p.337), 2.19 lighting (p.348; Nyamira's file gives p.349, check), 2.26 disability (p.404), 2.32 mobile phone (p.431), 2.33 internet and computer (p.441). Each has a Kisii county row and eleven census sub-county rows. Column counts match the Nyamira columns for all seven.
- Spot check: Table 2.32, Kisii county row (1,179,067; 561,241; 617,793; 516,635; 43.8; 240,834; 42.9; 275,786; 44.6) matches the PDF text line 24896 exactly.
- Volume II Table 2.4 leaf rows for the Kisii block: 245 sub-locations (values: total, male, female, households, conventional households, group quarters, land area, density; as printed).

Gaps and checks
- Sub-locations: the leaf-row rule gives 109 rows for Nyamira against 113 in src/data/sublocations.json, so the Kisii list is approximate until each row is checked against the printed page.
- Lighting table: Kisii rows print on p.348; Nyamira's file lists p.349. Check which is right before publishing.
- Census sub-counties: KNBS reports eleven Kisii sub-counties, not the nine constituencies. The mapping must be taken from the CIDP, as for Nyamira.
- Towns: none added. Nyamira's towns are from OpenStreetMap, not KNBS. Add a Kisii town only from a KNBS urban-centre table.
- Ward-level population is not published by KNBS for either county.
- Values are as extracted from the PDF text; each table still needs a hand check against the printed page.
