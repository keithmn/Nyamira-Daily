// Site navigation (decision #145; brief sections 6.2 to 6.4). Four sections: Gusii, Counties, Stories, About.
// `navTree` below is the one hand-written description. Every group names the ONE domain from src/lib/domains.js it
// belongs to, and src/nav.test.js checks that the tree matches the registry's `nav` (groups, domains, page labels)
// and that no address appears twice. Addresses are the new ones from brief 6.10; old ones redirect (redirects.json).
// `planned: true` pages are not built: they stay in the tree (so the registry check sees them) and out of the menus.
// `sections` is the flat shape the header, drawer and sub-navigation read: pages carry their `group` label.
import { planned } from './config.js';
import { county } from './county.js';

// The county's constituencies (its sub-county units), from the county kit (decision #74).
export const subCounties = county.constituencies;
export const anchorFor = (name) => name.toLowerCase().split(' ').join('-');

export const navTree = [
  { id: 'gusii', href: '/gusii/', label: 'Gusii', icon: 'community', overview: 'Gusii language and culture',
    desc: 'The Ekegusii database and Abagusii cultural knowledge, recorded with consent.', groups: [
    { label: 'Language', domain: 'language', pages: [
      { href: '/gusii/language/', label: 'Ekegusii language', icon: 'learn' },
      { href: '/gusii/language/words/', label: 'Words' },
      { href: '/gusii/language/grammar/', label: 'Grammar' },
      { href: '/gusii/language/progress/', label: 'Progress', icon: 'chart' },
      { href: '/gusii/language/learn/', label: 'Learn Ekegusii', icon: 'learn' }] },
    { label: 'People and culture', domain: 'people-culture', pages: [
      { href: '/gusii/abagusii/', label: 'The Abagusii', icon: 'people' },
      { href: '/gusii/clans/', label: 'Clans', icon: 'people' },
      { href: '/gusii/history/', label: 'History', icon: 'stories' },
      { href: '/gusii/archive/', label: 'Culture archive', icon: 'stories' }] },
    { label: 'Land and nature', domain: 'land-nature', pages: [
      { href: '/gusii/nature/', label: 'Overview', icon: 'community' },
      { href: '/gusii/nature/plants-and-trees/', label: 'Plants and trees' },
      { href: '/gusii/nature/seeds-and-farming/', label: 'Seeds and farming' },
      { href: '/gusii/nature/animals/', label: 'Animals' },
      { href: '/gusii/nature/practices/', label: 'Practices' }] },
  ] },
  { id: 'counties', href: '/counties/', label: 'Counties', icon: 'map', overview: 'Kisii and Nyamira counties',
    desc: 'Services, government, public money, the economy and the environment, county by county.', groups: [
    { label: 'The counties', domain: 'governance', pages: [
      { href: '/counties/kisii/', label: 'Kisii County', icon: 'map' },
      { href: '/counties/nyamira/', label: 'Nyamira County', icon: 'map' },
      { href: '/counties/wards/', label: 'Wards', icon: 'ward' },
      { href: '/counties/population/', label: 'Population', icon: 'people' }] },
    { label: 'Services and places', domain: 'governance', pages: [
      { href: '/counties/map/', label: 'Map', icon: 'map', also: ['/counties/places/'] },
      { href: '/counties/health/', label: 'Health', icon: 'health', also: ['/counties/kisii/health/', '/counties/nyamira/health/'] },
      { href: '/counties/schools/', label: 'Schools', icon: 'education', also: ['/counties/kisii/schools/', '/counties/nyamira/schools/'] },
      // Roads is a jump link until its own page is built (brief 6.4 item 6).
      { href: '/counties/map/#roads', label: 'Roads', icon: 'road' },
      { href: '/counties/services/whats-working/', label: "What's working", icon: 'map' }] },
    { label: 'Government', domain: 'governance', pages: [
      { href: '/counties/government/offices/', label: 'Who holds each office', icon: 'people' },
      { href: '/counties/government/how-governed/', label: 'How the counties are governed', icon: 'government' },
      { href: '/counties/government/national/', label: 'National government', icon: 'government' },
      { href: '/counties/government/elections/', label: 'Elections', icon: 'people' },
      { href: '/counties/government/ask/', label: 'Ask your county', icon: 'question' },
      { href: '/counties/government/submission/', label: 'Submission helper', icon: 'learn' }] },
    { label: 'Public money', domain: 'money', pages: [
      { href: '/counties/money/', label: 'Money by county', icon: 'money' },
      { href: '/counties/kisii/money/', label: 'Kisii County money', icon: 'money' },
      { href: '/counties/nyamira/money/2025-26/', label: 'Budget 2025/26', icon: 'money', also: ['/counties/nyamira/money/'] },
      { href: '/counties/nyamira/money/spending/', label: 'Spending' },
      { href: '/counties/nyamira/money/revenue/', label: 'Revenue' },
      { href: '/counties/nyamira/money/budget-history/', label: 'Budget since 2013' },
      { href: '/counties/nyamira/money/contracts/', label: 'Contracts', icon: 'source' },
      { href: '/counties/nyamira/money/budget-simulator/', label: 'Budget simulator', icon: 'chart' }] },
    { label: 'Economy', domain: 'economy', pages: [
      { href: '/counties/economy/', label: 'Economy and business', icon: 'chart' },
      { href: '/counties/nyamira/economy/', label: 'The economy' },
      { href: '/counties/nyamira/economy/farming/', label: 'Farming', icon: 'farming' },
      { href: '/counties/economy/prices/', label: 'Market prices', icon: 'money' }] },
    { label: 'Environment and climate', domain: 'environment', pages: [
      { href: '/counties/environment/', label: 'Environment and climate', icon: 'map' },
      { href: '/counties/environment/alerts/', label: 'Alerts', icon: 'alert' },
      { label: 'Rainfall and forecast', planned: true }, { label: 'Landslides and floods', planned: true }] },
  ] },
  // Stories: a flat list until People has two pages (owner O13).
  { id: 'stories', href: '/stories/', label: 'Stories', icon: 'camera', overview: 'All stories',
    desc: 'Videos and stories from the data, each with the figures behind it.', groups: [
    { label: 'Stories', domain: 'stories', pages: [
      { href: '/stories/videos/', label: 'Videos', icon: 'camera' },
      { href: '/stories/videos/#explainer', label: 'Explainers', icon: 'learn', also: ['/stories/explainers/'] },
      { href: '/stories/number-of-the-week/', label: 'Number of the week', icon: 'chart' },
      { href: '/stories/fact-checks/', label: 'Fact checks', icon: 'source' },
      { href: '/stories/people/', label: 'People', icon: 'people' }] },
  ] },
  // About is split (owner O10): Partners here, Data and licences under Trust.
  { id: 'about', href: '/about/', label: 'About', icon: 'source', overview: 'About Gusii Daily',
    desc: 'What Gusii Daily is, how it is run, and how to reach us.', groups: [
    { label: 'Gusii Daily', domain: 'trust', pages: [
      { href: '/about/', label: 'About Gusii Daily', icon: 'source' },
      { href: '/about/contact/', label: 'Contact', icon: 'question' },
      { href: '/about/careers/', label: 'Careers', icon: 'people' },
      { href: '/about/partners/', label: 'Partners', icon: 'data' },
      { href: '/about/contribute/', label: 'Contribute', icon: 'takepart', domain: 'contribute' },
      { href: '/calendar/', label: 'Calendar', icon: 'calendar', domain: 'calendar', also: ['/calendar/'] }] },
    { label: 'Trust', domain: 'trust', pages: [
      { href: '/about/licences/', label: 'Data and licences', icon: 'data' },
      { href: '/about/rules/', label: 'Rules and privacy', icon: 'source' },
      { href: '/about/corrections/', label: 'Corrections', icon: 'source' },
      { href: '/about/glossary/', label: 'Glossary', icon: 'learn' },
      { href: '/about/brand/', label: 'Brand', icon: 'stories' }] },
  ] },
];

const built = (p) => p.href && !p.planned && !planned.has(p.href);

// The flat shape the menus read. Groups with no built page drop out. A section's own landing page is `href`;
// "About Gusii Daily" shares it, so the drawer and sub-navigation skip that duplicate page.
export const sections = navTree.map((s) => {
  const groups = s.groups
    .map((g) => ({ ...g, pages: g.pages.filter(built).filter((p) => p.href !== s.href) }))
    .filter((g) => g.pages.length);
  return {
    id: s.id, href: s.href, label: s.label, icon: s.icon, overview: s.overview, desc: s.desc,
    groups: groups.map((g) => g.label),
    pages: groups.flatMap((g) => g.pages.map((p) => ({ ...p, group: g.label, groupDomain: g.domain }))),
  };
});

// A section's pages in their groups, in order. A group with a single built page has no heading (brief 6.3):
// `label` comes back empty, and `name` keeps the group name for breadcrumbs and the sub-navigation.
export function groupsOf(section) {
  return section.groups.map((name) => {
    const pages = section.pages.filter((p) => p.group === name);
    return { name, label: pages.length > 1 && section.groups.length > 1 ? name : '', pages };
  }).filter((g) => g.pages.length);
}

// Section colours are retired (decision #111): every page reads the same tokens. Kept so pages still build.
export const sectionTone = {};
export function toneFor() { return 'deep'; }

// The section a page belongs to: the section whose address it starts with, or whose pages list it (`also`).
export function sectionFor(path) {
  return sections.find((s) => path.startsWith(s.href))
    ?? sections.find((s) => s.pages.some((p) => (p.also ?? []).some((h) => path.startsWith(h))));
}

// The page in a section that `path` belongs to: the exact address, else the listed page whose address or `also`
// prefix is the longest match. Only that one page is marked, so Nyamira County is not marked on its money pages.
export function pageFor(section, path) {
  if (!section) return undefined;
  const exact = section.pages.find((p) => p.href === path);
  if (exact) return exact;
  let best; let len = 0;
  for (const p of section.pages) {
    for (const h of [p.href.split('#')[0], ...(p.also ?? [])]) {
      if (h.endsWith('/') && h !== section.href && path.startsWith(h) && h.length > len) { best = p; len = h.length; }
    }
  }
  return best;
}

// aria-current for a menu entry on this page: "page" if it is this page, "true" if the page sits inside it.
export function stateFor(item, path) {
  if (item.href === path) return 'page';
  return pageFor(sectionFor(path), path) === item ? 'true' : undefined;
}

// Breadcrumbs that mirror the menu: Section / Group / Page (brief 6.7); the page head adds Home. The labels are
// the menu's own. `current` names the page when it is not listed. Land-chain crumbs (county, ward, place) stay in
// src/lib/hierarchy.js.
export function menuCrumbs(path, { current } = {}) {
  const s = sectionFor(path);
  if (!s) return [];
  const crumbs = [{ href: s.href, label: s.label }];
  const p = pageFor(s, path);
  if (p) {
    const g = groupsOf(s).find((x) => x.name === p.group);
    if (g?.label) crumbs.push({ href: null, label: g.label });
    crumbs.push({ href: p.href, label: p.label });
  }
  if (current) crumbs.push({ href: null, label: current });
  return crumbs;
}

// Contribute (decision #137): the ways to add to Gusii Daily, listed on the Contribute page. There is no Contribute
// button in the header for now (brief 6.2); the page sits in About. Voice recording joins this list only once the
// consent and data-protection process is complete (voice is biometric data under Kenya's Data Protection Act).
export const contribute = [
  { href: '/about/contribute/share/', label: 'Share what you know', icon: 'community', desc: 'A word, a proverb, a story, a song, or an elder we should record' },
  { href: '/about/contribute/report/', label: 'Report a place', icon: 'map', desc: 'A clinic, school, water point, market or road, and how it is doing' },
  { href: '/about/contact/', label: 'Send a tip or a correction', icon: 'question', desc: 'Something we should look into, or something we got wrong' },
  { href: '/about/careers/', label: 'Volunteer or work with us', icon: 'people', desc: 'Ward correspondents, transcribers and culture volunteers' },
  { href: '/about/partners/', label: 'Partner with us', icon: 'data', desc: 'Universities, schools, organisations and researchers' },
];

// The phone tab bar (brief 6.2): Home and the four sections, with text labels.
export const tabs = [
  { href: '/', label: 'Home', icon: 'today' },
  { href: '/gusii/', label: 'Gusii', icon: 'community' },
  { href: '/counties/', label: 'Counties', icon: 'map' },
  { href: '/stories/', label: 'Stories', icon: 'camera' },
  { href: '/about/', label: 'About', icon: 'source' },
];
