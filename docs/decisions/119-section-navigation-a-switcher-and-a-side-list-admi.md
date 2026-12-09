# Decision 119: Section navigation: a switcher and a side list; Administration under About

**Decision.** **Section navigation: a switcher and a side list; Administration under About** (16 Nov 2026, owner chose option B from the navigation review on the design canvas). The secondary tab bar (`SectionTabs.astro`, ten identical pills that ran off the screen) is gone. `SectionNav.astro` adds a "Money · Budget 2025/26 ▾" switcher at the top of every section page that opens the section's pages in named groups (a bottom sheet on phones, a drop-down on wider screens; a `<details>`, so it works without JavaScript), and, from 1,180 px, the same groups in a sticky side list beside the content, where the switcher hides. Groups live in `src/nav.js` (`group` on each page, `groups` for their order; `groupsOf()`); Money: This year, Over time, Follow it. The Map section sets `rail: false` so the maps keep the full width. Administration leaves the main menu (four sections: Map, Money, Watch, About): "Who holds each seat" and "What the county must do" keep their addresses and sit under About in a Reference group.

**Why.** Fewer layers before the content, pages grouped by the question they answer, and the seat list treated as reference data rather than a section.

[Back to the decisions index](../DECISIONS.md)
