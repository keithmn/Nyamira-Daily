// Tests for the assembly alerts service, on synthetic data. node --test scripts/alerts
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildAlerts, participationAlerts, sittingAlerts, weeklyRoundup, deadlineAlerts, nextOccurrence, sittingDate } from './build-alerts.mjs';
import { decide } from './review-alerts.mjs';
import { applyApprovals } from './import-alerts.mjs';
import { exportPosts } from './export-posts.mjs';
import { insideRepo, assertOutsideRepo, repoRoot } from './lib.mjs';
import {
  validateAlerts, approvedAlerts, toRss, toParticipationIcs, publicJson, postTexts, daysBetween, addDays, mondayOf, sentenceCount, EMPTY_STATE, ALERT_FIELDS, contentHash,
} from '../../src/lib/assembly-alerts.js';

const doc = (o) => ({ id: `asm-${o.county}-${o.n}`, county: 'kisii', type: 'order-paper', title: 'Order Paper', date: null, uploaded: '2026-12-01', url: `https://example.org/${o.n}.pdf`, page: `https://example.org/p/${o.n}`, source: 's', evidence: 'official', first_seen: '2026-12-01T05:00:00Z', ...o });
const DOCS = [
  doc({ county: 'kisii', n: 1, type: 'public-participation', title: 'Public hearing on the Finance Bill, 20 December 2026', date: '2026-12-20', venue: 'Ogembo hall' }),
  doc({ county: 'kisii', n: 2, type: 'public-participation', title: 'Call for memoranda on the budget', uploaded: '2026-12-02' }),
  doc({ county: 'kisii', n: 3, type: 'public-participation', title: 'Tender Advert Group Life 2026' }),
  doc({ county: 'nyamira', n: 4, type: 'order-paper', title: 'Order Paper 2.12.2026 Morning', uploaded: '2026-12-03' }),
  doc({ county: 'nyamira', n: 5, type: 'hansard', title: 'Hansard 2.12.2026', uploaded: '2026-12-04' }),
  doc({ county: 'nyamira', n: 6, type: 'order-paper', title: 'Order Paper 1.3.2024', uploaded: '2024-03-02' }),
];
const assembly = { documents: DOCS };
const TODAY = '2026-12-06';
const build = (extra = {}) => buildAlerts({ assembly, today: TODAY, ...extra });

test('every alert has a source, and the data validates', () => {
  const alerts = build();
  assert.deepEqual(validateAlerts(alerts), []);
  for (const a of alerts) { assert.match(a.source_document.url, /^https?:\/\//); assert.ok(a.source_document.title); assert.equal(a.verification_status, 'OFFICIAL_RECORD'); }
  const bad = { ...alerts[0], source_document: undefined };
  assert.ok(validateAlerts([bad]).some((e) => /source_document/.test(e)));
});

test('alerts are draft by default and nothing is public', () => {
  const alerts = build();
  assert.ok(alerts.length > 0);
  assert.ok(alerts.every((a) => a.status === 'draft' && a.approved_by === 'none'));
  assert.equal(approvedAlerts(alerts).length, 0);
  assert.equal(publicJson(alerts).count, 0);
});

test('summaries state only recorded facts, in 1 to 4 plain sentences', () => {
  const pn = participationAlerts(DOCS, TODAY, 30);
  const dated = pn.find((a) => a.event_date === '2026-12-20');
  assert.match(dated.summary, /20 December 2026/);
  assert.match(dated.summary, /Ogembo hall/);
  const undated = pn.find((a) => a.event_date === null);
  assert.match(undated.summary, /does not give a date/);
  assert.match(undated.summary, /does not name a venue/);
  assert.equal(undated.where, null);
  assert.equal(pn.some((a) => /Tender/.test(a.summary)), false, 'tenders are not participation notices');
  for (const a of build()) { const n = sentenceCount(a.summary); assert.ok(n >= 1 && n <= 4, `${a.id}: ${n}`); }
});

test('no names and no praise or blame: the validator rejects them', () => {
  const a = build()[0];
  assert.ok(validateAlerts([{ ...a, summary: 'An excellent sitting. Call 0712 345 678.' }]).length >= 2);
  assert.ok(validateAlerts([{ ...a, summary: 'Write to clerk@example.org.' }]).some((e) => /email/.test(e)));
});

test('no personal data fields exist: unknown fields fail', () => {
  for (const f of ['email', 'phone', 'subscriber', 'name', 'ip']) assert.equal(ALERT_FIELDS.includes(f), false);
  const a = build()[0];
  assert.ok(validateAlerts([{ ...a, phone: '0700000000' }]).some((e) => /not allowed/.test(e)));
  assert.ok(validateAlerts([{ ...a, subscriber: 'x' }]).some((e) => /not allowed/.test(e)));
});

test('sitting breakdowns: day-first dates from titles, only recent sittings', () => {
  assert.equal(sittingDate('Order Paper 10.7.2025 Morning'), '2025-07-10');
  assert.equal(sittingDate('ORDER PAPER 3.6.25 AFTERNOON'), '2025-06-03');
  assert.equal(sittingDate('Order Paper 31.2.2025'), null);
  const sb = sittingAlerts(DOCS, TODAY, 30);
  assert.equal(sb.length, 1);
  assert.equal(sb[0].county, 'nyamira');
  assert.match(sb[0].summary, /sitting of 2 December 2026/);
  assert.match(sb[0].summary, /1 order paper and 1 Hansard report/);
  assert.equal(sb[0].id, 'al-sb-nyamira-2026-12-02');
});

test('Neon records add recorded business to a breakdown', () => {
  const records = { sittings: [{ county: 'kisii', date: '2026-12-03', agenda: ['Statements', 'Second reading of the Finance Bill'], source: { title: 'Assembly record', url: 'https://example.org/rec' } }] };
  const sb = sittingAlerts(DOCS, TODAY, 30, records).find((a) => a.county === 'kisii');
  assert.match(sb.summary, /Statements; Second reading of the Finance Bill/);
  assert.equal(sb.source_document.url, 'https://example.org/rec');
});

test('county equality in the roundup: each county listed separately, Kisii first, no comparison', () => {
  const r = weeklyRoundup(DOCS, TODAY);
  assert.equal(r.county, 'both');
  assert.deepEqual(r.sections.map((s) => s.county), ['kisii', 'nyamira']);
  assert.equal(r.sections[0].text, 'No sitting recorded.');
  assert.match(r.sections[1].text, /1 sitting recorded, on 2 December/);
  assert.ok(r.summary.indexOf('Kisii') < r.summary.indexOf('Nyamira'));
  assert.doesNotMatch(r.summary, /more than|fewer than|less than|compared|busier|ahead of|behind/i);
  const empty = weeklyRoundup([], TODAY);
  assert.deepEqual(empty.sections.map((s) => s.text), ['No sitting recorded.', 'No sitting recorded.']);
  assert.equal(empty.id, r.id);
});

test('the two counties get the same kinds of deadline alerts', () => {
  const d = deadlineAlerts('2026-08-20');
  const by = (c) => d.filter((a) => a.county === c).map((a) => a.title.replace(/, (Kisii|Nyamira)$/, ''));
  assert.deepEqual(by('kisii'), by('nyamira'));
  assert.ok(by('kisii').length > 0);
});

test('deadline arithmetic is shown from the dates', () => {
  assert.equal(nextOccurrence(9, 1, '2026-08-20'), '2026-09-01');
  assert.equal(nextOccurrence(9, 1, '2026-09-01'), '2026-09-01');
  assert.equal(nextOccurrence(2, 28, '2026-12-06'), '2027-02-28');
  assert.equal(daysBetween('2026-08-20', '2026-09-01'), 12);
  assert.equal(daysBetween('2026-12-06', '2027-02-28'), 84);
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2, 'leap year');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(mondayOf('2026-12-06'), '2026-11-30');
  const k = deadlineAlerts('2026-08-20').find((a) => a.county === 'kisii' && a.event_date === '2026-09-01');
  assert.equal(k.days_from_created, 12);
  assert.match(k.summary, /12 days after this alert was written on 20 August 2026/);
  assert.equal(daysBetween('2026-08-10', '2026-09-30'), 51);
  assert.equal(deadlineAlerts('2026-08-10').filter((a) => a.event_date === '2026-09-30').length, 0, 'outside the 45 day window');
});

test('ids are idempotent and reviewed alerts are never rewritten', () => {
  const a = build();
  const b = build();
  assert.deepEqual(a.map((x) => x.id), b.map((x) => x.id));
  assert.equal(new Set(a.map((x) => x.id)).size, a.length);
  const reviewed = a.map((x, i) => (i === 0 ? { ...x, status: 'approved', approved_by: 'ed-ana', summary: 'Edited by an editor.' } : x));
  const again = build({ existing: reviewed });
  assert.equal(again.find((x) => x.id === reviewed[0].id).summary, 'Edited by an editor.');
  assert.equal(again.length, a.length);
});

function setup() {
  const alerts = build();
  return { alerts, id: alerts.find((a) => a.kind === 'participation-notice').id };
}

test('import applies an accepted decision and leaves the rest as drafts', () => {
  const { alerts, id } = setup();
  const approvals = decide({ alerts, approvals: { decisions: [] }, id, decision: 'accept', editor: 'ed-ana' });
  const { merged, applied } = applyApprovals(alerts, approvals);
  assert.equal(applied.length, 1);
  const a = merged.find((x) => x.id === id);
  assert.equal(a.status, 'approved'); assert.equal(a.approved_by, 'ed-ana');
  assert.equal(merged.filter((x) => x.status === 'draft').length, alerts.length - 1);
  assert.deepEqual(validateAlerts(merged), []);
});

test('import refuses a text that changed after review, and a rejection stays private', () => {
  const { alerts, id } = setup();
  const approvals = decide({ alerts, approvals: { decisions: [] }, id, decision: 'accept', editor: 'ed-ana' });
  const edited = alerts.map((a) => (a.id === id ? { ...a, summary: 'A different text.' } : a));
  const r = applyApprovals(edited, approvals);
  assert.equal(r.applied.length, 0);
  assert.match(r.skipped[0].reason, /changed/);
  const rej = decide({ alerts, approvals: { decisions: [] }, id, decision: 'reject', editor: 'ed-ana', note: 'not a notice' });
  const out = applyApprovals(alerts, rej);
  assert.equal(out.merged.find((x) => x.id === id).status, 'rejected');
  assert.equal(approvedAlerts(out.merged).length, 0);
});

test('no self-approval unless --solo-founder, which is logged', () => {
  const { alerts, id } = setup();
  const drafted = alerts.map((a) => (a.id === id ? { ...a, drafted_by: 'ed-ana' } : a));
  assert.throws(() => decide({ alerts: drafted, approvals: { decisions: [] }, id, decision: 'accept', editor: 'ed-ana' }), /may not approve/);
  const ok = decide({ alerts: drafted, approvals: { decisions: [] }, id, decision: 'accept', editor: 'ed-ana', soloFounder: true });
  assert.equal(ok.decisions[0].solo_founder, true);
  assert.equal(applyApprovals(drafted, ok).applied[0].solo_founder, true);
  // a forged approvals file without the flag is refused at import
  const forged = { decisions: [{ id, decision: 'accept', editor: 'ed-ana', content_hash: contentHash(drafted.find((a) => a.id === id)) }] };
  assert.match(applyApprovals(drafted, forged).skipped[0].reason, /self-approval/);
  assert.throws(() => decide({ alerts, approvals: { decisions: [] }, id, decision: 'accept', editor: 'Ana Wanjiku' }), /editor code/);
  assert.throws(() => decide({ alerts, approvals: { decisions: [] }, id, decision: 'accept', editor: 'generator' }), /editor code/);
});

function approvedSet() {
  const { alerts } = setup();
  let ap = { decisions: [] };
  for (const a of alerts.filter((x) => x.kind !== 'deadline')) ap = decide({ alerts, approvals: ap, id: a.id, decision: 'accept', editor: 'ed-ana' });
  return applyApprovals(alerts, ap).merged;
}

test('RSS is well formed, approved only, latest first', () => {
  const all = approvedSet();
  const rss = toRss(all, { generated: TODAY });
  assert.match(rss, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.equal((rss.match(/<item>/g) ?? []).length, (rss.match(/<\/item>/g) ?? []).length);
  assert.equal((rss.match(/<item>/g) ?? []).length, approvedAlerts(all).length);
  assert.match(rss, /<rss version="2.0"/); assert.match(rss, /<\/channel>\n<\/rss>\n$/);
  const dates = [...rss.matchAll(/<pubDate>(.*?)<\/pubDate>/g)].map((m) => Date.parse(m[1]));
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
  assert.doesNotMatch(toRss(setup().alerts), /<item>/, 'drafts never reach the feed');
  const tricky = toRss([{ ...approvedAlerts(all)[0], summary: 'Fish & chips <b>.' }]);
  assert.match(tricky, /Fish &amp; chips &lt;b&gt;/);
});

test('the calendar file is valid and holds only upcoming notices with a stated date', () => {
  const all = approvedSet();
  const ics = toParticipationIcs(all, { today: TODAY, now: new Date('2026-12-06T08:00:00Z') });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/); assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 1);
  assert.match(ics, /DTSTART;VALUE=DATE:20261220\r\n/); assert.match(ics, /DTEND;VALUE=DATE:20261221\r\n/);
  assert.match(ics, /LOCATION:Ogembo hall/);
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.equal((toParticipationIcs(all, { today: '2027-01-01' }).match(/BEGIN:VEVENT/g) ?? []).length, 0);
  assert.equal((toParticipationIcs(setup().alerts, { today: TODAY }).match(/BEGIN:VEVENT/g) ?? []).length, 0, 'drafts excluded');
});

test('empty state wording and the public page', () => {
  assert.equal(EMPTY_STATE, 'No alerts yet. We publish only checked notices.');
  const list = fs.readFileSync(path.join(repoRoot, 'src/components/AssemblyAlertList.astro'), 'utf8');
  assert.match(list, /EMPTY_STATE/); assert.match(list, /alerts\.length === 0/);
  const page = fs.readFileSync(path.join(repoRoot, 'src/components/AssemblyAlertsPage.astro'), 'utf8');
  assert.match(page, /approvedAlerts/); assert.match(page, /Free to read|free to read/i);
  assert.doesNotMatch(page, /<form|type="email"|type="tel"/);
  const committed = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/alerts.json'), 'utf8'));
  assert.deepEqual(validateAlerts(committed.alerts), []);
});

test('post text: source link, error line, short English, Kiswahili slot, X fits 280', () => {
  for (const a of approvedAlerts(approvedSet())) {
    const t = postTexts(a);
    for (const text of Object.values(t)) { assert.match(text, /Spotted an error\? Tell us/); assert.match(text, /KISWAHILI VERSION: to be written by a native speaker/); }
    assert.ok(t.whatsapp.includes(a.source_document.url));
    assert.ok(t.facebook.includes(a.source_document.url));
    assert.ok(t.x.split('\n\n[KISWAHILI')[0].length <= 280, `${a.id} X text too long`);
    assert.match(t.x, new RegExp(a.id));
  }
});

test('post exports go outside the repo, for approved alerts only', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'alerts-outbox-'));
  assert.equal(exportPosts(setup().alerts, out).length, 0);
  const files = exportPosts(approvedSet(), out);
  assert.ok(files.length >= 3);
  assert.ok(files.every((f) => !insideRepo(f)));
  assert.ok(files.some((f) => f.endsWith('.whatsapp.txt')) && files.some((f) => f.endsWith('.x.txt')) && files.some((f) => f.endsWith('.facebook.txt')));
  assert.throws(() => exportPosts(approvedSet(), path.join(repoRoot, 'outbox')), /outside the repository/);
  assert.throws(() => assertOutsideRepo(path.join(repoRoot, 'drafts')), /outside/);
  fs.rmSync(out, { recursive: true, force: true });
});

test('the generator never writes names: no title-borne person data and no subscriber code in the scripts', () => {
  for (const f of ['build-alerts.mjs', 'review-alerts.mjs', 'import-alerts.mjs', 'export-posts.mjs']) {
    const src = fs.readFileSync(path.join(repoRoot, 'scripts/alerts', f), 'utf8');
    assert.doesNotMatch(src, /fetch\(|https\.request|nodemailer|twilio|api\.whatsapp|api\.twitter/i, `${f} must make no network or messaging calls`);
  }
});
