import { departmentCount } from '../lib/counts.js';
// Builds a small search index at build time: the pages of the five sections (decision #110), wards, places,
// roads, county projects, money pages, fees, seat holders and published explainers.
import wards from '../data/wards.js';
import { roads, roadPath, subtypeLabel, wardName } from '../lib/roads.js';
import leaders from '../data/leaders.json' with { type: 'json' };
import kisiiLeaders from '../data/counties/kisii/leaders.json' with { type: 'json' };
import { topics, topicPath } from '../data/topics.js';
import { departments, departmentPath, programmePath, yearPath, FY } from '../lib/county-budget.js';
import { planned } from '../config.js';
import F from '../data/fees.json' with { type: 'json' };
import W from '../data/wardspend.json' with { type: 'json' };
import { entries } from '../lib/content.js';
import { clanGroups } from '../lib/people-tree.js';
import { kisiiPlaces } from '../lib/places.js';
import { registerWard } from '../lib/gusii.js';
import { constituencies, constituencyHref } from '../lib/hierarchy.js';
import { countyBySlug } from '../county.js';

export async function GET() {
  const items = [];
  const add = (t, u, k = '', g = 'Page') => items.push({ t, u, k, g });
  const pages = [
    ['Home', '/'], ['Map of the Gusii counties', '/counties/map/', 'map wards facilities'], ['Wards', '/counties/wards/'], ['Population', '/counties/population/', 'census 2019 knbs people households age sub-county density registered voters ward map'],
    ['Contribute', '/about/contribute/', 'contribute share volunteer teach word story report correction partner'],
    ['Report a place', '/about/contribute/report/', 'report water point borehole dispensary streetlight road bridge market broken'], ['Clinic check', '/about/contribute/report/clinic/', 'health centre dispensary medicines waiting'],
    ['Budget calendar', '/counties/nyamira/money/2025-26/#key-dates', 'cidp adp budget estimates dates hearing'],
    ['Fees you pay', '/counties/nyamira/money/revenue/#fees', 'finance act business permit market cess parking boda boda matatu slaughter building approval land rates liquor'],
    ['Contracts', '/counties/nyamira/money/contracts/', 'tenders contractors project tracker'], ['Economy and business', '/counties/economy/', 'economy business markets prices farming county'], ['Market prices', '/counties/economy/prices/', 'market prices maize beans milk potatoes tomatoes goro kobo field reporters'], ['The Nyamira economy', '/counties/nyamira/economy/', 'economy tea bonus ng-cdf national contracts market prices income'],
    ['Watch', '/stories/videos/', 'videos explainers'], ['Explainers', '/stories/explainers/'], ['Number of the week', '/stories/number-of-the-week/'],
    ['Who holds each office', '/counties/government/offices/', 'kisii nyamira governor deputy speaker mca senator mp woman representative'], ['What the county must do', '/counties/government/how-governed/', 'fourth schedule functions constitution devolution responsible'],
    ['About', '/about/'], ['Contact us', '/about/contact/', 'tips concerns'], ['Careers and volunteering', '/about/careers/', 'jobs correspondents'], ['Partner with us', '/about/partners/', 'data licence research sponsorship'], ['Counties', '/counties/', 'Kisii Nyamira constituencies wards Gusii homeland'], ['Kisii County', '/counties/kisii/', 'population voters wards budget'], ['Nyamira County', '/counties/nyamira/', 'population facts'], ['Community', '/gusii/', 'Abagusii Gusii culture Ekegusii language archive'], ['The Abagusii', '/gusii/abagusii/', 'Gusii people history culture identity'], ['Clans', '/gusii/clans/', 'clan groups people tree Abagusii structure lineage family homestead'], ['Learn Ekegusii', '/gusii/language/learn/', 'lessons schools teachers learn Ekegusii children diaspora'], ['Land and nature', '/gusii/nature/', 'plants seeds animals farming practices traditional knowledge Knowledge Council consent benefit-sharing Nagoya'], ['Plants and trees', '/gusii/nature/plants-and-trees/', 'plants trees Knowledge Council approved entries'], ['Seeds and farming', '/gusii/nature/seeds-and-farming/', 'seeds crops indigenous farming Knowledge Council approved entries'], ['Animals', '/gusii/nature/animals/', 'animals birds insects livestock Knowledge Council approved entries'], ['Practices', '/gusii/nature/practices/', 'farming husbandry practices tools Knowledge Council approved entries'], ['History', '/gusii/history/', 'Abagusii history sources reading list Mayer LeVine Ochieng'], ['How we work', '/about/rules/', 'evidence labels corrections'],
    ['Corrections', '/about/corrections/', 'wrong figure mistake fix report correction log'], ['Right of reply', '/about/rules/#right-of-reply'], ['Glossary', '/about/glossary/'], ['Terms and reuse', '/about/rules/#terms'], ['Privacy', '/about/rules/#privacy'],
    ['Environment and climate', '/counties/environment/', 'rain rainfall rivers landslide flood forecast weather climate kenya met meteorological'],
    ['Environment alerts', '/counties/environment/alerts/', 'alert flood landslide storm weather advisory emergency notice'],
    ['National government', '/counties/government/national/', 'chief assistant chief police court ng-cdf national not county administration'],
    ['Elections', '/counties/government/elections/', 'iebc 2027 election date campaign period registered voters register vote ward constituency'],
    ['Assembly alerts', '/alerts/', 'alerts public participation notice sitting assembly breakdown weekly roundup deadline rss feed ics calendar kisii nyamira free'],
    ['Calendar', '/calendar/', 'dates calendar upcoming public participation assembly sitting budget deadline election ical ics phone'],
    ['Fact check', '/fact-check/', 'claims true false misleading verified'],
    ["What's working", '/whats-working/', 'stories evidence water road school health working'],
    ['People of the Gusii counties', '/people/', 'people profiles teachers farmers community consent'],
    ['Heritage', '/heritage/', 'places traditions soapstone culture Tabaka'],
  ];
  for (const [t, u, k] of pages) if (!planned.has(u)) add(t, u, k);
  for (const t of topics) if (!planned.has(topicPath[t.slug])) add(['health', 'education', 'farming', 'money'].includes(t.slug) ? `${t.title}, Nyamira County` : t.title, topicPath[t.slug], t.slug === 'open-data' ? `${t.question} licence licences download API CSV tier free company` : t.question);
  add('County budget and spending', '/counties/nyamira/money/', 'money budget spending pending bills revenue controller of budget absorption');
  // The county budget pages (decision #105): each department and programme can be found by name
  add(`Nyamira's budget ${FY}`, yearPath(), 'budget estimates ksh 100 staff pay wage bill development equitable share', 'Money');
  add(`The ${departmentCount} departments, ${FY}`, `${yearPath()}departments/`, 'departments votes ministries staff pay change', 'Money');
  add('What Nyamira County spent this year', '/counties/nyamira/money/spending/', 'spending absorption quarter report questions to ask unspent', 'Money');
  add('Where the money comes from', '/counties/nyamira/money/revenue/', 'revenue equitable share allocated received own source revenue fees grants', 'Money');
  add("Nyamira's money since 2013", '/counties/nyamira/money/budget-history/', 'history budget spending development pending bills since 2013', 'Money');
  add('Public money, by county', '/counties/money/', 'kisii nyamira county budget spending revenue contracts choose a county', 'Money');
  add("Kisii County's money since 2013", '/counties/kisii/money/', 'kisii history budget spending development pending bills own-source revenue since 2013 controller of budget', 'Money');
  // Health and Schools, both counties (decision #161)
  add('Health, Kisii and Nyamira', '/counties/health/', 'kisii nyamira health facilities dispensary hospital clinic county', 'Places');
  add('Schools, Kisii and Nyamira', '/counties/schools/', 'kisii nyamira schools colleges education county', 'Places');
  add('Health in Kisii County', '/counties/kisii/health/', 'kisii health facilities dispensary hospital clinic kmhfl ward', 'Places');
  add('Schools in Kisii County', '/counties/kisii/schools/', 'kisii schools colleges university library openstreetmap ward', 'Places');
  for (const d of departments()) {
    add(d.name, departmentPath(d.vote), `vote ${d.vote} ${d.short} department budget ${FY}`, `Department · vote ${d.vote}`);
    for (const p of d.programmes) add(p.name, programmePath(d.vote, p.slug), `${d.name} ${d.short} programme ${p.rows.map((r) => r.name ?? '').join(' ')}`, `Programme · ${d.short}`);
  }
  // Constituency pages, both counties (decision #160)
  for (const k of constituencies()) add(`${k.name} Constituency`, constituencyHref(k.county, k.name), `${countyBySlug[k.county].countyName} constituency wards registered voters`, `Constituency · ${countyBySlug[k.county].countyName}`);
  for (const w of wards) {
    add(`${w.name} Ward`, `/counties/wards/${w.slug}/`, `${w.subCounty} ${w.places.map((p) => p.name).join(' ')}`, 'Ward');
    for (const f of w.facilities) add(f.name, `/counties/places/${f.id.toLowerCase()}/`, `${f.id} ${f.category} ${f.subtype} ${w.name} ${w.subCounty}`, `Facility · ${f.category}`);
  }
  // Kisii facilities (decision #159): each is a place page under its own kis- id
  for (const p of kisiiPlaces) { const w = registerWard(p.wards[0]); add(p.name, `/counties/places/${p.id}/`, `${p.code} ${p.type} ${p.subtype} ${w.name} ${w.constituency} Kisii`, `Facility · ${p.type} · Kisii County`); }
  add('Roads', '/counties/map/#roads', 'roads bridges culverts road works money questions to ask', 'Places');
  for (const r of roads) {
    const where = r.wards.map(wardName).join(', ');
    add(r.name, roadPath(r.id), `${r.id} road ${subtypeLabel[r.subtype]} ${where}`, where ? `Road · ${where}` : 'Road');
  }
  // Seat holders link to the Administration page only: no profiles (decision #110)
  for (const l of [...leaders.county, ...leaders.national]) add(l.name, '/counties/government/offices/#nyamira', l.office, `${l.office} · Nyamira County`);
  for (const [slug, m] of Object.entries(leaders.mcas)) add(m.name, `/counties/government/offices/#ward-${slug}`, 'mca', `MCA, ${wards.find((w) => w.slug === slug)?.name}`);
  for (const l of [...kisiiLeaders.county, ...kisiiLeaders.national]) add(l.name, '/counties/government/offices/#kisii', l.office, `${l.office} · Kisii County`);
  for (const [slug, m] of Object.entries(kisiiLeaders.mcas)) add(m.name, `/counties/government/offices/#ward-${slug}`, 'mca kisii', `MCA, ${registerWard(slug)?.name} · Kisii County`);
  for (const f of F.fees) add(f.item, '/counties/nyamira/money/revenue/#fees', `${f.group} fee ${f.amountText}`, 'Fee');
  for (const p of W.projects) if (p.ward) add(p.name, `/counties/places/${p.projectId.toLowerCase()}/`, `${p.department} project ${p.fy}`, `Project in ${wards.find((w) => w.slug === p.ward)?.name}`);
  for (const e of await entries('explainers')) add(e.data.title, `/stories/explainers/${e.id}/`, e.data.summary ?? '', 'Explainer');
  for (const e of await entries('numbers')) add(`${e.data.figure} ${e.data.sentence}`, `/stories/number-of-the-week/#${e.id}`, e.data.explanation, 'Number of the week');
  // Fact checks, stories, people, heritage (Expansion 1.7)
  const live = (u) => !planned.has(u); // a planned or cut page is never a search result
  if (live('/fact-check/')) for (const e of await entries('factchecks')) add(`Fact check: ${e.data.claim}`, `/fact-check/#${e.id}`, `${e.data.rating} ${e.data.summary}`, 'Fact check');
  if (live('/whats-working/')) for (const e of await entries('stories')) add(e.data.title, `/whats-working/#${e.id}`, `${e.data.sector} ${e.data.ward ?? ''}`.trim(), "What's working");
  if (live('/people/')) for (const e of await entries('people')) add(e.data.name, `/people/#${e.id}`, `${e.data.role} ${e.data.ward ?? ''}`.trim(), 'People');
  if (live('/heritage/')) for (const e of await entries('heritage')) add(e.data.title, `/heritage/#${e.id}`, `${e.data.place ?? ''} ${e.data.ward ?? ''}`.trim(), 'Heritage');
  // Alerts (Expansion 1.8)
  const { alertItems } = await import('../lib/alerts.js');
  if (live('/counties/environment/alerts/')) for (const e of await alertItems()) add(e.data.title, `/counties/environment/alerts/${e.id}/`, `${e.data.summary} ${e.data.wards.join(' ')}`, `Alert · ${e.data.level}`);
  // Ekegusii language entries (decision #129): each word or phrase is searchable by its Ekegusii term and English translation
  const { languageItems } = await import('../lib/language.js');
  // Clan groups, in alphabetical order: the name only, as the sources give it (decision #152)
  for (const g of clanGroups()) add(`${g.name} clan group`, `/gusii/clans/${g.slug}/`, 'clan group to confirm', 'Clan group');
  // The Ekegusii dictionary (docs/DICTIONARY_PAGES.md): the page, and each checked entry by its headword and meanings
  const { dictionaryEntries, entryPath } = await import('../lib/dictionary.js');
  add('Ekegusii dictionary', '/gusii/language/dictionary/', 'dictionary words meanings english kiswahili ekegusii checked fluent speakers', 'Page');
  for (const e of dictionaryEntries()) add(`${e.headword.as_written}: ${e.meaning_en}`, entryPath(e), `${e.headword.spelling} ${e.meaning_sw ?? ''}`.trim(), 'Ekegusii dictionary');
  for (const e of await languageItems()) add(`${e.data.term} — ${e.data.translationEn}`, `/gusii/language/words/#cat-${e.data.category}`, `${e.data.translationSw ?? ''} ${e.data.usageExample ?? ''} ${e.data.category}`.trim(), 'Ekegusii');
  // Tool pages
  if (live('/ask/')) add('Ask Nyamira', '/ask/', 'right to information article 35 access to information request county government', 'Tool');
  if (live('/take-part/submission/')) add('Submission helper', '/take-part/submission/', 'budget hearing petition county assembly submission public participation', 'Tool');
  add('Budget simulator', '/counties/nyamira/money/budget-simulator/', 'budget sectors spending move money development recurrent simulator', 'Tool');
  return new Response(JSON.stringify(items));
}
