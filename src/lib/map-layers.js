// Map layer registry (decision #147; brief sections 7.4 to 7.7; docs/MAP_HERO.md).
// One row per map layer. MapHero (src/components/map/MapHero.astro) reads a layer from here; a page never invents
// a measure, unit, source or colour. Choropleth layers (money, population) arrive in phase M2 and must be added
// here first, with their source, evidence label and classes. Protected knowledge (medicinal plants, seed sites,
// anything by clan) is never a registry layer.
//
// Colours are brand v5 only (docs/BRAND_BRIEF.md): Signal Green and its kit tints, Green Deep, Ink, Cream.
// src/lib/map-layers.test.js computes every contrast quoted below; change a colour and the test says what broke.

export const colours = {
  cream: '#F4F0EA', // page background
  seedTint: '#F7F2ED', // cards
  ink: '#111111',
  greenSoft: '#E2F8EC', // kit tint
  greenLight: '#8EEBBE', // kit light tint
  signal: '#1FD07A', // Signal Green
  greenDeep: '#0E8F50', // Green Deep
};

// Boundary and point sources, as audited on 29 Nov 2026 (docs/MAP_HERO.md, "M0 licence audit").
export const geometrySources = {
  'gb-ken-adm3': {
    title: 'geoBoundaries gbOpen KEN ADM3 (wards)',
    boundaryId: 'KEN-ADM3-90231094',
    licence: 'CC BY 4.0',
    upstream: 'Kenya County Assembly Boundaries, digitised by Benedict Aboki Omare and George Omare (2017)',
    yearRepresented: 2020,
    url: 'https://www.geoboundaries.org/api/current/gbOpen/KEN/ADM3/',
    checkedOn: '2026-11-29',
  },
  'gb-ken-adm1': {
    title: 'geoBoundaries gbOpen KEN ADM1 (counties)',
    boundaryId: 'KEN-ADM1-32016919',
    licence: 'Public domain (as listed by geoBoundaries)',
    upstream: 'RCMRD GeoPortal, Africa GeoPortal',
    yearRepresented: 2020,
    url: 'https://www.geoboundaries.org/api/current/gbOpen/KEN/ADM1/',
    checkedOn: '2026-11-29',
  },
  osm: {
    title: 'OpenStreetMap named points',
    licence: 'ODbL 1.0',
    upstream: '© OpenStreetMap contributors',
    url: 'https://www.openstreetmap.org/copyright',
    checkedOn: '2026-11-29',
  },
};

// The attribution lines every map carries. OpenStreetMap stays a separately attributed layer.
export const attribution = {
  boundaries: 'Ward boundaries: geoBoundaries (CC BY 4.0), digitised by B. A. Omare and G. Omare; simplified. Boundaries as represented in 2020.',
  counties: 'Neighbouring county lines: geoBoundaries (public domain, from RCMRD), simplified and approximate.',
  osm: 'Points: © OpenStreetMap contributors, ODbL.',
};

// Sequential scales. Order is light to dark, so the map also reads in greyscale.
// green-4: four classes for choropleths (M2). Steps 1 and 2 are under 3:1 against Cream and Seed tint, so every
// ward carries a 1 px Ink outline (Ink is at least 4.5:1 against every step). Step 4 is Green Deep, the darker top
// step the brief asks for (owner decision O5). Outline-only heroes use steps 1 and 2 alone, so a page with the green
// header bar never shows a second loud green in M1.
export const scales = {
  'green-4': {
    steps: [colours.greenSoft, colours.greenLight, colours.signal, colours.greenDeep],
    outline: colours.ink,
    outlineWidthPx: 1,
    note: 'Brand v5 green steps, light to dark, each ward outlined in Ink.',
  },
};

// Gaps: one diagonal Ink hatch on Cream, one density only. Never zero, never the lowest class colour.
export const missingState = {
  text: 'Not yet collected',
  hatch: { background: colours.cream, line: colours.ink, angle: 45, density: 'one' },
};

export const layers = [
  {
    id: 'ward-outline',
    title: 'Ward boundaries',
    domain: { number: 4, id: 'governance', label: 'Governance and public services' },
    extent_levels: ['gusii', 'county', 'constituency', 'ward', 'point'],
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: 'src/data/geo.json',
    unit: null,
    denominator: null,
    value_type: 'outline',
    year_or_date: '2020 (boundaries as represented)',
    source_title: 'geoBoundaries gbOpen KEN ADM3, checked against the IEBC ward register',
    source_url: 'https://www.geoboundaries.org/api/current/gbOpen/KEN/ADM3/',
    source_sha256: null,
    evidence_label: 'official',
    licence_of_data: 'CC BY 4.0',
    classes: null,
    scale_ref: null,
    min_denominator: null,
    missing_state: null, // every one of the 65 wards has a boundary
    one_county_per_scale: true,
    alt_text_template: 'Map of {extent}: {count} wards{context}.',
    table_columns: ['Ward', 'Constituency', 'County'],
    review_route: 'Editor, then data steward',
    checked_by: 'map engineer (decision #147)',
    checked_on: '2026-11-29',
    next_update: 'After the next IEBC boundary review (none before the 2027 election)',
    protected: false,
    attribution: ['boundaries'],
  },
  {
    id: 'osm-places',
    title: 'Named places on OpenStreetMap',
    domain: { number: 4, id: 'governance', label: 'Governance and public services' },
    extent_levels: ['county', 'ward', 'point'],
    geometry_source: { id: 'osm', licence: 'ODbL 1.0' },
    data_file: 'src/data/geo.json (wards.<slug>.points)',
    unit: 'places',
    denominator: null,
    value_type: 'count-as-symbol',
    year_or_date: 'Oct 2026 extract',
    source_title: 'OpenStreetMap, via the Humanitarian OpenStreetMap Team export',
    source_url: 'https://www.openstreetmap.org/copyright',
    source_sha256: null,
    evidence_label: 'unverified',
    licence_of_data: 'ODbL 1.0 (kept as a separate layer, never merged into our files)',
    classes: null,
    scale_ref: 'ink-points',
    min_denominator: null,
    missing_state: { text: 'Places not yet collected for this ward', hatch: true },
    one_county_per_scale: true,
    alt_text_template: '{count} named places from OpenStreetMap: {breakdown}.',
    table_columns: ['Place', 'Type'],
    review_route: 'Editor, then data steward; field visits replace these in M3',
    checked_by: 'map engineer (decision #147)',
    checked_on: '2026-11-29',
    next_update: 'Replaced by Kobo field profiles (M3)',
    protected: false,
    attribution: ['boundaries', 'osm'],
    categories: [
      { key: 'school', label: 'School' }, { key: 'health', label: 'Health' }, { key: 'worship', label: 'Place of worship' },
      { key: 'market', label: 'Market or shop' }, { key: 'place', label: 'Village, centre or other' },
    ],
    // Shapes, so type is never shown by colour (all Ink); the hero draws them from one set of <symbol>s.
    shapes: { school: 'triangle', health: 'cross', worship: 'diamond', market: 'square', place: 'circle' },
  },
  {
    id: 'rainfall-vs-normal',
    title: 'Rainfall against normal',
    domain: { number: 7, id: 'environment', label: 'Environment and climate' },
    extent_levels: ['gusii', 'county'],
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: null, // nothing is published or held yet
    measure: 'Rainfall total for the period compared with the long-term average',
    unit: 'millimetres, and per cent of the long-term average',
    denominator: null,
    value_type: 'not-collected',
    year_or_date: null,
    source_title: 'Kenya Meteorological Department (source and licence to be agreed)',
    source_url: 'https://meteo.go.ke/',
    source_sha256: null,
    evidence_label: 'unverified',
    licence_of_data: 'To be set when a source is agreed (third-party official sources keep their own terms)',
    classes: null,
    scale_ref: null,
    min_denominator: null,
    state: 'not yet collected',
    missing_state: { text: 'Not yet collected', hatch: true, all: true }, // every ward is hatched; no value is drawn
    one_county_per_scale: true,
    alt_text_template: 'Rainfall against normal: no measure is published yet for any ward; every ward is hatched as not yet collected.',
    table_columns: ['Ward', 'Constituency', 'County'],
    review_route: 'Editor, then data steward (source and date); a named duty editor for alerts',
    checked_by: 'engineer (decision #150)',
    checked_on: '2026-11-29',
    next_update: 'When an official source is agreed and a first dated value is held',
    protected: false,
    attribution: ['boundaries'],
  },
  {
    id: 'river-levels',
    title: 'River levels',
    domain: { number: 7, id: 'environment', label: 'Environment and climate' },
    extent_levels: ['gusii', 'county'],
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: null, // nothing is published or held yet
    measure: 'Latest river gauge reading',
    unit: 'metres',
    denominator: null,
    value_type: 'not-collected',
    year_or_date: null,
    source_title: 'A river gauge operator (none agreed yet)',
    source_url: '',
    source_sha256: null,
    evidence_label: 'unverified',
    licence_of_data: 'To be set when a source is agreed (third-party official sources keep their own terms)',
    classes: null,
    scale_ref: null,
    min_denominator: null,
    state: 'not yet collected',
    missing_state: { text: 'Not yet collected', hatch: true, all: true }, // every ward is hatched; no value is drawn
    one_county_per_scale: true,
    alt_text_template: 'River levels: no measure is published yet for any ward; every ward is hatched as not yet collected.',
    table_columns: ['Ward', 'Constituency', 'County'],
    review_route: 'Editor, then data steward (source and date); a named duty editor for alerts',
    checked_by: 'engineer (decision #150)',
    checked_on: '2026-11-29',
    next_update: 'When an official source is agreed and a first dated value is held',
    protected: false,
    attribution: ['boundaries'],
  },
  {
    id: 'landslide-prone-wards',
    title: 'Landslide-prone wards',
    domain: { number: 7, id: 'environment', label: 'Environment and climate' },
    extent_levels: ['gusii', 'county'],
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: null, // nothing is published or held yet
    measure: 'Whether an official hazard assessment names the ward as landslide-prone',
    unit: 'named or not named, per ward',
    denominator: null,
    value_type: 'not-collected',
    year_or_date: null,
    source_title: 'An official hazard assessment (none agreed yet)',
    source_url: '',
    source_sha256: null,
    evidence_label: 'unverified',
    licence_of_data: 'To be set when a source is agreed (third-party official sources keep their own terms)',
    classes: null,
    scale_ref: null,
    min_denominator: null,
    state: 'not yet collected',
    missing_state: { text: 'Not yet collected', hatch: true, all: true }, // every ward is hatched; no value is drawn
    one_county_per_scale: true,
    alt_text_template: 'Landslide-prone wards: no measure is published yet for any ward; every ward is hatched as not yet collected.',
    table_columns: ['Ward', 'Constituency', 'County'],
    review_route: 'Editor, then data steward (source and date); a named duty editor for alerts',
    checked_by: 'engineer (decision #150)',
    checked_on: '2026-11-29',
    next_update: 'When an official source is agreed and a first dated value is held',
    protected: false,
    attribution: ['boundaries'],
  },
  {
    id: 'voters-share',
    title: 'Registered voters per ward',
    domain: { number: 4, id: 'governance', label: 'Governance and public services' },
    extent_levels: ['county'], // one county per scale: never the two-county extent
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: 'src/data/ward-register.json',
    measure: "Each ward's share of its county's registered voters",
    unit: "per cent of the county's registered voters",
    denominator: "the county's total registered voters (IEBC 2022)",
    value_type: 'rate',
    year_or_date: '2022 General Election register',
    source_title: 'IEBC, Registered voters per county assembly ward for the 2022 General Election',
    source_url: 'https://www.iebc.or.ke/docs/rov_per_caw.pdf',
    source_sha256: '904aee16b5a1e13442eac5c1156482a2aa9418396f615ff6a97340fc66b8671c',
    evidence_label: 'official',
    licence_of_data: 'Public record (licence terms DRAFT until legal review, owner decision O2)',
    classes: 4,
    scale_ref: 'green-4',
    min_denominator: null, // every ward has thousands of voters
    missing_state: { text: 'Not yet collected', hatch: true },
    one_county_per_scale: true,
    alt_text_template: "{county}: share of the county's registered voters in each ward, in {k} classes; highest {top}, lowest {bottom}.",
    table_columns: ['Ward', 'Constituency', 'Registered voters (2022)', "Share of county's voters"],
    review_route: 'Editor, then data steward',
    checked_by: 'map engineer (decision #151)',
    checked_on: '2026-11-29',
    next_update: 'When the IEBC publishes the register for the next election',
    protected: false,
    attribution: ['boundaries'],
    rate: { builder: 'voters-share', classes: 4, decimals: 2 },
  },
  {
    id: 'ward-budget-per-voter',
    title: 'Ward project budgets per registered voter',
    domain: { number: 5, id: 'money', label: 'Public money' },
    extent_levels: ['county'],
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: 'src/data/wardspend.json (wardTotals) with src/data/ward-register.json',
    measure: 'Budgeted ward project money, FY2025/26, per registered voter',
    unit: 'KSh per registered voter',
    denominator: 'registered voters in the ward (IEBC 2022); the year differs from the budget year',
    value_type: 'rate',
    year_or_date: 'FY2025/26 budget (July 2025); voters 2022',
    source_title: 'Nyamira County, Programme Based Budget 2025/26, Table 18 (ward-coded lines), with the IEBC 2022 register',
    source_url: 'https://nyamira.go.ke/static/documents/13_10_2025_09_51_47_am_PBB_2025-2026.pdf',
    source_sha256: null,
    evidence_label: 'official',
    licence_of_data: 'Public record (licence terms DRAFT until legal review, owner decision O2)',
    classes: 4,
    scale_ref: 'green-4',
    min_denominator: 1000, // a ward with under 1,000 registered voters is "too few to rate"
    missing_state: { text: 'Not yet collected', hatch: true },
    state_by_county: { nyamira: 'collected', kisii: 'not yet collected' },
    one_county_per_scale: true,
    alt_text_template: '{county}: budgeted ward project money per registered voter, in {k} classes; highest {top}, lowest {bottom}.',
    table_columns: ['Ward', 'Constituency', 'Budgeted (KSh)', 'Registered voters (2022)', 'KSh per registered voter'],
    review_route: 'Editor, then data steward (budget figures checked against the PDF on 24 Oct 2026)',
    checked_by: 'map engineer (decision #151)',
    checked_on: '2026-11-29',
    next_update: 'When the approved 2026/27 budget is read',
    protected: false,
    attribution: ['boundaries'],
    rate: { builder: 'ward-budget-per-voter', classes: 4, decimals: 0 },
  },
  {
    id: 'market-prices',
    title: 'Market prices',
    domain: { number: 6, id: 'economy', label: 'Economy and business' },
    extent_levels: ['gusii', 'county'], // markers only: prices are never shaded or compared across the two counties
    geometry_source: { id: 'gb-ken-adm3', licence: 'CC BY 4.0' },
    data_file: 'src/data/living/prices.json',
    measure: 'Latest recorded price of each item at each market, per unit',
    unit: 'KSh per unit (the unit is shown with every price)',
    denominator: null,
    value_type: 'markers',
    year_or_date: 'Each price carries its own observation date',
    source_title: 'Gusii Daily field reporters, Kobo market-prices form, reviewed before publication',
    source_url: '/counties/economy/prices/',
    source_sha256: null,
    evidence_label: 'unverified', // each row carries its own label: verified when our team recorded it, unverified for a resident report
    licence_of_data: 'Gusii Daily open civic record (licence terms DRAFT until legal review, owner decision O2)',
    classes: null,
    scale_ref: null,
    min_denominator: null,
    missing_state: { text: 'Not yet collected', hatch: true }, // every ward is hatched until a market has a price; then wards with none stay hatched
    state: 'not yet collected', // until the first reviewed price is synced; the page reads the live count
    one_county_per_scale: true,
    alt_text_template: 'Market prices: {count} markets have recorded prices ({markets}); wards with no price are hatched as not yet collected.',
    table_columns: ['Market', 'Ward', 'Item', 'Latest price (KSh)', 'Unit', 'Date', 'Evidence', 'Source'],
    review_route: 'Field reporter, then reviewer (Kobo Approved), then data steward',
    checked_by: 'engineer (decision #155)',
    checked_on: '2026-11-29',
    next_update: 'Each market day a field reporter submits the form; the living sync publishes approved rows',
    protected: false,
    attribution: ['boundaries'],
  },
];

export const layerById = Object.fromEntries(layers.map((l) => [l.id, l]));

// WCAG 2 relative luminance and contrast ratio.
export function luminance(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
