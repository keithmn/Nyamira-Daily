import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCalendar, validateCalendar, countyLabel, placeLabel, groupByMonth, dateText, toIcs, fold, NOT_STATED } from './calendar.js';

const empty = { documents: [], alerts: [] };
const none = { schema: 1, items: [] };
const steps = [
  { m: 9, d: 30, what: 'County Budget Review and Outlook Paper', note: 'n' },
  { m: 2, d: 28, what: 'County Fiscal Strategy Paper', note: 'n' },
];
const election = { electionDate: '2027-08-10' };
const run = (o = {}) => buildCalendar({ today: '2026-11-29', assembly: empty, steps, file: none, election, ...o });
const doc = (o) => ({ id: 'd1', county: 'kisii', type: 'order-paper', title: 'Order Paper 3 December 2026', date: '2026-12-03', page: 'https://k.example/p/', url: 'https://k.example/p.pdf', evidence: 'official', ...o });

test('past items are hidden, today and ranges still running are shown', () => {
  const a = { documents: [doc({ id: 'old', date: '2026-11-01' }), doc({ id: 'today', date: '2026-11-29' }), doc({ id: 'future', date: '2026-12-03' })], alerts: [] };
  const ids = run({ assembly: a }).map((i) => i.id);
  assert.ok(!ids.includes('sitting-old'));
  assert.ok(ids.includes('sitting-today') && ids.includes('sitting-future'));
  const mid = run({ today: '2027-06-15' }).map((i) => i.id);
  assert.ok(mid.includes('election-campaign-period'), 'a running range stays');
  assert.ok(!run({ today: '2027-08-11' }).some((i) => i.kind === 'election'));
});

test('budget deadlines roll to their next date, for both counties', () => {
  const items = run().filter((i) => i.kind === 'budget');
  assert.deepEqual(items.map((i) => i.date), ['2027-02-28', '2027-09-30']);
  assert.ok(items.every((i) => i.county === 'both' && i.domain === 'money' && i.evidence === 'official'));
  assert.equal(run({ today: '2026-09-30' }).find((i) => i.id.startsWith('budget-9-30')).date, '2026-09-30');
});

test('election dates match the elections page and are marked to confirm', () => {
  const day = run().find((i) => i.id === 'election-day');
  const camp = run().find((i) => i.id === 'election-campaign-period');
  assert.equal(day.date, '2027-08-10');
  assert.deepEqual([camp.date, camp.end], ['2027-05-29', '2027-08-07']);
  assert.equal(dateText(camp), '29 May to 7 August 2027 (date to confirm)');
  assert.equal(dateText(day), '10 August 2027 (date to confirm)');
  assert.ok(day.toConfirm && camp.toConfirm);
  assert.equal(day.domain, 'governance');
});

test('an undated notice says so, goes last, and never gets an invented date or venue', () => {
  const a = { documents: [], alerts: [{ doc: 'n1', county: 'nyamira', title: 'PUBLIC HEARING / RECEIPT OF MEMORANDA', sitting_date: null, venue: null, url: 'https://n.example/x.pdf', page: 'https://n.example/x/', evidence: 'official' }] };
  const items = run({ assembly: a });
  const last = items.at(-1);
  assert.equal(last.id, 'participation-n1');
  assert.equal(last.date, null);
  assert.equal(last.venue, null);
  assert.equal(dateText(last), NOT_STATED);
  assert.equal(last.note, NOT_STATED);
  assert.equal(groupByMonth(items).at(-1).label, NOT_STATED);
  assert.ok(!toIcs(items).includes('n1@'), 'an undated notice is not exported');
});

test('a participation notice with a stated date is dated; order papers without a date are skipped', () => {
  const a = { documents: [doc({ id: 'nodate', date: null })], alerts: [{ doc: 'n2', county: 'kisii', title: 'Public participation 9 December 2026', sitting_date: '2026-12-09', venue: 'Venue stated by the assembly', url: 'u', page: 'https://k.example/n/', evidence: 'official' }] };
  const items = run({ assembly: a });
  assert.ok(!items.some((i) => i.id === 'sitting-nodate'));
  const n = items.find((i) => i.id === 'participation-n2');
  assert.equal(n.date, '2026-12-09');
  assert.equal(n.venue, 'Venue stated by the assembly');
});

test('ceremonies without a council approval reference never render, and fail validation', () => {
  const file = { schema: 1, items: [
    { id: 'c1', title: 'Approved ceremony', kind: 'ceremony', date: '2027-01-10', county: 'nyamira', source: 's', source_url: 'https://x.example', evidence: 'official', council_approved_ref: 'KC-1' },
    { id: 'c2', title: 'No approval', kind: 'ceremony', date: '2027-01-11', county: 'nyamira', source: 's', source_url: 'https://x.example', evidence: 'official' },
    { id: 'm1', title: 'Market day', kind: 'market', date: '2027-01-12', county: 'kisii', ward: 'bomariba', source: 's', source_url: 'https://x.example', evidence: 'official' },
  ] };
  const ids = run({ file }).map((i) => i.id);
  assert.ok(ids.includes('ceremony-c1') && !ids.includes('ceremony-c2') && ids.includes('market-m1'));
  const errs = validateCalendar(file);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /council_approved_ref/);
  assert.equal(run({ file }).find((i) => i.id === 'ceremony-c1').domain, 'people-culture');
  assert.equal(run({ file }).find((i) => i.id === 'market-m1').domain, 'economy');
});

test('validation rejects bad dates, unknown counties and wards in the wrong county', () => {
  const bad = { schema: 1, items: [{ id: 'x', title: 't', kind: 'market', date: '2027-02-30', county: 'narok', ward: 'bomariba', source: 's', source_url: 'ftp://x', evidence: 'rumour' }] };
  const e = validateCalendar(bad).join(' | ');
  for (const w of ['real date', 'unknown county', 'source_url', 'evidence label']) assert.match(e, new RegExp(w));
  assert.match(validateCalendar({ schema: 1, items: [{ id: 'y', title: 't', kind: 'market', date: '2027-02-03', county: 'nyamira', ward: 'bomariba', source: 's', source_url: 'https://x.example', evidence: 'official' }] }).join(), /not in nyamira/);
  assert.deepEqual(validateCalendar(none), []);
});

test('ordering: by date, then id; undated last', () => {
  const items = run();
  const dated = items.filter((i) => i.date);
  assert.deepEqual(dated.map((i) => i.date), [...dated.map((i) => i.date)].sort());
  assert.deepEqual(items.map((i) => i.id), items.map((i) => i.id).slice().sort((a, b) => (items.find((x) => x.id === a).date ?? '9999').localeCompare(items.find((x) => x.id === b).date ?? '9999') || a.localeCompare(b)));
});

test('every item is labelled with a named county, never "the county" alone', () => {
  assert.equal(countyLabel('kisii'), 'Kisii County');
  assert.equal(countyLabel('nyamira'), 'Nyamira County');
  assert.equal(countyLabel('both'), 'Kisii and Nyamira counties');
  for (const i of run()) {
    assert.match(placeLabel(i), /Kisii|Nyamira/);
    assert.ok(i.domain && i.domainLabel && i.source && i.sourceUrl && i.evidence);
  }
  assert.equal(placeLabel({ county: 'kisii', ward: 'bomariba' }), 'Bomariba Ward, Kisii County');
});

test('grouped by month in order', () => {
  const g = groupByMonth(run());
  assert.deepEqual(g.map((x) => x.label).slice(0, 2), ['February 2027', 'May 2027']);
});

test('iCal: CRLF, UID, DTSTAMP, all-day events with an exclusive end', () => {
  const ics = toIcs(run(), { now: new Date('2026-11-29T10:00:00Z') });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics), 'every line ends with CRLF');
  assert.ok(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.match(ics, /DTSTAMP:20261129T100000Z/);
  assert.match(ics, /UID:election-day@gusiidaily\.org/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270810\r\nDTEND;VALUE=DATE:20270811/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270529\r\nDTEND;VALUE=DATE:20270808/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, run().filter((i) => i.date).length);
  const uids = ics.match(/^UID:.*$/gm);
  assert.equal(new Set(uids).size, uids.length);
  assert.match(ics, /URL:https:\/\/gusiidaily\.org\/counties\/government\/elections\//);
});

test('iCal escapes text and folds long lines without splitting characters', () => {
  const a = { documents: [], alerts: [{ doc: 'z', county: 'kisii', title: 'Hearing, with; commas\\and é ' + 'x'.repeat(120), sitting_date: '2026-12-09', venue: null, url: 'u', page: 'https://k.example/n/', evidence: 'official' }] };
  const ics = toIcs(run({ assembly: a }));
  assert.match(ics, /SUMMARY:Hearing\\, with\\; commas\\\\and/);
  assert.ok(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.equal(fold('a'.repeat(200)).split('\r\n').length, 3);
  assert.equal(toIcs([]).includes('BEGIN:VEVENT'), false);
});
