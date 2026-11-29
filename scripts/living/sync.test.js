import assert from 'node:assert/strict';
import test from 'node:test';
import { validatePrices } from '../../src/lib/prices.js';
import { reviewerCode, photosFromPlaceVisits, mergePhotos, fromPlaceVisits, fromRoadChecks, fromMarketPrices, fromSheetEvents, fromSheetVideos, fromSiteReports, merge, resolveChain } from './sync.mjs';
import { validateEvents } from '../../src/lib/places.js';

process.env.REVIEWER_SALT = 'test-salt-not-a-secret';
const ok = { uid: 'validation_status_approved', by_whom: 'reviewer1' };
const visit = { _id: 11, today: '2026-11-20', _validation_status: ok, privacy_ok: 'OK', ward: 'esise', place: 'nym-f0006', status: 'open', condition: 'fair',
  services: 'outpatient immunisation', water_available: 'no', power_available: 'unknown', method: 'visit', video_id: 'AbCdEfGhIjK', notes: 'Spoke to Jane, phone 0700' };

test('only approved place visits with the privacy box ticked become events, and notes never do', () => {
  const { events } = fromPlaceVisits([visit, { ...visit, _id: 12, _validation_status: { uid: 'validation_status_on_hold' } }, { ...visit, _id: 13, privacy_ok: '' }]);
  assert.deepEqual(events.map((e) => e.field), ['status', 'condition', 'service:outpatient', 'service:immunisation', 'service:running-water']);
  assert.ok(events.every((e) => e.source === 'kobo:place-visit:11' && e.evidence === 'verified' && e.reviewed_by === reviewerCode('reviewer1') && e.video === 'AbCdEfGhIjK'));
  assert.ok(!JSON.stringify(events).includes('Jane') && !JSON.stringify(events).includes('0700'));
  assert.doesNotThrow(() => validateEvents(events));
});

test('a resident report is unverified, and a place not on the list goes to new places, not events', () => {
  const r = fromPlaceVisits([{ ...visit, method: 'resident-report' }]);
  assert.ok(r.events.every((e) => e.evidence === 'unverified'));
  const n = fromPlaceVisits([{ ...visit, place: 'new', new_place_name: 'Kebirigo Water Kiosk', new_place_type: 'Water' }]);
  assert.equal(n.events.length, 0);
  assert.equal(n.newPlaces[0].name, 'Kebirigo Water Kiosk');
});

test('road checks and market prices', () => {
  const { events } = fromRoadChecks([{ _id: 5, today: '2026-11-21', _validation_status: ok, privacy_ok: 'OK', ward: 'township', road: 'NYM-R0001', condition: 'impassable', passable_by: 'foot', drainage: 'blocked', works_seen: 'no', method: 'visit' }]);
  assert.deepEqual(events.map((e) => `${e.field}=${e.value}`), ['condition=impassable', 'service:passable-by-foot=yes', 'service:drains=blocked']);
  assert.doesNotThrow(() => validateEvents(events));
  const prices = fromMarketPrices([{ _id: 7, today: '2026-11-22', _validation_status: ok, privacy_ok: 'OK', ward: 'township', market: 'new', new_market_name: 'Nyamira market', method: 'visit',
    price: [{ 'price/item': 'maize', 'price/unit': 'kg', 'price/quantity': '1', 'price/price_ksh': '60', 'price/seller': 'trader' }] }]);
  assert.equal(prices[0].price_ksh, 60);
  assert.equal(prices[0].name, 'Nyamira market');
  assert.doesNotThrow(() => validatePrices(prices)); // chain, unit, item, date, source and label are all present
  assert.throws(() => validatePrices([{ ...prices[0], source: '' }]), /source/);
});

test('sheet rows count only once reviewed; videos must name real places', () => {
  const csv = 'place_id,field,value,observed_on,method,source,evidence,reviewed_by,video_id,note\nNYM-F0006,status,closed,2026-11-23,document,County letter,official,KM,,\nnym-f0007,status,open,2026-11-23,document,County letter,official,,,';
  const rows = fromSheetEvents(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].place, 'nym-f0006');
  assert.throws(() => fromSheetVideos('video_id,title,youtube_id,published_on,places,summary,reviewed_by\nv-1,T,AbCdEfGhIjK,2026-11-25,nym-x0000,S,KM'), /unknown place/);
});

test('each channel read replaces its own events; other channels are kept', () => {
  const old = [{ place: 'nym-f0006', field: 'status', value: 'open', observed_on: '2026-01-01', source: 'kobo:place-visit:1', via: 'kobo-place-visit' },
    { place: 'nym-f0006', field: 'status', value: 'closed', observed_on: '2026-02-01', source: 'Letter', via: 'sheet' }];
  const merged = merge(old, [], ['kobo-place-visit']);
  assert.deepEqual(merged.map((e) => e.via), ['sheet']);
});

test('the site\'s own reviewed reports become resident reports', () => {
  const ev = fromSiteReports([{ id: 'FO-1', facilityId: 'NYM-F0006', capability: 'Maternity care', status: 'reported-unavailable', observedOn: '2026-11-01', evidence: 'unverified' }],
    [{ id: 'RC-1', roadId: 'NYM-R0001', grade: 'poor', observedOn: '2026-11-02', evidence: 'unverified' }]);
  assert.deepEqual(ev.map((e) => `${e.place} ${e.field}=${e.value}`), ['nym-f0006 service:maternity-care=no', 'nym-r0001 condition=poor']);
});

test('a video keeps its links as address and label, and refuses a link off the site', () => {
  const head = 'video_id,title,youtube_id,published_on,places,links,summary,reviewed_by';
  const [v] = fromSheetVideos(`${head}\nv-1,T,AbCdEfGhIjK,2026-11-25,nym-f0006,/counties/places/nym-f0006/ Chepngombe Health Centre; /counties/nyamira/money/ Money,S,KM`);
  assert.deepEqual(v.links, [{ href: '/counties/places/nym-f0006/', label: 'Chepngombe Health Centre' }, { href: '/counties/nyamira/money/', label: 'Money' }]);
  assert.throws(() => fromSheetVideos(`${head}\nv-2,T,AbCdEfGhIjK,2026-11-25,,https://evil.example/ x,S,KM`), /site address/);
});

test('a record with a full, matching chain passes and is not marked derived', () => {
  const { events } = fromPlaceVisits([{ ...visit, county: 'nyamira', constituency: 'borabu', ward: 'esise' }]);
  assert.ok(events.every((e) => e.county === 'nyamira' && e.constituency === 'borabu' && e.ward === 'esise' && !e.chain_derived));
  const kisii = resolveChain({ county: 'kisii', constituency: 'Bonchari', ward: 'bomariba' }, 'x');
  assert.deepEqual(kisii, { county: 'kisii', constituency: 'bonchari', ward: 'bomariba' });
});

test('an older record with only a ward gets county and constituency from the register, marked derived', () => {
  const { events } = fromPlaceVisits([visit]);
  assert.ok(events.every((e) => e.county === 'nyamira' && e.constituency === 'borabu' && e.chain_derived === true));
  const [p] = fromMarketPrices([{ _id: 7, today: '2026-11-22', _validation_status: ok, privacy_ok: 'OK', ward: 'township', market: 'new', new_market_name: 'M', method: 'visit', price: [{ item: 'maize', unit: 'kg', quantity: '1', price_ksh: '60' }] }]);
  assert.equal(p.county, 'nyamira');
  assert.equal(p.chain_derived, true);
});

test('records that disagree with the register are refused with a clear message', () => {
  assert.throws(() => fromPlaceVisits([{ ...visit, county: 'kisii' }]), /place visit 11: ward Esise is in Nyamira County, not "kisii"/);
  assert.throws(() => fromRoadChecks([{ _id: 5, today: '2026-11-21', _validation_status: ok, privacy_ok: 'OK', road: 'NYM-R0001', ward: 'esise', constituency: 'bonchari', method: 'visit' }]), /not "bonchari"/);
  assert.throws(() => fromPlaceVisits([{ ...visit, ward: 'atlantis' }]), /not in the ward register/);
  assert.throws(() => fromPlaceVisits([{ ...visit, ward: '' }]), /ward is missing/);
});

test('profile fields from an approved visit become dated events; the contact needs the institution box', () => {
  const profile = { ...visit, opening_hours: ' Mon to Fri  8:00 to 17:00 ', institution_contact: '0700 000 000', contact_is_institution: 'OK', accessibility: 'step-free handrails' };
  const { events } = fromPlaceVisits([profile]);
  const by = Object.fromEntries(events.filter((e) => e.field.startsWith('profile:')).map((e) => [e.field, e.value]));
  assert.deepEqual(by, { 'profile:opening-hours': 'Mon to Fri 8:00 to 17:00', 'profile:contact': '0700 000 000', 'profile:accessibility': 'step-free handrails' });
  assert.doesNotThrow(() => validateEvents(events));
  const noBox = fromPlaceVisits([{ ...profile, contact_is_institution: '' }]).events;
  assert.ok(!noBox.some((e) => e.field === 'profile:contact'));
  assert.throws(() => validateEvents([{ ...events[0], field: 'profile:accessibility', value: 'jacuzzi' }]), /accessibility/);
});

test('the land chain is still checked on a visit with profile fields', () => {
  assert.throws(() => fromPlaceVisits([{ ...visit, opening_hours: '8 to 5', county: 'kisii' }]), /is in Nyamira County/);
});

test('photo references are pending and pseudonymous, need both confirmations, and never overwrite a review', () => {
  const sub = { ...visit, _submitted_by: 'jane.atieno', photo_outside: 'front-123.jpg', photo_caption: 'Main entrance', photo_alt: 'A building with a blue roof', photo_no_people: 'OK', photo_consent_ok: 'OK' };
  const ph = photosFromPlaceVisits([sub]);
  assert.equal(ph.length, 1);
  assert.equal(ph[0].status, 'pending');
  assert.match(ph[0].reporter_id, /^rep-[0-9a-f]{8}$/);
  assert.ok(!JSON.stringify(ph).includes('jane'));
  assert.equal(photosFromPlaceVisits([{ ...sub, photo_no_people: '' }]).length, 0);
  assert.equal(photosFromPlaceVisits([{ ...sub, photo_outside: '../x.jpg' }]).length, 0);
  assert.equal(photosFromPlaceVisits([{ ...sub, place: 'new' }]).length, 0);
  assert.equal(photosFromPlaceVisits([{ ...sub, _validation_status: { uid: 'validation_status_on_hold' } }]).length, 0);
  const reviewed = { ...ph[0], status: 'approved', reviewed_by: 'KM' };
  assert.deepEqual(mergePhotos([reviewed], ph), [reviewed]);
  assert.equal(mergePhotos([], ph)[0].status, 'pending');
});
