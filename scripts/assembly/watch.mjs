// County assembly watcher (decision #138). Checks the official websites of the County Assembly of Nyamira
// (nyamiraassembly.go.ke, Joomla with Phoca Download) and the County Assembly of Kisii (kisiiassembly.go.ke,
// WordPress with its public REST API) for order papers, Hansard, votes and proceedings, bills, public
// participation notices and committee reports. For each document it records the title, the dates the assembly
// gives (in the title, and the upload date its site shows), the type, the link, the county and when we first saw it,
// in src/data/living/assembly.json. Nothing is downloaded: every row is a link to the assembly's own file.
//
// Then it writes:
//   - alerts: public participation notices; the sitting date and venue only where the source states them;
//   - a weekly digest draft for an editor in drafts/assembly/<year>-W<week>.md (DRAFT, built from titles only).
//
// Polite: reads robots.txt first and skips disallowed paths, one request at a time with a pause between them
// (--delay, default 5 s), a page budget per run (--max-pages, default 45), and the User-Agent "GusiiDailyBot/0.1".
// Fails soft: a site that cannot be reached or read is recorded in `checks` with the reason, and the run goes on.
//
//   node scripts/assembly/watch.mjs                      # check both sites, update assembly.json, write the digest
//   node scripts/assembly/watch.mjs --county kisii       # one county
//   node scripts/assembly/watch.mjs --dry-run            # check and print, write nothing
//   node scripts/assembly/watch.mjs --digest-only        # rebuild the digest from assembly.json, no network
//   node scripts/assembly/watch.mjs --strict             # exit 1 if any source failed (for CI alerts)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { TYPES, validateAssembly, dateInTitle, isParticipationNotice, venueIn, cadence } from '../../src/lib/assembly.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA_FILE = path.join(root, 'src', 'data', 'living', 'assembly.json');
export const DIGEST_DIR = path.join(root, 'drafts', 'assembly');
export const USER_AGENT = 'GusiiDailyBot/0.1';

// --- the sources --------------------------------------------------------------------------------------
// Checked by hand on 28 Nov 2026. Neither site has a separate "votes and proceedings" listing; if one appears,
// add it here with type 'votes-proceedings'.
export const SOURCES = [
  {
    county: 'nyamira', name: 'County Assembly of Nyamira website', base: 'https://nyamiraassembly.go.ke', kind: 'phoca',
    pages: [
      { type: 'hansard', index: '/index.php/hansard.html' },
      { type: 'order-paper', index: '/index.php/order-paper.html' },
      { type: 'order-paper', table: '/index.php/assembly-business/order-paper.html' },
      { type: 'bill', index: '/index.php/assembly-business/bills.html' },
      { type: 'committee-report', index: '/index.php/resource-center/committee-reports.html', undated: true },
      { type: 'public-participation', links: '/index.php/get-involved/e-participation-forum/man.html' },
      { type: 'public-participation', links: '/index.php/get-involved/e-participation-forum/north.html' },
      { type: 'public-participation', links: '/index.php/get-involved/e-participation-forum/nyam.html' },
    ],
  },
  {
    county: 'kisii', name: 'County Assembly of Kisii website', base: 'https://kisiiassembly.go.ke', kind: 'wordpress',
    // WordPress category slug -> our type
    categories: {
      'order-paper': 'order-paper', hansard: 'hansard', bills: 'bill', 'bill-tracker': 'bill', 'enacted-bills': 'bill',
      'public-participation': 'public-participation', committee: 'committee-report', sc: 'committee-report', adc: 'committee-report',
    },
  },
];

// Categories that hold tenders, jobs or procurement papers, not assembly business
export const SKIP_CATEGORY = /supply chain|tender|vacanc|career/i;

// --- small helpers ------------------------------------------------------------------------------------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' };
export const decode = (s) => String(s ?? '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] ?? m;
});
export const textOf = (html) => decode(String(html ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const abs = (href, base) => { try { return new URL(decode(href), base).href; } catch { return null; } };
export const docId = (county, url) => `asm-${county}-${crypto.createHash('sha1').update(url).digest('hex').slice(0, 10)}`;
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
// "03 August 2026" (Phoca's upload date) -> 2026-08-03
export function phocaDate(s) {
  const m = String(s ?? '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!m || !MONTHS[m[2].toLowerCase()]) return null;
  return `${m[3]}-${String(MONTHS[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
const isDoc = (href) => /\.(pdf|docx?|xlsx?|pptx?)(\?|#|$)/i.test(href) || /[?&]download=\d+/i.test(href) || /\/phocadownload\//i.test(href) || /download-attachments\/includes\/download\.php/i.test(href);

// --- robots.txt ---------------------------------------------------------------------------------------
// The rules for our agent: the group for "GusiiDailyBot" if there is one, otherwise the "*" group.
export function parseRobots(text) {
  const groups = []; let current = null; let lastWasAgent = false;
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(); const val = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(val.toLowerCase()); lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (key === 'allow' || key === 'disallow')) current.rules.push({ allow: key === 'allow', path: val });
    }
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== '*' && USER_AGENT.toLowerCase().startsWith(a)));
  return (mine ?? groups.find((g) => g.agents.includes('*')))?.rules ?? [];
}
// Longest matching rule wins; Allow wins a tie; an empty Disallow allows everything.
export function allowed(rules, pathAndQuery) {
  let best = null;
  for (const r of rules) {
    if (!r.path) continue;
    const re = new RegExp('^' + r.path.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$'));
    if (re.test(pathAndQuery) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return !best || best.allow;
}

// --- a polite fetcher ---------------------------------------------------------------------------------
export function makeFetcher({ delayMs = 5000, maxPages = 45, timeoutMs = 60000, fetchImpl = globalThis.fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {} } = {}) {
  const robots = new Map(); let last = 0; let used = 0;
  async function raw(url) {
    if (used >= maxPages) throw new Error(`page budget of ${maxPages} used up for this run`);
    const wait = last + delayMs - Date.now();
    if (last && wait > 0) await sleep(wait);
    used++; last = Date.now();
    log(`GET ${url}`);
    const res = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/json;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    last = Date.now();
    return res;
  }
  async function rulesFor(origin) {
    if (!robots.has(origin)) {
      let rules = [];
      try {
        const res = await raw(`${origin}/robots.txt`);
        if (res.ok) rules = parseRobots(await res.text());
        else if (res.status >= 500) rules = [{ allow: false, path: '/' }]; // server trouble: treat as "come back later"
      } catch (e) { rules = [{ allow: false, path: '/' }]; log(`robots.txt for ${origin} unreadable (${e.message}); skipping the site this run`); }
      robots.set(origin, rules);
    }
    return robots.get(origin);
  }
  async function get(url, as = 'text') {
    const u = new URL(url);
    if (!allowed(await rulesFor(u.origin), u.pathname + u.search)) throw new Error(`robots.txt does not allow ${u.pathname}${u.search}, or the site's robots.txt could not be read`);
    const res = await raw(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return as === 'json' ? res.json() : res.text();
  }
  return { get, used: () => used };
}

// --- Nyamira: Joomla + Phoca Download -----------------------------------------------------------------
const mainContent = (html) => {
  const s = String(html ?? '');
  const i = s.indexOf('ot-maincontent');
  if (i < 0) return s;
  const ends = ['Advertisement corner', 'id="oSidebar', 'id="ot-sidebar', 'oBottomBlock'].map((e) => s.indexOf(e, i)).filter((x) => x > 0);
  return s.slice(i, ends.length ? Math.min(...ends) : undefined);
};
// The category links on a Phoca section page: [{ name, url, year }]
export function phocaCategories(html, base) {
  const out = new Map();
  for (const m of String(html ?? '').matchAll(/<a\b[^>]*href="([^"]*\/category\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = abs(m[1], base); const name = textOf(m[2]);
    if (!url || !name || out.has(url)) continue;
    const y = name.match(/\b(19|20)\d{2}\b/);
    out.set(url, { name, url, year: y ? Number(y[0]) : null });
  }
  return [...out.values()];
}
// The files in a Phoca category page: [{ title, url, uploaded, filename }]
export function phocaFiles(html, base) {
  const files = [];
  const chunks = String(html ?? '').split(/<div class="pd-filebox">/).slice(1);
  for (const c of chunks) {
    const a = c.match(/<div class="pd-filename">[\s\S]*?<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    const url = abs(a[1], base); if (!url) continue;
    const details = decode(decode(c.match(/overlib\('([\s\S]*?)',\s*CAPTION/i)?.[1] ?? '').split("\\'").join("'"));
    const detailTitle = textOf(details.match(/class='pd-title'>([\s\S]*?)<\/div>/i)?.[1] ?? '');
    const uploaded = phocaDate(textOf(details.match(/class='pd-date-txt'>[^<]*<\/div>\s*<div class='pd-fl-m'>([\s\S]*?)<\/div>/i)?.[1] ?? ''));
    const filename = textOf(a[2]);
    files.push({ title: detailTitle || filename.replace(/\.(pdf|docx?|xlsx?)$/i, ''), url, uploaded, filename });
  }
  return files;
}
// Table rows that link a document (Nyamira's order paper table): [{ title, url }]
export function tableDocs(html, base) {
  const out = new Map();
  for (const row of mainContent(html).matchAll(/<tr\b[\s\S]*?<\/tr>/gi)) {
    const href = [...row[0].matchAll(/href="([^"]+)"/gi)].map((m) => m[1]).find(isDoc);
    if (!href) continue;
    const url = abs(href, base); if (!url || out.has(url)) continue;
    const cells = [...row[0].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => textOf(m[1])).filter((t) => t && !/^(pdf|p\s?d\s?f|download|\d+\.?)$/i.test(t));
    const title = cells.join(' · ') || decodeURIComponent(url.split('/').pop()).replace(/\.\w+$/, '');
    out.set(url, { title, url, uploaded: null });
  }
  return [...out.values()];
}
// Any document links in a page's main content: [{ title, url, context }]
export function linkedDocs(html, base) {
  const body = mainContent(html); const out = new Map();
  for (const m of body.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    if (!isDoc(m[1])) continue;
    const url = abs(m[1], base); if (!url || out.has(url)) continue;
    let title = textOf(m[2]);
    if (!title || /^(download|pdf|here|click here)$/i.test(title)) title = decodeURIComponent(url.split('/').pop().split('?')[0]).replace(/\.\w+$/, '');
    out.set(url, { title, url, uploaded: null, context: textOf(body) });
  }
  return [...out.values()];
}

async function checkPhoca(src, fetcher, { now, log }) {
  const found = []; const checks = [];
  const thisYear = Number(now.slice(0, 4));
  const note = (url, ok, n, error) => checks.push({ county: src.county, source: src.name, url, at: now, ok, found: n, ...(error ? { error } : {}) });
  for (const p of src.pages) {
    const pageUrl = src.base + (p.index ?? p.table ?? p.links);
    try {
      const html = await fetcher.get(pageUrl);
      if (p.table) { const docs = tableDocs(html, pageUrl); docs.forEach((d) => found.push({ ...d, type: p.type, page: pageUrl, filed_under: 'Order Papers' })); note(pageUrl, true, docs.length); continue; }
      if (p.links) { const docs = linkedDocs(html, pageUrl); docs.forEach((d) => found.push({ ...d, type: p.type, page: pageUrl, filed_under: 'E-participation forum' })); note(pageUrl, true, docs.length); continue; }
      // A section page: open its categories for this year and last year (or every category if they are not dated)
      const cats = phocaCategories(html, pageUrl).filter((c) => !SKIP_CATEGORY.test(c.name) && (c.year ? c.year >= thisYear - 1 : p.undated));
      note(pageUrl, true, 0);
      for (const c of cats) {
        try {
          const files = phocaFiles(await fetcher.get(c.url), c.url);
          files.forEach((f) => found.push({ ...f, type: p.type, page: c.url, filed_under: c.name }));
          note(c.url, true, files.length);
        } catch (e) { note(c.url, false, 0, e.message); log(`  ${c.url}: ${e.message}`); }
      }
    } catch (e) { note(pageUrl, false, 0, e.message); log(`  ${pageUrl}: ${e.message}`); }
  }
  return { found, checks };
}

// --- Kisii: WordPress REST API ------------------------------------------------------------------------
async function checkWordpress(src, fetcher, { now, log, perCategory = 20 }) {
  const found = []; const checks = [];
  const note = (url, ok, n, error) => checks.push({ county: src.county, source: src.name, url, at: now, ok, found: n, ...(error ? { error } : {}) });
  const catUrl = `${src.base}/wp-json/wp/v2/categories?per_page=100&slug=${Object.keys(src.categories).join(',')}&_fields=id,slug,name`;
  let cats = [];
  try { cats = await fetcher.get(catUrl, 'json'); note(catUrl, true, cats.length); } catch (e) { note(catUrl, false, 0, e.message); log(`  ${catUrl}: ${e.message}`); return { found, checks }; }
  for (const c of cats) {
    const url = `${src.base}/wp-json/wp/v2/posts?categories=${c.id}&per_page=${perCategory}&orderby=date&order=desc&_fields=id,date,link,title,content`;
    try {
      const posts = await fetcher.get(url, 'json');
      // One request for the files attached to these posts (the documents themselves)
      let media = [];
      if (posts.length) {
        const mUrl = `${src.base}/wp-json/wp/v2/media?per_page=100&parent=${posts.map((p) => p.id).join(',')}&_fields=id,post,source_url,mime_type`;
        try { media = await fetcher.get(mUrl, 'json'); } catch (e) { log(`  ${mUrl}: ${e.message} (linking the posts instead)`); }
      }
      for (const p of posts) {
        const file = media.find((m) => m.post === p.id && m.source_url);
        const contentText = textOf(p.content?.rendered);
        found.push({ title: textOf(p.title?.rendered), url: file?.source_url ?? p.link, page: p.link, uploaded: String(p.date ?? '').slice(0, 10) || null, type: src.categories[c.slug], filed_under: decode(c.name), context: contentText });
      }
      note(url, true, posts.length);
    } catch (e) { note(url, false, 0, e.message); log(`  ${url}: ${e.message}`); }
  }
  return { found, checks };
}

// --- merging into the file ----------------------------------------------------------------------------
export function mergeDocuments(existing, found, { county, now, source }) {
  const byId = new Map(existing.map((d) => [d.id, d]));
  let added = 0;
  for (const f of found) {
    if (!f.url || !f.title || !TYPES[f.type]) continue;
    const id = docId(county, f.url);
    const prev = byId.get(id);
    const row = {
      id, county, type: f.type, title: f.title, filed_under: f.filed_under ?? null,
      date: dateInTitle(f.title), uploaded: f.uploaded ?? prev?.uploaded ?? null,
      url: f.url, page: f.page ?? null, source, evidence: 'official',
      first_seen: prev?.first_seen ?? now, last_seen: now,
      ...(venueIn(f.context) && f.type === 'public-participation' ? { venue: venueIn(f.context) } : {}),
    };
    if (!prev) added++;
    byId.set(id, row);
  }
  const docs = [...byId.values()].sort((a, b) => (b.date ?? b.uploaded ?? '').localeCompare(a.date ?? a.uploaded ?? '') || a.id.localeCompare(b.id));
  return { documents: docs, added };
}

// Public participation alerts: notices about a sitting or a call for memoranda. The sitting date is the one in the
// notice's title, and the venue only where the source wrote "Venue: ..."; otherwise they are null and the page
// and digest say "not stated in the listing". Upcoming = the stated date is today or later; a notice with no date
// stated stays on the list for 21 days after we first saw it, so an editor opens it and checks.
// "New to us" = the upload date the site shows, or, when it shows none, the first time we saw it outside the first
// run (the first run only records the backlog).
export const newSince = (d, from, firstRun) => (d.uploaded ? d.uploaded >= from : d.first_seen !== firstRun && d.first_seen.slice(0, 10) >= from);
export function buildAlerts(documents, today, firstRun = null) {
  const cutoff = new Date(Date.parse(today) - 21 * 86400000).toISOString().slice(0, 10);
  return documents
    .filter((d) => d.type === 'public-participation' && isParticipationNotice(d.title))
    .filter((d) => (d.date ? d.date >= today : newSince(d, cutoff, firstRun)))
    .map((d) => ({ doc: d.id, county: d.county, title: d.title, sitting_date: d.date, venue: d.venue ?? null, url: d.url, page: d.page, evidence: 'official', first_seen: d.first_seen }))
    .sort((a, b) => (a.sitting_date ?? '9999').localeCompare(b.sitting_date ?? '9999'));
}

// --- the weekly digest draft --------------------------------------------------------------------------
export function isoWeek(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return { year: d.getUTCFullYear(), week: Math.ceil(((d - yearStart) / 86400000 + 1) / 7) };
}
const countyName = { nyamira: 'Nyamira', kisii: 'Kisii' };
const human = (iso) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'date not stated');

export function buildDigest(data, today) {
  const { year, week } = isoWeek(today);
  const from = new Date(Date.parse(today) - 7 * 86400000).toISOString().slice(0, 10);
  const recent = data.documents.filter((d) => newSince(d, from, data.first_run) || (d.date && d.date > from && d.date <= today));
  const L = [];
  L.push(`# DRAFT: county assemblies, week ${week} of ${year}`, '');
  L.push('> **DRAFT. Needs an editor before anything is published.** Built by `scripts/assembly/watch.mjs` from the titles and dates the assemblies give on their own websites. Nothing below has been read from inside a document, and nothing is a claim about what was decided. Open each document before writing about it. Questions, not accusations; no party or candidate positions (docs/EDITORIAL_RULES.md).', '');
  L.push(`Week ending ${human(today)}. Evidence label for every link: **official** (the assembly's own website).`, '');
  L.push('## Ekegusii version', '', 'TODO(guz-reviewer): an Ekegusii version is written by a fluent writer from the final English text. Do not machine-translate.', '');

  L.push('## Public participation', '');
  if (!data.alerts.length) L.push('No public participation notices found this week on either website.', '');
  for (const a of data.alerts) L.push(`- **${countyName[a.county]}**: [${a.title}](${a.url}). Sitting date: ${a.sitting_date ? human(a.sitting_date) : 'not stated in the listing'}. Venue: ${a.venue ?? 'not stated in the listing'}.`);
  if (data.alerts.length) L.push('');

  L.push('## By sitting', '');
  if (!recent.length) L.push('No new documents found in the last seven days.', '');
  const bySitting = new Map();
  for (const d of recent) {
    const k = `${d.county}|${d.date ?? ''}`;
    if (!bySitting.has(k)) bySitting.set(k, []);
    bySitting.get(k).push(d);
  }
  const keys = [...bySitting.keys()].sort((a, b) => a.localeCompare(b));
  for (const k of keys) {
    const [county, date] = k.split('|');
    const docs = bySitting.get(k);
    L.push(`### ${countyName[county]}: ${date ? `sitting of ${human(date)}` : 'documents with no sitting date in the title'}`, '');
    const kinds = [...new Set(docs.map((d) => TYPES[d.type].toLowerCase()))];
    L.push(`What was on the agenda (from document titles only): the assembly posted ${docs.length} document${docs.length === 1 ? '' : 's'} (${kinds.join(', ')}). Titles as given:`, '');
    for (const d of docs) L.push(`- ${TYPES[d.type]}: [${d.title}](${d.url})${d.uploaded ? `, uploaded ${human(d.uploaded)}` : ''}${d.filed_under ? `, filed under "${d.filed_under}"` : ''}`);
    L.push('', 'Editor: TODO(editor) read the documents and write two neutral sentences, with the document as the source.', '');
  }

  L.push('## Website checks this run', '');
  const failed = data.checks.filter((c) => !c.ok);
  L.push(`${data.checks.length - failed.length} of ${data.checks.length} pages read.${failed.length ? ' Could not read:' : ''}`);
  for (const c of failed) L.push(`- ${countyName[c.county]}: ${c.url} (${c.error})`);
  L.push('');
  L.push('## Upload cadence so far', '', 'From the upload dates the websites show (Nyamira: Phoca\'s file date; Kisii: the post date). This tells us how often to check; it says nothing about how often the assemblies sit.', '');
  L.push('| County | Type | Uploads seen | Days with uploads | First | Latest | Typical gap (days) |', '|---|---|---|---|---|---|---|');
  for (const c of cadence(data.documents)) L.push(`| ${countyName[c.county]} | ${TYPES[c.type]} | ${c.uploads} | ${c.upload_days} | ${c.first} | ${c.last} | ${c.median_gap_days ?? '–'} |`);
  L.push('');
  return { name: `${year}-W${String(week).padStart(2, '0')}.md`, text: L.join('\n') };
}

// --- the run ------------------------------------------------------------------------------------------
export const emptyData = () => ({
  schema: 1,
  note: 'Written by scripts/assembly/watch.mjs (decision #138). Links to documents on the county assemblies\' own websites, with titles and dates as the assemblies give them. date: the date in the title (null if none); uploaded: the upload date the site shows. Never edit by hand; never add a document from anywhere else.',
  first_run: null, updated: null, documents: [], alerts: [], checks: [],
});

export async function run({ data = emptyData(), counties = ['nyamira', 'kisii'], fetcher, now = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), log = () => {} } = {}) {
  let documents = data.documents; const checks = []; const summary = [];
  for (const src of SOURCES.filter((s) => counties.includes(s.county))) {
    log(`${src.name} (${src.base})`);
    const { found, checks: c } = src.kind === 'phoca' ? await checkPhoca(src, fetcher, { now, log }) : await checkWordpress(src, fetcher, { now, log });
    const merged = mergeDocuments(documents, found, { county: src.county, now, source: src.name });
    documents = merged.documents; checks.push(...c);
    summary.push(`${src.county}: ${found.length} listed, ${merged.added} new, ${c.filter((x) => !x.ok).length} of ${c.length} pages failed`);
  }
  const keptChecks = data.checks.filter((c) => !counties.includes(c.county));
  const today = now.slice(0, 10);
  const out = { ...data, first_run: data.first_run ?? now, updated: today, documents, checks: [...keptChecks, ...checks] };
  out.alerts = buildAlerts(documents, today, out.first_run);
  const errors = validateAssembly(out);
  if (errors.length) throw new Error('assembly.json would be invalid: ' + errors.slice(0, 5).join('; '));
  return { data: out, summary };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const data = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) : emptyData();
  let result = { data, summary: [] };
  if (!args.includes('--digest-only')) {
    const counties = opt('--county') ? [opt('--county')] : ['nyamira', 'kisii'];
    const fetcher = makeFetcher({ delayMs: Number(opt('--delay', 5)) * 1000, maxPages: Number(opt('--max-pages', 45)), log: (s) => console.log(s) });
    result = await run({ data, counties, fetcher, log: (s) => console.log(s) });
    console.log(result.summary.join('\n'));
  }
  const digest = buildDigest(result.data, (result.data.updated ?? new Date().toISOString()).slice(0, 10));
  if (args.includes('--dry-run')) { console.log('\n' + digest.text); }
  else {
    fs.writeFileSync(DATA_FILE, JSON.stringify(result.data, null, 2) + '\n');
    fs.mkdirSync(DIGEST_DIR, { recursive: true });
    fs.writeFileSync(path.join(DIGEST_DIR, digest.name), digest.text);
    console.log(`Wrote ${path.relative(root, DATA_FILE)} (${result.data.documents.length} documents, ${result.data.alerts.length} alerts) and drafts/assembly/${digest.name}`);
  }
  if (args.includes('--strict') && result.data.checks.some((c) => !c.ok)) process.exit(1);
}
