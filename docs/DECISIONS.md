# Decisions log

Why the site is built the way it is. Add new decisions at the bottom with a date. If you want to reverse one, discuss it first.

Each decision is its own short record in [`docs/decisions/`](decisions/), named `NNN-title.md`. To add one, create the next record there and add its row at the bottom of this table. The wording of a decision is never edited when records are reorganised; the split of the original single table was done by `scripts/split-decisions.mjs` and is verified by a test that re-joins the records to the original (hash in `docs/decisions/_manifest.json`).

| # | Decision | Record |
|---|---|---|
| 1 | Static site with Astro 5 | [001](decisions/001-static-site-with-astro-5.md) |
| 2 | System fonts, no web fonts, minimal JavaScript | [002](decisions/002-system-fonts-no-web-fonts-minimal-javascript.md) |
| 3 | Two-layer pages | [003](decisions/003-two-layer-pages.md) |
| 4 | Evidence labels | [004](decisions/004-evidence-labels.md) |
| 5 | Informational, not news-heavy | [005](decisions/005-informational-not-news-heavy.md) |
| 6 | Maps as inline SVG generated at build time | [006](decisions/006-maps-as-inline-svg-generated-at-build-time.md) |
| 7 | Ward pages and a site-wide ward filter, both | [007](decisions/007-ward-pages-and-a-site-wide-ward-filter-both.md) |
| 8 | Ward receipt | [008](decisions/008-ward-receipt.md) |
| 9 | No "Coming soon" boxes | [009](decisions/009-no-coming-soon-boxes.md) |
| 10 | Tables become stacked cards on phones | [010](decisions/010-tables-become-stacked-cards-on-phones.md) |
| 11 | Share and Print at the bottom of pages | [011](decisions/011-share-and-print-at-the-bottom-of-pages.md) |
| 12 | "Tell us" and "Get updates" hidden until a contact channel exists | [012](decisions/012-tell-us-and-get-updates-hidden-until-a-contact-cha.md) |
| 13 | Language policy | [013](decisions/013-language-policy.md) |
| 14 | Questions, not accusations | [014](decisions/014-questions-not-accusations.md) |
| 15 | Charts drawn at build time | [015](decisions/015-charts-drawn-at-build-time.md) |
| 16 | No regex literals in `.astro` frontmatter of pages that use `getStaticPaths` | [016](decisions/016-no-regex-literals-in-astro-frontmatter-of-pages-th.md) |
| 17 | Dark mode supported | [017](decisions/017-dark-mode-supported.md) |
| 18 | Brand kit v1 applied | [018](decisions/018-brand-kit-v1-applied.md) |
| 19 | Original typography decision (24 Oct 2026; heading font superseded by #46) | [019](decisions/019-original-typography-decision-24-oct-2026-heading-f.md) |
| 20 | Section menus in the navigation bar | [020](decisions/020-section-menus-in-the-navigation-bar.md) |
| 21 | Colour pass: Signal Green leads | [021](decisions/021-colour-pass-signal-green-leads.md) |
| 22 | Atlas redesign | [022](decisions/022-atlas-redesign.md) |
| 23 | Record Red as a secondary colour, with two meanings only | [023](decisions/023-record-red-as-a-secondary-colour-with-two-meanings.md) |
| 24 | Colour roles and infographics | [024](decisions/024-colour-roles-and-infographics.md) |
| 25 | Phase 1 of the expansion | [025](decisions/025-phase-1-of-the-expansion.md) |
| 26 | Phase 2: community reporting front ends | [026](decisions/026-phase-2-community-reporting-front-ends.md) |
| 27 | Phase 3 datasets | [027](decisions/027-phase-3-datasets.md) |
| 28 | Phase 4 tools | [028](decisions/028-phase-4-tools.md) |
| 29 | Audit findings and Have your say | [029](decisions/029-audit-findings-and-have-your-say.md) |
| 30 | Sectors, toggles, constituencies and the Highlands palette | [030](decisions/030-sectors-toggles-constituencies-and-the-highlands-p.md) |
| 31 | Highlands colour on every page | [031](decisions/031-highlands-colour-on-every-page.md) |
| 32 | Highlands, medium intensity | [032](decisions/032-highlands-medium-intensity.md) |
| 33 | Project progress summaries use reviewed IDs and dated physical-progress observations | [033](decisions/033-project-progress-summaries-use-reviewed-ids-and-da.md) |
| 34 | Project IDs persist; aliases require reviewed evidence | [034](decisions/034-project-ids-persist-aliases-require-reviewed-evide.md) |
| 35 | Project amount states stay distinct | [035](decisions/035-project-amount-states-stay-distinct.md) |
| 36 | Financial comparisons require like-for-like measures | [036](decisions/036-financial-comparisons-require-like-for-like-measur.md) |
| 37 | Opportunity availability is calculated consistently in Nairobi time | [037](decisions/037-opportunity-availability-is-calculated-consistentl.md) |
| 38 | Publication filtering is centralized | [038](decisions/038-publication-filtering-is-centralized.md) |
| 39 | Do not infer a live broadcast from the clock | [039](decisions/039-do-not-infer-a-live-broadcast-from-the-clock.md) |
| 40 | Alerts record check time and version banner dismissals | [040](decisions/040-alerts-record-check-time-and-version-banner-dismis.md) |
| 41 | Community observations require an explicit answer and preserve uncertainty | [041](decisions/041-community-observations-require-an-explicit-answer.md) |
| 42 | Evidence labels can carry claim-level provenance | [042](decisions/042-evidence-labels-can-carry-claim-level-provenance.md) |
| 43 | Public builds fail closed on missing or placeholder domains | [043](decisions/043-public-builds-fail-closed-on-missing-or-placeholde.md) |
| 44 | Corrections use a private review database and static public pages | [044](decisions/044-corrections-use-a-private-review-database-and-stat.md) |
| 45 | Initial graphics surface (26 Oct 2026; later revised by #48) | [045](decisions/045-initial-graphics-surface-26-oct-2026-later-revised.md) |
| 46 | Varela Round headings | [046](decisions/046-varela-round-headings.md) |
| 47 | Facility profiles are the reviewed canonical record | [047](decisions/047-facility-profiles-are-the-reviewed-canonical-recor.md) |
| 48 | Icy glass surfaces | [048](decisions/048-icy-glass-surfaces.md) |
| 49 | Facility observations use a separate workflow in the existing review service | [049](decisions/049-facility-observations-use-a-separate-workflow-in-t.md) |
| 50 | Facility records have one normalized source of truth | [050](decisions/050-facility-records-have-one-normalized-source-of-tru.md) |
| 51 | Facility profiles use stable-ID URLs | [051](decisions/051-facility-profiles-use-stable-id-urls.md) |
| 52 | Facility profile links and machine-readable records are additive | [052](decisions/052-facility-profile-links-and-machine-readable-record.md) |
| 53 | Facility observations use reviewed descriptive capability labels | [053](decisions/053-facility-observations-use-reviewed-descriptive-cap.md) |
| 54 | Facility reports: one capability per report; editors write the public record | [054](decisions/054-facility-reports-one-capability-per-report-editors.md) |
| 55 | Facelift: glowing numbers, our own icons, heading marks, photo cards and purpose maps | [055](decisions/055-facelift-glowing-numbers-our-own-icons-heading-mar.md) |
| 56 | Glass and colour on every page; numbers in Varela Round | [056](decisions/056-glass-and-colour-on-every-page-numbers-in-varela-r.md) |
| 57 | Roads are facilities, built from the county's own records | [057](decisions/057-roads-are-facilities-built-from-the-county-s-own-r.md) |
| 58 | Stories becomes Community | [058](decisions/058-stories-becomes-community.md) |
| 59 | Road condition reports: one grade plus the reporter's own checks | [059](decisions/059-road-condition-reports-one-grade-plus-the-reporter.md) |
| 60 | Navigation: a glass bar, mega menus on desktop, a hamburger sheet on phones, and a seco... | [060](decisions/060-navigation-a-glass-bar-mega-menus-on-desktop-a-ham.md) |
| 61 | Pigment, neon edges and sheen on every page; titles and big numbers trimmed about 30% | [061](decisions/061-pigment-neon-edges-and-sheen-on-every-page-titles.md) |
| 62 | Towns on the maps; About replaces the header's ward picker | [062](decisions/062-towns-on-the-maps-about-replaces-the-header-s-ward.md) |
| 63 | Media and minimal news inside Today | [063](decisions/063-media-and-minimal-news-inside-today.md) |
| 64 | Clans as groups; family lineages only after a data-protection plan | [064](decisions/064-clans-as-groups-family-lineages-only-after-a-data.md) |
| 65 | Cultural knowledge is a consent-based archive | [065](decisions/065-cultural-knowledge-is-a-consent-based-archive.md) |
| 66 | Full-width home map with a floating card | [066](decisions/066-full-width-home-map-with-a-floating-card.md) |
| 67 | Footer as an atlas index | [067](decisions/067-footer-as-an-atlas-index.md) |
| 68 | Minimal footer with socials | [068](decisions/068-minimal-footer-with-socials.md) |
| 69 | Calm pages and a finance-style chart kit | [069](decisions/069-calm-pages-and-a-finance-style-chart-kit.md) |
| 70 | Illustrations, including AI-generated ones | [070](decisions/070-illustrations-including-ai-generated-ones.md) |
| 71 | Project tracker | [071](decisions/071-project-tracker.md) |
| 72 | Budget, contract and progress on one page | [072](decisions/072-budget-contract-and-progress-on-one-page.md) |
| 73 | Who runs us: incubated by Underdogs Rising, with a spin-out commitment | [073](decisions/073-who-runs-us-incubated-by-underdogs-rising-with-a-s.md) |
| 74 | County kit | [074](decisions/074-county-kit.md) |
| 75 | "Constituency", not "sub-county" | [075](decisions/075-constituency-not-sub-county.md) |
| 76 | Impact log | [076](decisions/076-impact-log.md) |
| 77 | Election-period switch | [077](decisions/077-election-period-switch.md) |
| 78 | Facts export and language groundwork | [078](decisions/078-facts-export-and-language-groundwork.md) |
| 79 | NY Watch is the founder's data review podcast | [079](decisions/079-ny-watch-is-the-founder-s-data-review-podcast.md) |
| 80 | Ward share images | [080](decisions/080-ward-share-images.md) |
| 81 | NG-CDF list split by constituency; stylesheet left as one file | [081](decisions/081-ng-cdf-list-split-by-constituency-stylesheet-left.md) |
| 82 | Kenya Budget Explained: which plan governs | [082](decisions/082-kenya-budget-explained-which-plan-governs.md) |
| 83 | The national product is its own Astro app in this repo | [083](decisions/083-the-national-product-is-its-own-astro-app-in-this.md) |
| 84 | Rank each measure, never an overall score | [084](decisions/084-rank-each-measure-never-an-overall-score.md) |
| 85 | Move to Astro 7, on its own branch, before new pages are built | [085](decisions/085-move-to-astro-7-on-its-own-branch-before-new-pages.md) |
| 86 | Years at launch | [086](decisions/086-years-at-launch.md) |
| 87 | Kiswahili at launch | [087](decisions/087-kiswahili-at-launch.md) |
| 88 | National design system approved | [088](decisions/088-national-design-system-approved.md) |
| 89 | National sitemap approved | [089](decisions/089-national-sitemap-approved.md) |
| 90 | How documents with no clean text are double-entered | [090](decisions/090-how-documents-with-no-clean-text-are-double-entere.md) |
| 91 | What the two apps share, and how the national app is tested | [091](decisions/091-what-the-two-apps-share-and-how-the-national-app-i.md) |
| 92 | The app shows less than the specimen where a figure has no document behind it | [092](decisions/092-the-app-shows-less-than-the-specimen-where-a-figur.md) |
| 93 | Sectors come from the Budget Explainer, and year-on-year change is worked out vote by vote | [093](decisions/093-sectors-come-from-the-budget-explainer-and-year-on.md) |
| 94 | County spending is loaded in Phase 4, ahead of the brief's order | [094](decisions/094-county-spending-is-loaded-in-phase-4-ahead-of-the.md) |
| 95 | Rules checks show the official finding first, then the law | [095](decisions/095-rules-checks-show-the-official-finding-first-then.md) |
| 96 | Projects are read from the vote summaries, and questions are rules, not judgments | [096](decisions/096-projects-are-read-from-the-vote-summaries-and-ques.md) |
| 97 | Programme targets wait for a person | [097](decisions/097-programme-targets-wait-for-a-person.md) |
| 98 | Explainers are English with a Kiswahili summary, and use only loaded figures and law | [098](decisions/098-explainers-are-english-with-a-kiswahili-summary-an.md) |
| 99 | Infographics are photographed from HTML cards and committed, with a release check | [099](decisions/099-infographics-are-photographed-from-html-cards-and.md) |
| 100 | Have your say lists no hearing without an official notice, and the memorandum builder k... | [100](decisions/100-have-your-say-lists-no-hearing-without-an-official.md) |
| 101 | Corrections are listed, and reporting opens when a contact exists | [101](decisions/101-corrections-are-listed-and-reporting-opens-when-a.md) |
| 102 | National corrections reuse the main site's service | [102](decisions/102-national-corrections-reuse-the-main-site-s-service.md) |
| 103 | Official notices are loaded from the Treasury's site, and an announced date comes befor... | [103](decisions/103-official-notices-are-loaded-from-the-treasury-s-si.md) |
| 104 | `/track/` reads the Treasury's quarterly review now, and the monthly Gazette statements... | [104](decisions/104-track-reads-the-treasury-s-quarterly-review-now-an.md) |
| 105 | Nyamira's budget is rebuilt on the national model | [105](decisions/105-nyamira-s-budget-is-rebuilt-on-the-national-model.md) |
| 106 | How the county registry reads Nyamira's documents | [106](decisions/106-how-the-county-registry-reads-nyamira-s-documents.md) |
| 107 | County budget pages use the main site's own components, and the whole site reads the co... | [107](decisions/107-county-budget-pages-use-the-main-site-s-own-compon.md) |
| 108 | County history compares printed estimates with printed estimates, and never a combined... | [108](decisions/108-county-history-compares-printed-estimates-with-pri.md) |
| 109 | The budget simulator and site search read the county registry; the two old money files... | [109](decisions/109-the-budget-simulator-and-site-search-read-the-coun.md) |
| 110 | Refocus on the map and the money | [110](decisions/110-refocus-on-the-map-and-the-money.md) |
| 111 | The look: Signal Green and charcoal, one theme | [111](decisions/111-the-look-signal-green-and-charcoal-one-theme.md) |
| 112 | Five sections; the cut pages redirect | [112](decisions/112-five-sections-the-cut-pages-redirect.md) |
| 113 | New addresses, one topic component, a compact home page | [113](decisions/113-new-addresses-one-topic-component-a-compact-home-p.md) |
| 114 | One place model, static and living data | [114](decisions/114-one-place-model-static-and-living-data.md) |
| 115 | Living data: three Kobo forms, one Google Sheet, one sync | [115](decisions/115-living-data-three-kobo-forms-one-google-sheet-one.md) |
| 116 | Money: one contracts page, the Nyamira economy, the Assembly's money laws | [116](decisions/116-money-one-contracts-page-the-nyamira-economy-the-a.md) |
| 117 | Watch: one list of videos, each tied to its places and figures | [117](decisions/117-watch-one-list-of-videos-each-tied-to-its-places-a.md) |
| 118 | Cleanup after the refocus | [118](decisions/118-cleanup-after-the-refocus.md) |
| 119 | Section navigation: a switcher and a side list; Administration under About | [119](decisions/119-section-navigation-a-switcher-and-a-side-list-admi.md) |
| 120 | Footer: social accounts and the copyright line only | [120](decisions/120-footer-social-accounts-and-the-copyright-line-only.md) |
| 121 | UX round 1: plain header links, plain page heads, the summary home page | [121](decisions/121-ux-round-1-plain-header-links-plain-page-heads-the.md) |
| 122 | Overhaul 2: About rebuilt, Contact, Careers, Partners, About Nyamira County, Community | [122](decisions/122-overhaul-2-about-rebuilt-contact-careers-partners.md) |
| 123 | A shorter home map that moves in on the reader's ward | [123](decisions/123-a-shorter-home-map-that-moves-in-on-the-reader-s-w.md) |
| 124 | Map is renamed Places, and Home joins the menu | [124](decisions/124-map-is-renamed-places-and-home-joins-the-menu.md) |
| 125 | The publisher is not named on the site for now | [125](decisions/125-the-publisher-is-not-named-on-the-site-for-now.md) |
| 126 | Gusii Daily gets one page; Nyamira County keeps its section | [126](decisions/126-gusii-daily-gets-one-page-nyamira-county-keeps-its.md) |
| 127 | Seven folds: fewer pages, grouped by what the reader is looking for | [127](decisions/127-seven-folds-fewer-pages-grouped-by-what-the-reader.md) |
| 128 | Five more blocks on the home page, and the side list on every section page | [128](decisions/128-five-more-blocks-on-the-home-page-and-the-side-lis.md) |
| 130 | Expansion build: seven tools and four new content collections | [130](decisions/130-expansion-build-seven-tools-and-four-new-content-c.md) |
| 131 | Data architecture improvements | [131](decisions/131-data-architecture-improvements.md) |
| 129 | Ekegusii language documentation and AI digitization framework | [129](decisions/129-ekegusii-language-documentation-and-ai-digitizatio.md) |
| 132 | Rebrand to Gusii Daily; Gusii language and culture lead the site | [132](decisions/132-rebrand-to-gusii-daily-gusii-language-and-culture.md) |
| 133 | Gusii Daily brand kit | [133](decisions/133-gusii-daily-brand-kit.md) |
| 134 | Multi-county schema: the Gusii ward register and Kisii County | [134](decisions/134-multi-county-schema-the-gusii-ward-register-and-ki.md) |
| 135 | Dark mode returns, with a reader's toggle | [135](decisions/135-dark-mode-returns-with-a-reader-s-toggle.md) |
| 136 | Database sanity and computed copy | [136](decisions/136-database-sanity-and-computed-copy.md) |
| 137 | Navigation v2, the Contribute button, and the brand brief brought up to date | [137](decisions/137-navigation-v2-the-contribute-button-and-the-brand.md) |
| 138 | Civic and community tools: the assembly watcher, YouTube publishing packs, the public p... | [138](decisions/138-civic-and-community-tools-the-assembly-watcher-you.md) |
| 139 | Brand v5; dark mode removed; Seed Brown surfaces | [139](decisions/139-brand-v5-dark-mode-removed-seed-brown-surfaces.md) |
| 140 | Lean footer and the Counties hub (phase 1 of the hierarchy clean-up, owner 28 Nov 2026) | [140](decisions/140-lean-footer-and-the-counties-hub-phase-1-of-the-hi.md) |
| 141 | The land chain: one helper, checked data, breadcrumbs that follow the tree (phase 3 of... | [141](decisions/141-the-land-chain-one-helper-checked-data-breadcrumbs.md) |
| 143 | Licensing and wording fix | [143](decisions/143-licensing-and-wording-fix.md) |
| 144 | Domain registry and vocabulary check | [144](decisions/144-domain-registry-and-vocabulary-check.md) |
| 146 | Clean addresses and permanent redirects | [146](decisions/146-clean-addresses-and-permanent-redirects.md) |
| 145 | Navigation: four sections, green header, secondary menus from the brief | [145](decisions/145-navigation-four-sections-green-header-secondary-me.md) |
| 147 | Map hero M0 and M1 | [147](decisions/147-map-hero-m0-and-m1.md) |
| 148 | Public Corrections page and "Report a wrong figure" | [148](decisions/148-public-corrections-page-and-report-a-wrong-figure.md) |
| 149 | Copy rewrite of existing pages | [149](decisions/149-copy-rewrite-of-existing-pages.md) |
| 150 | Environment and climate (domain 7), National government, Elections, and Alerts moved | [150](decisions/150-environment-and-climate-domain-7-national-governme.md) |
| 152 | People-tree framework and History shell | [152](decisions/152-people-tree-framework-and-history-shell.md) |
| 151 | Map phase M2: shaded maps (choropleths), place shapes by type, and the Population page | [151](decisions/151-map-phase-m2-shaded-maps-choropleths-place-shapes.md) |
| 154 | Learn Ekegusii and Land and nature frameworks | [154](decisions/154-learn-ekegusii-and-land-and-nature-frameworks.md) |
| 153 | Map phase M3: place profiles and photos from Kobo | [153](decisions/153-map-phase-m3-place-profiles-and-photos-from-kobo.md) |
| 155 | Economy layers and Prices (map phase M4) | [155](decisions/155-economy-layers-and-prices-map-phase-m4.md) |
| 156 | Calendar layer: Home block and page | [156](decisions/156-calendar-layer-home-block-and-page.md) |
| 157 | Team processes for the brief: review routes, the post-launch menu check, the Contribute... | [157](decisions/157-team-processes-for-the-brief-review-routes-the-pos.md) |
| 159 | Kisii places and three sync fixes | [159](decisions/159-kisii-places-and-three-sync-fixes.md) |
| 158 | Field pilot pack and Knowledge Council pack | [158](decisions/158-field-pilot-pack-and-knowledge-council-pack.md) |
| 160 | Constituency pages, a layer switch on the map page, share images from place photos | [160](decisions/160-constituency-pages-a-layer-switch-on-the-map-page.md) |
| 161 | Parity pages: Kisii money, offices for both counties, Kisii Health and Schools, hubs | [161](decisions/161-parity-pages-kisii-money-offices-for-both-counties.md) |
| 162 | County parity on general pages | [162](decisions/162-county-parity-on-general-pages.md) |
| 163 | Text-share consent becomes layered (v2); v1 retired | [163](decisions/163-text-share-consent-becomes-layered-v2-v1-retired.md) |
| 164 | Ekegusii fieldwork forms through the Kobo API, the language review queue and the source... | [164](decisions/164-ekegusii-fieldwork-forms-through-the-kobo-api-the.md) |
| 165 | Hyman & Nyamwaro (2023) as a published-source training layer | [165](decisions/165-hyman-nyamwaro-2023-as-a-published-source-training.md) |
| 166 | Speaking-prompt cells and the free-sentences tense and tone fields | [166](decisions/166-speaking-prompt-cells-and-the-free-sentences-tense.md) |
| 167 | Sustaining the work: review queue, consent withdrawal, visit sync, gap report, place sp... | [167](decisions/167-sustaining-the-work-review-queue-consent-withdrawa.md) |
| 168 | Approved coordinates are applied by a reviewed step | [168](decisions/168-approved-coordinates-are-applied-by-a-reviewed-ste.md) |
| 169 | Coordinate review, place links, place profiles and the full verb table | [169](decisions/169-coordinate-review-place-links-place-profiles-and-t.md) |
