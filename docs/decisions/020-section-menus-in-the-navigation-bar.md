# Decision 20: Section menus in the navigation bar

**Decision.** **Section menus in the navigation bar** (24 Oct 2026). Each of the six sections opens a menu, under the bar and over the page, listing everything in it: the section's own page first, then its pages, with nested pages indented (The Assembly's five pages; all 20 wards under their sub-counties). The current page is a green pill. Tap or click to open (no hover menus); Escape or tapping elsewhere closes. Without JavaScript the sections are plain links. Defined once in `src/nav.js`. A secondary bar was tried first and replaced.

**Why.** The site has over 30 content pages; with one plain bar most were two taps away and Opportunities was linked only from the home page. Menus reach every page in two taps without making the header taller (a second bar made it 237px on phones; now 188px). Hover menus don't work on touch screens.

[Back to the decisions index](../DECISIONS.md)
