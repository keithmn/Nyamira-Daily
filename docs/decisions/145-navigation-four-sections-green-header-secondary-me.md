# Decision 145: Navigation: four sections, green header, secondary menus from the brief

**Decision.** **Navigation: four sections, green header, secondary menus from the brief** (29 Nov 2026; owner decision 7, O5, O10, O13; build item 4, navigation half). (1) Main menu Gusii, Counties, Stories, About; no Contribute button; phone tab bar Home, Gusii, Counties, Stories, About. (2) `src/nav.js` carries the secondary navigation of brief 6.3 with the new addresses of 6.10, fixes the eleven problems of 6.4 and names one registry domain per group; `src/nav.test.js` checks it against `nav` in `src/lib/domains.js`. (3) Signal Green header with the black logo, Ink text and icons, an Ink underline for the active section; the tab bar stays on the light surface with the Seed Brown dot. (4) Breadcrumb labels come from the menu (`menuCrumbs`); the land chain is unchanged. (5) Footer row: Gusii, Counties, Stories, About, Contact, Data and licences, Rules and privacy.

**Why.** The brief's evidence (NN/g tab bars, Seed Brown at 1.8 to 1 on green) and the owner's choice of a green bar. `src/nav.js` stays hand-written, not generated, so the registry's old addresses and this tree are tied by a test instead.

[Back to the decisions index](../DECISIONS.md)
