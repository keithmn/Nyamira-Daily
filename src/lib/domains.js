// Domain registry (decision #144; brief sections 5 and 6.10).
// Every content collection, data file and page path maps to exactly ONE domain or layer.
// src/lib/domains.test.js fails when a new collection, data file or page directory is missing here.
// A later round generates src/nav.js from `nav` below; do not hand-edit nav.js in the meantime.

export const domains = [
  { id: 'language', number: 1, kind: 'domain', label: 'Ekegusii language', kicker: 'Ekegusii language',
    review: 'Editor, then fluent-speaker linguist, then Knowledge Council where cultural, then consent log',
    dataControl: 'Licensed use only. Voice never in the web repo' },
  { id: 'people-culture', number: 2, kind: 'domain', label: 'People and culture', kicker: 'People and culture',
    review: "Editor, then Knowledge Council (plus the family's consent for family entries)",
    dataControl: 'Licensed use; clan and family content needs Knowledge Council approval' },
  { id: 'land-nature', number: 3, kind: 'domain', label: 'Land and nature knowledge', kicker: 'Land and nature',
    review: 'Knowledge Council plus the traditional-knowledge check',
    dataControl: 'Licensed use; Council-gated; Traditional Knowledge Act 2016 and Nagoya rules apply' },
  { id: 'governance', number: 4, kind: 'domain', label: 'Governance and public services', kicker: 'Governance and services',
    review: 'Editor, then data steward (source and evidence label)',
    dataControl: 'Sourced public record, licensed for reuse; free to read' },
  { id: 'money', number: 5, kind: 'domain', label: 'Public money', kicker: 'Public money',
    review: 'Editor, then data steward, then a second reader',
    dataControl: 'Sourced public record, licensed for reuse; free to read. National funds (NG-CDF) are labelled national and kept apart' },
  { id: 'economy', number: 6, kind: 'domain', label: 'Economy and business', kicker: 'Economy',
    review: 'Editor, then data steward; confidential inputs flagged',
    dataControl: 'Sourced public record, licensed for reuse, except what was given in confidence' },
  { id: 'environment', number: 7, kind: 'domain', label: 'Environment and climate', kicker: 'Environment and climate',
    review: 'Editor, then data steward (source and date); alerts need a named duty editor',
    dataControl: 'Sourced public record, licensed for reuse; third-party official sources keep their own terms' },
];

export const layers = [
  { id: 'stories', kind: 'layer', label: 'Stories', kicker: 'Stories',
    review: "Editor; each item is tagged with the one domain it is about and follows that domain's route",
    dataControl: 'Follows the tagged domain' },
  { id: 'contribute', kind: 'layer', label: 'Contribute', kicker: 'Contribute',
    review: 'Routes to the domain of the contribution and its consent and review rules',
    dataControl: 'Follows the domain the contribution routes to; consent logged separately' },
  { id: 'trust', kind: 'layer', label: 'Trust and about', kicker: 'About',
    review: 'Editor; internal /review/ pages are not public (noindex)',
    dataControl: 'Says plainly which data is licensed and which is free to read' },
  { id: 'calendar', kind: 'layer', label: 'Calendar', kicker: 'Calendar',
    review: 'Editor, with sources; ceremonies only with Knowledge Council approval',
    dataControl: 'Each item is tagged with its one domain' },
];

// Pages that belong to no domain: the home page, search, 404.
export const utility = { id: 'site', kind: 'utility', label: 'Site', kicker: '', review: 'Editor', dataControl: 'None' };

export const all = [...domains, ...layers, utility];
export const byId = Object.fromEntries(all.map((d) => [d.id, d]));

// Content collections (src/content.config.ts, by loader directory name).
export const collectionDomains = {
  language: 'language',
  archive: 'people-culture', 'oral-history': 'people-culture', songs: 'people-culture',
  traditions: 'people-culture', food: 'people-culture', material: 'people-culture', heritage: 'people-culture',
  plants: 'land-nature', medicine: 'land-nature', ecology: 'land-nature',
  agriculture: 'land-nature', livestock: 'land-nature', // indigenous crops, seeds, traditional husbandry
  alerts: 'environment', // owner decision O3
  projectlogs: 'governance', // project logs for places
  numbers: 'stories', explainers: 'stories', factchecks: 'stories', stories: 'stories', people: 'stories',
};

// Data files in src/data and src/data/living (name without .json/.js; living files are "living/<name>"; a directory covers its files).
export const dataFileDomains = {
  // 1 language
  'language-meta': 'language', 'living/progress': 'language', dictionary: 'language',
  // 2 people and culture
  'people-tree': 'people-culture', 'place-profiles': 'people-culture',
  // 4 governance and public services
  'ward-register': 'governance', wards: 'governance', facilities: 'governance', 'facility-observations': 'governance',
  health: 'governance', schools: 'governance', roads: 'governance', 'road-conditions': 'governance',
  towns: 'governance', geo: 'governance', sublocations: 'governance', neighbours: 'governance',
  leaders: 'governance', constitution: 'governance', asks: 'governance', assembly: 'governance', alerts: 'governance', // alerts.json: county assembly alerts (draft until approved)
  census: 'governance', 'census-social': 'governance', // population sits in governance (brief 5.2)
  reports: 'governance', topics: 'governance', counties: 'governance',
  'living/events': 'governance', 'living/photos': 'governance', 'living/new-places': 'governance', 'living/now': 'governance', 'living/assembly': 'governance', 'living/calendar': 'calendar',
  // 5 public money
  money: 'money', 'budget-sectors': 'money', 'budget-steps': 'money', audit: 'money', contracts: 'money',
  wardspend: 'money', 'ward-places': 'money', ngcdf: 'money', // ngcdf is national money, labelled national
  fees: 'money', 'unit-costs': 'money', compare: 'money',
  // 6 economy and business
  teamilk: 'economy', 'living/prices': 'economy',
  // layers
  'living/videos': 'stories',
  corrections: 'trust', vocabulary: 'trust', funders: 'trust', impact: 'trust', 'nav-labels': 'trust', illustrations: 'trust',
};

// Page path prefixes (src/pages). The longest matching prefix wins; a prefix matches itself and anything under it.
export const pagePrefixes = {
  '/': 'site', '/404': 'site', '/search': 'site', '/search-index.json': 'site',
  // Gusii section
  '/gusii': 'people-culture', // landing; the section covers domains 1 to 3
  '/gusii/language': 'language',
  '/gusii/nature': 'land-nature',
  '/gusii/abagusii': 'people-culture',
  '/gusii/archive': 'people-culture',
  '/gusii/clans': 'people-culture',
  '/gusii/history': 'people-culture',
  '/heritage': 'people-culture',
  // Counties section
  '/counties': 'governance', '/counties/kisii': 'governance', '/counties/nyamira': 'governance', // county pages and the 13 constituency pages (decision #160)
  '/counties/wards': 'governance', '/counties/places': 'governance', '/counties/map': 'governance',
  '/counties/government': 'governance', '/ask': 'governance', '/take-part': 'governance', '/whats-working': 'governance',
  '/counties/environment': 'environment', '/alerts': 'governance', '/alerts.json': 'governance', '/alerts.xml': 'governance', // county assembly alerts; environment alerts are at /counties/environment/alerts
  '/counties/nyamira/money': 'money', '/counties/kisii/money': 'money', '/counties/money': 'money', // Kisii's money pages sit under its own county path (decision #161)
  '/counties/nyamira/economy': 'economy', '/counties/economy': 'economy',
  // Stories layer
  '/stories': 'stories', '/fact-check': 'stories', '/people': 'stories',
  // Contribute layer
  '/about/contribute': 'contribute',
  // Trust and about
  '/about': 'trust', '/api': 'trust', '/files': 'trust', '/review': 'trust', '/internal': 'trust', // /internal: team-only tools (noindex, behind Cloudflare Access)
  // Calendar layer (decision #156)
  '/calendar': 'calendar',
};

function norm(p) {
  let s = String(p || '/').split(/[?#]/)[0].replace(/\\/g, '/');
  if (!s.startsWith('/')) s = '/' + s;
  s = s.replace(/\/index\.(astro|html)$/, '').replace(/\.astro$/, '');
  s = s.replace(/\.js$/, '') || '/';
  return s.length > 1 ? s.replace(/\/+$/, '') : s;
}

/** Domain or layer id for a page path (or src/pages-relative path). Returns null when unmapped. */
export function domainFor(path) {
  const p = norm(path);
  let best = null;
  let len = -1;
  for (const key of Object.keys(pagePrefixes)) {
    const hit = key === '/' ? p === '/' : p === key || p.startsWith(key + '/');
    if (hit && key.length > len) { best = key; len = key.length; }
  }
  return best === null ? null : pagePrefixes[best];
}

/** Domain or layer id for a content collection, by loader directory name or export name (oralHistory). */
export function domainOfCollection(name) {
  if (name in collectionDomains) return collectionDomains[name];
  const kebab = String(name).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
  return collectionDomains[kebab] ?? null;
}

/** Domain or layer id for a file in src/data (or src/data/living, as "living/name"). Accepts extensions and a src/data/ prefix. */
export function domainOfDataFile(name) {
  const n = String(name).replace(/\\/g, '/').replace(/^(\.\/)?(src\/)?data\//, '').replace(/\.(json|js|mjs)$/, '');
  if (n in dataFileDomains) return dataFileDomains[n];
  const top = n.split('/')[0];
  if (top !== 'living' && top in dataFileDomains) return dataFileDomains[top];
  return null;
}

// Navigation description for the generator of src/nav.js (a later round). Paths are today's addresses.
// planned: true means the page is not built; it appears in the menu only once built.
export const nav = [
  { id: 'gusii', label: 'Gusii', landing: '/gusii/', groups: [
    { label: 'Language', domain: 'language', pages: [
      { label: 'Ekegusii language', path: '/gusii/language/' }, { label: 'Words', path: '/gusii/language/words/' },
      { label: 'Grammar', path: '/gusii/language/grammar/' }, { label: 'Progress', path: '/gusii/language/progress/' },
      { label: 'Learn Ekegusii', path: '/gusii/language/learn/' }] },
    { label: 'People and culture', domain: 'people-culture', pages: [
      { label: 'The Abagusii', path: '/gusii/abagusii/' }, { label: 'Clans', path: '/gusii/clans/' },
      { label: 'History', path: '/gusii/history/' }, { label: 'Culture archive', path: '/gusii/archive/' }] },
    { label: 'Land and nature', domain: 'land-nature', pages: [
      { label: 'Overview', path: '/gusii/nature/' }, { label: 'Plants and trees', path: '/gusii/nature/plants-and-trees/' },
      { label: 'Seeds and farming', path: '/gusii/nature/seeds-and-farming/' }, { label: 'Animals', path: '/gusii/nature/animals/' },
      { label: 'Practices', path: '/gusii/nature/practices/' }] },
  ] },
  { id: 'counties', label: 'Counties', landing: '/counties/', groups: [
    { label: 'The counties', domain: 'governance', pages: [
      { label: 'Kisii County', path: '/counties/kisii/' }, { label: 'Nyamira County', path: '/counties/nyamira/' },
      { label: 'Wards', path: '/counties/wards/' }, { label: 'Population', path: '/counties/population/' }] },
    { label: 'Services and places', domain: 'governance', pages: [
      { label: 'Map', path: '/counties/map/' }, { label: 'Health', path: '/counties/health/' }, { label: 'Schools', path: '/counties/schools/' },
      { label: 'Roads', planned: true }, { label: "What's working", path: '/whats-working/' }] },
    { label: 'Government', domain: 'governance', pages: [
      { label: 'Who holds each office', path: '/counties/government/offices/' }, { label: 'How county government works', path: '/counties/government/how-governed/' },
      { label: 'National government', path: '/counties/government/national/' }, { label: 'Elections', path: '/counties/government/elections/' },
      { label: 'Ask your county', path: '/ask/' }, { label: 'Submission helper', path: '/take-part/submission/' }] },
    { label: 'Public money', domain: 'money', pages: [
      { label: 'Money by county', path: '/counties/money/' }, { label: 'Kisii County money', path: '/counties/kisii/money/' },
      { label: 'Budget 2025/26', path: '/counties/nyamira/money/2025-26/' }, { label: 'Spending', path: '/counties/nyamira/money/spending/' },
      { label: 'Revenue', path: '/counties/nyamira/money/revenue/' }, { label: 'Budget since 2013', path: '/counties/nyamira/money/budget-history/' },
      { label: 'Contracts', path: '/counties/nyamira/money/contracts/' }, { label: 'Budget simulator', path: '/counties/nyamira/money/budget-simulator/' }] },
    { label: 'Economy', domain: 'economy', pages: [
      { label: 'Economy and business', path: '/counties/economy/' }, { label: 'The economy', path: '/counties/nyamira/economy/' }, { label: 'Farming', path: '/counties/nyamira/economy/farming/' }, { label: 'Market prices', path: '/counties/economy/prices/' }] },
    { label: 'Environment and climate', domain: 'environment', pages: [
      { label: 'Environment and climate', path: '/counties/environment/' }, { label: 'Alerts', path: '/counties/environment/alerts/' },
      { label: 'Rainfall and forecast', planned: true }, { label: 'Landslides and floods', planned: true }] },
  ] },
  { id: 'stories', label: 'Stories', landing: '/stories/', groups: [
    { label: 'Stories', domain: 'stories', pages: [
      { label: 'Videos', path: '/stories/videos/' }, { label: 'Explainers', path: '/stories/explainers/' },
      { label: 'Number of the week', path: '/stories/number-of-the-week/' }, { label: 'Fact checks', path: '/fact-check/' },
      { label: 'People', path: '/people/' }] },
  ] },
  { id: 'about', label: 'About', landing: '/about/', groups: [
    { label: 'Gusii Daily', domain: 'trust', pages: [
      { label: 'About Gusii Daily', path: '/about/' }, { label: 'Contact', path: '/about/contact/' },
      { label: 'Careers', path: '/about/careers/' }, { label: 'Partners', path: '/about/partners/' },
      { label: 'Contribute', path: '/about/contribute/', domain: 'contribute' },
      { label: 'Calendar', path: '/calendar/', domain: 'calendar' }] },
    { label: 'Trust', domain: 'trust', pages: [
      { label: 'Data and licences', path: '/about/licences/' }, { label: 'Rules and privacy', path: '/about/rules/' },
      { label: 'Corrections', path: '/about/corrections/' }, { label: 'Glossary', path: '/about/glossary/' }, { label: 'Brand', path: '/about/brand/' }] },
  ] },
];
