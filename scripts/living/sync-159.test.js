// Decision #159: held "Not on the list" visits, reviewer codes, and un-approved photos.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { reviewerCode, reconcilePhotos, mergeNewPlaces, fromPlaceVisits, fromRoadChecks } from './sync.mjs';

process.env.REVIEWER_SALT = 'test-salt-not-a-secret';
const CODE_OF_REVIEWER1 = reviewerCode('reviewer1');
const ok = { uid: 'validation_status_approved', by_whom: 'reviewer1' };
const visit = { _id: 11, today: '2026-11-20', _validation_status: ok, privacy_ok: 'OK', ward: 'esise', place: 'nym-f0006', status: 'open', condition: 'fair',
  services: 'outpatient immunisation', water_available: 'no', power_available: 'unknown', method: 'visit', notes: 'Spoke to Jane, phone 0700' };

test('a place not on the list keeps its status, condition, services, profile and photo references with the new place', () => {
  const sub = { ...visit, place: 'new', new_place_name: 'Kebirigo Water Kiosk', new_place_type: 'Water', opening_hours: ' 8 to 5 ', institution_contact: '0700 000 000', contact_is_institution: '1',
    accessibility: 'step-free handrails', _submitted_by: 'jane.atieno', photo_outside: 'front-9.jpg', photo_inside: '../bad.jpg', photo_caption: 'Entrance', photo_alt: 'A blue door', photo_no_people: 'OK', photo_consent_ok: 'OK' };
  const { events, newPlaces } = fromPlaceVisits([sub]);
  assert.equal(events.length, 0);
  const [n] = newPlaces;
  assert.equal(n.name, 'Kebirigo Water Kiosk');
  assert.equal(n.held.status, 'open');
  assert.equal(n.held.condition, 'fair');
  assert.deepEqual(n.held.profile, { 'opening-hours': '8 to 5', contact: '0700 000 000', accessibility: 'step-free handrails' });
  assert.deepEqual(n.held.services.map((x) => `${x.name}=${x.value}`), ['outpatient=yes', 'immunisation=yes', 'running-water=no']);
  assert.equal(n.held.photos.length, 1); // the path-style file name is refused
  assert.equal(n.held.photos[0].status, 'pending');
  assert.match(n.held.photos[0].reporter_id, /^rep-[0-9a-f]{8}$/);
  assert.equal(n.reviewed_by, CODE_OF_REVIEWER1);
  assert.ok(!JSON.stringify(n).includes('jane') && !JSON.stringify(n).includes('Spoke to'));
  assert.equal(fromPlaceVisits([{ ...sub, photo_consent_ok: '' }]).newPlaces[0].held.photos, undefined);
  assert.throws(() => fromPlaceVisits([{ ...sub, status: 'fine' }]), /unknown status/);
});

test('a new road keeps its checks, and reading one channel never drops the other channel\'s new places', () => {
  const { newPlaces } = fromRoadChecks([{ _id: 5, today: '2026-11-21', _validation_status: ok, privacy_ok: 'OK', ward: 'township', road: 'new', new_road_name: 'Kebirigo road', condition: 'poor', passable_by: 'foot motorbike', drainage: 'blocked', works_seen: 'yes', method: 'visit' }]);
  assert.deepEqual(newPlaces[0].held, { condition: 'poor', passable_by: ['foot', 'motorbike'], drainage: 'blocked', status: 'under-construction' });
  const old = [{ name: 'A', via: 'kobo-place-visit', observed_on: '2026-11-01', source: 'kobo:place-visit:1' }, { name: 'B', via: 'kobo-road-check', observed_on: '2026-11-02', source: 'kobo:road-check:2' }];
  assert.deepEqual(mergeNewPlaces(old, [], ['kobo-place-visit']).map((p) => p.name), ['B']);
  assert.deepEqual(mergeNewPlaces(old, newPlaces, ['kobo-road-check']).map((p) => p.name), ['A', 'Kebirigo road']);
});

test('the reviewer is a code from a salt or a map file, never the username', () => {
  const a = reviewerCode('Reviewer1', { REVIEWER_SALT: 's1' });
  assert.match(a, /^rv-[0-9a-f]{8}$/);
  assert.equal(a, reviewerCode(' reviewer1 ', { REVIEWER_SALT: 's1' }));
  assert.notEqual(a, reviewerCode('reviewer1', { REVIEWER_SALT: 's2' }));
  assert.ok(!a.includes('reviewer'));
  assert.equal(reviewerCode('', { REVIEWER_SALT: 's1' }), 'kobo-approved');
  assert.throws(() => reviewerCode('reviewer1', {}), /REVIEWER_SALT/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rmap-'));
  const f = path.join(dir, 'map.json'); fs.writeFileSync(f, JSON.stringify({ reviewer1: 'rv-ana' }));
  assert.equal(reviewerCode('reviewer1', { REVIEWER_MAP: f }), 'rv-ana');
  assert.throws(() => reviewerCode('someone-else', { REVIEWER_MAP: f }), /no code/);
  assert.match(reviewerCode('someone-else', { REVIEWER_MAP: f, REVIEWER_SALT: 's1' }), /^rv-/);
  const bad = path.join(dir, 'bad.json'); fs.writeFileSync(bad, JSON.stringify({ reviewer1: 'reviewer1' }));
  assert.throws(() => reviewerCode('reviewer1', { REVIEWER_MAP: bad }), /not the username/);
  const { events } = fromPlaceVisits([visit]);
  assert.ok(!JSON.stringify(events).includes('reviewer1'));
});

test('un-approving a submission rejects its pending photo, never touches a decision, and warns about an approved one', () => {
  const rec = (file, status, extra = {}) => ({ place_id: 'nym-f0006', file, status, source: 'kobo:place-visit:11', reporter_id: 'rep-ab12cd34', ...extra });
  const existing = [rec('a.jpg', 'pending'), rec('b.jpg', 'approved', { reviewed_by: 'KM' }), rec('c.jpg', 'rejected', { reviewed_by: 'KM' }),
    { ...rec('d.jpg', 'pending'), source: 'kobo:place-visit:12' }, { ...rec('e.jpg', 'pending'), source: 'Letter 3' }];
  const r = reconcilePhotos(existing, [{ _id: 12 }]);
  const by = Object.fromEntries(r.photos.map((p) => [p.file, p]));
  assert.equal(by['a.jpg'].status, 'rejected');
  assert.equal(by['a.jpg'].rejected_by_sync, true);
  assert.match(by['a.jpg'].note, /no longer approved/);
  assert.deepEqual(by['b.jpg'], existing[1]);
  assert.deepEqual(by['c.jpg'], existing[2]);
  assert.equal(by['d.jpg'].status, 'pending');
  assert.equal(by['e.jpg'].status, 'pending');
  assert.equal(r.photos.length, existing.length);
  assert.deepEqual(r.rejected, ['nym-f0006/a.jpg']);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /b\.jpg is APPROVED.*Takedown/);
  const back = reconcilePhotos(r.photos, [{ _id: 11 }, { _id: 12 }]);
  const by2 = Object.fromEntries(back.photos.map((p) => [p.file, p]));
  assert.equal(by2['a.jpg'].status, 'pending');
  assert.equal(by2['a.jpg'].rejected_by_sync, undefined);
  assert.equal(by2['c.jpg'].status, 'rejected');
  assert.deepEqual(back.restored, ['nym-f0006/a.jpg']);
});
