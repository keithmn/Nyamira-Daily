import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseRobots, allowed, phocaFiles, phocaCategories, tableDocs, linkedDocs, phocaDate, mergeDocuments, buildAlerts,
  buildDigest, run, makeFetcher, emptyData, docId, isoWeek, USER_AGENT,
} from './watch.mjs';
import { validateAssembly, dateInTitle, isParticipationNotice, venueIn, cadence } from '../../src/lib/assembly.js';
import live from '../../src/data/living/assembly.json' with { type: 'json' };

// Synthetic pages shaped like the two sites (no real documents)
const overlib = (title, date) => `onmouseover="return overlib('&lt;div style=\\'text-align:left;padding:5px\\'&gt;&lt;div class=\\'pd-title\\'&gt;${title}&lt;/div&gt;&lt;div class=\\'pd-date-txt\\'&gt;Date:&lt;/div&gt;&lt;div class=\\'pd-fl-m\\'&gt;${date}&lt;/div&gt;&lt;/div&gt;', CAPTION, 'Details');"`;
const phocaPage = (files) => `<div id="phoca-dl-category-box">${files.map(([name, href, title, date]) =>
  `<div class="pd-filebox"><div class="pd-filenamebox"><div class="pd-filename"><div class="pd-float"><a class="" href="${href}" >${name}</a></div></div></div><div class="pd-buttons"><a class="btn btn-info" ${overlib(title, date)} href="#">Details</a></div></div>`).join('')}</div>`;
const sectionPage = `<div id="ot-maincontent"><a href="/index.php/hansard/category/1-h2026.html">Hansard Reports 2026</a><a href="/index.php/hansard/category/2-h2025.html">Hansard Reports 2025</a><a href="/index.php/hansard/category/3-h2019.html">Hansard Reports 2019</a></div>`;

test('robots.txt: our group or *, longest rule wins, Allow wins ties', () => {
  const rules = parseRobots('User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n');
  assert.equal(allowed(rules, '/wp-admin/x'), false);
  assert.equal(allowed(rules, '/wp-admin/admin-ajax.php'), true);
  assert.equal(allowed(rules, '/wp-json/wp/v2/posts'), true);
  const mine = parseRobots('User-agent: *\nDisallow: /\n\nUser-agent: GusiiDailyBot\nDisallow: /private\n');
  assert.equal(allowed(mine, '/index.php'), true);
  assert.equal(allowed(mine, '/private/x'), false);
  assert.equal(allowed(parseRobots('User-agent: *\nDisallow:\n'), '/anything'), true);
  assert.equal(USER_AGENT, 'GusiiDailyBot/0.1');
});

test('Phoca pages: categories, files with the upload date, table rows and plain links', () => {
  const cats = phocaCategories(sectionPage, 'https://example.test/');
  assert.deepEqual(cats.map((c) => c.year), [2026, 2025, 2019]);
  const files = phocaFiles(phocaPage([['March 3 2026 at 2.30pm.pdf', '/x.html?download=9:march', 'March 3, 2026 at 2.30 p.m.', '05 March 2026']]), 'https://example.test/a/');
  assert.equal(files.length, 1);
  assert.equal(files[0].title, 'March 3, 2026 at 2.30 p.m.');
  assert.equal(files[0].uploaded, '2026-03-05');
  assert.equal(files[0].url, 'https://example.test/x.html?download=9:march');
  const rows = tableDocs('<div id="ot-maincontent"><table><tr><td>1.</td><td>Tuesday 3rd March 2026 at 9.30am</td><td>PDF</td><td><a href="/phocadownload/op.pdf">Download</a></td></tr><tr><td>2.</td><td>No link</td></tr></table></div>', 'https://example.test/');
  assert.deepEqual(rows.map((r) => r.title), ['Tuesday 3rd March 2026 at 9.30am']);
  const links = linkedDocs('<div id="ot-maincontent"><p>Venue: Manga Social Hall.</p><a href="/files/Notice%20One.pdf">Download</a><a href="/page.html">Not a document</a></div>', 'https://example.test/');
  assert.equal(links.length, 1);
  assert.equal(links[0].title, 'Notice One');
  assert.equal(phocaDate('3 August 2026'), '2026-08-03');
  assert.equal(phocaDate('soon'), null);
});

test('dates come from the title only and are never guessed', () => {
  assert.equal(dateInTitle('Monday 17th November 2025 at 10.00am'), '2025-11-17');
  assert.equal(dateInTitle('January 25 2026 at 10.00am.pdf'), '2026-01-25');
  assert.equal(dateInTitle('10th Septmember 2024'), '2024-09-10');
  assert.equal(dateInTitle('Order Paper 29th Feb Morning'), null, 'no year: no date');
  assert.equal(dateInTitle('31st February 2026'), null, 'impossible date');
  assert.equal(venueIn('Venue: Ekerenyo Social Hall. Time: 10am'), 'Ekerenyo Social Hall');
  assert.equal(venueIn('At Ekerenyo'), null);
  assert.ok(isParticipationNotice('PUBLIC HEARING / RECEIPT OF MEMORANDA'));
  assert.ok(!isParticipationNotice('Tender Advert Group Life 2026 Final'));
});

test('merging keeps the first-seen time, and alerts show only what the source states', () => {
  const t1 = '2026-11-20T08:00:00Z'; const t2 = '2026-11-28T08:00:00Z';
  const found = [
    { title: 'Public hearing on the Finance Bill 2 December 2026', url: 'https://example.test/a.pdf', type: 'public-participation', uploaded: '2026-11-19', context: 'Venue: County Hall' },
    { title: 'PUBLIC HEARING / RECEIPT OF MEMORANDA', url: 'https://example.test/b.pdf', type: 'public-participation', uploaded: '2026-11-19' },
    { title: 'Tender advert', url: 'https://example.test/c.pdf', type: 'public-participation', uploaded: '2026-11-19' },
    { title: 'Old notice of public hearing 3 March 2024', url: 'https://example.test/d.pdf', type: 'public-participation', uploaded: '2024-03-01' },
  ];
  const first = mergeDocuments([], found, { county: 'kisii', now: t1, source: 'test' });
  assert.equal(first.added, 4);
  const second = mergeDocuments(first.documents, found.slice(0, 1), { county: 'kisii', now: t2, source: 'test' });
  assert.equal(second.added, 0);
  const a = second.documents.find((d) => d.id === docId('kisii', 'https://example.test/a.pdf'));
  assert.equal(a.first_seen, t1);
  assert.equal(a.last_seen, t2);
  assert.equal(a.date, '2026-12-02');
  assert.equal(a.venue, 'County Hall');
  const alerts = buildAlerts(second.documents, '2026-11-28');
  assert.deepEqual(alerts.map((x) => x.title), ['Public hearing on the Finance Bill 2 December 2026', 'PUBLIC HEARING / RECEIPT OF MEMORANDA']);
  assert.equal(alerts[1].sitting_date, null);
  assert.equal(alerts[1].venue, null);
  assert.ok(alerts.every((x) => x.evidence === 'official'));
  assert.equal(buildAlerts(second.documents, '2026-12-30').length, 0, 'undated notices drop off after 21 days; past sittings are not upcoming');
});

function fakeSite(routes) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, ua: opts.headers['User-Agent'] });
    const r = routes[url];
    if (r instanceof Error) throw r;
    if (r === undefined) return new Response('not found', { status: 404 });
    return new Response(typeof r === 'string' ? r : JSON.stringify(r), { status: 200 });
  };
  return { fetchImpl, calls };
}

test('a run reads both sites politely, fails soft, and the file validates', async () => {
  const ny = 'https://nyamiraassembly.go.ke'; const ki = 'https://kisiiassembly.go.ke';
  const routes = {
    [`${ny}/robots.txt`]: 'User-agent: *\nDisallow: /index.php/resource-center/\n',
    [`${ny}/index.php/hansard.html`]: sectionPage,
    [`${ny}/index.php/hansard/category/1-h2026.html`]: phocaPage([['November 25 2026 at 9.30am.pdf', '/index.php/hansard/category/1-h2026.html?download=1:nov', 'November 25, 2026 at 9.30am', '27 November 2026']]),
    [`${ny}/index.php/hansard/category/2-h2025.html`]: new Error('socket hang up'),
    [`${ki}/robots.txt`]: 'User-agent: *\nDisallow: /wp-admin/\n',
    [`${ki}/wp-json/wp/v2/categories?per_page=100&slug=order-paper,hansard,bills,bill-tracker,enacted-bills,public-participation,committee,sc,adc&_fields=id,slug,name`]: [{ id: 231, slug: 'public-participation', name: 'Public participation' }],
    [`${ki}/wp-json/wp/v2/posts?categories=231&per_page=20&orderby=date&order=desc&_fields=id,date,link,title,content`]: [{ id: 7, date: '2026-11-27T13:23:46', link: `${ki}/notice/`, title: { rendered: 'PUBLIC HEARING &#8211; RECEIPT OF MEMORANDA' }, content: { rendered: '' } }],
    [`${ki}/wp-json/wp/v2/media?per_page=100&parent=7&_fields=id,post,source_url,mime_type`]: [{ id: 8, post: 7, source_url: `${ki}/wp-content/uploads/notice.pdf`, mime_type: 'application/pdf' }],
  };
  const { fetchImpl, calls } = fakeSite(routes);
  const sleeps = [];
  const fetcher = makeFetcher({ delayMs: 5000, fetchImpl, sleep: async (ms) => { sleeps.push(ms); } });
  const { data } = await run({ data: emptyData(), fetcher, now: '2026-11-28T06:00:00Z' });
  assert.deepEqual(validateAssembly(data), []);
  assert.ok(calls.every((c) => c.ua === 'GusiiDailyBot/0.1'));
  assert.ok(!calls.some((c) => c.url.includes('resource-center')), 'robots.txt disallow respected');
  assert.ok(sleeps.length > 0, 'pauses between requests');
  const hansard = data.documents.find((d) => d.type === 'hansard');
  assert.equal(hansard.date, '2026-11-25');
  assert.equal(hansard.uploaded, '2026-11-27');
  const notice = data.documents.find((d) => d.county === 'kisii');
  assert.equal(notice.url, `${ki}/wp-content/uploads/notice.pdf`);
  assert.equal(notice.title, 'PUBLIC HEARING – RECEIPT OF MEMORANDA');
  assert.equal(data.alerts.length, 1);
  const failed = data.checks.filter((c) => !c.ok);
  assert.ok(failed.some((c) => /socket hang up/.test(c.error)));
  assert.ok(failed.some((c) => /robots/.test(c.error)));
  assert.ok(failed.some((c) => /HTTP 404/.test(c.error)));

  const digest = buildDigest(data, '2026-11-28');
  assert.equal(digest.name, '2026-W48.md');
  assert.match(digest.text, /DRAFT/);
  assert.match(digest.text, /TODO\(guz-reviewer\)/);
  assert.match(digest.text, /not stated in the listing/);
  assert.match(digest.text, /sitting of 25 November 2026/);
  assert.doesNotMatch(digest.text, /corrupt|stole|looted/i);
  assert.ok(cadence(data.documents).length >= 2);
});

test('the page budget stops a run instead of hammering a site', async () => {
  const { fetchImpl } = fakeSite({ 'https://a.test/robots.txt': '', 'https://a.test/1': 'x', 'https://a.test/2': 'y' });
  const f = makeFetcher({ delayMs: 0, maxPages: 2, fetchImpl, sleep: async () => {} });
  await f.get('https://a.test/1');
  await assert.rejects(f.get('https://a.test/2'), /budget/);
});

test('ISO weeks, and the committed assembly.json is valid', () => {
  assert.deepEqual(isoWeek('2026-11-28'), { year: 2026, week: 48 });
  assert.deepEqual(isoWeek('2027-01-01'), { year: 2026, week: 53 });
  assert.deepEqual(validateAssembly(live), []);
  assert.ok(validateAssembly({ schema: 1, documents: [{ id: 'x', county: 'mombasa', type: 'memo', title: 't', url: 'ftp://x', source: 's', first_seen: 'today', evidence: 'verified' }] }).length >= 4);
});
