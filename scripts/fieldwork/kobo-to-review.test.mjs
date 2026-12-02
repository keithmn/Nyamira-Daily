// Field visit -> review -> data -> database mapping, with synthetic KoboToolbox exports (placeholder ids, fake
// people, coordinates taken from the ward outlines). No network, no real submissions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { allPlaces, placeById } from '../../src/lib/places.js';
import { makeWardLocator, wktRings } from './lib/ward-locator.mjs';
import { mapperCode, locationRule, validateGroundFields } from './lib/ground-fields.mjs';
import { buildCandidates, parseKoboExport, acceptItems, assertOutsideRepo, utc } from './kobo-to-review.mjs';
import { mergeFacilityObservations } from '../import-facility-observations.js';
import { mergeRoadConditions } from '../import-road-conditions.js';
import { readSiteData } from '../db/lib/read-data.mjs';
import { buildRows, groundColumns } from '../db/lib/map.mjs';

const env = { MAPPER_SALT: 'test-salt-not-a-secret' };
const now = new Date('2026-12-01T09:00:00Z');
const locate = makeWardLocator();
const clean = (p) => { const r = p.coordinates && locate(p.coordinates.lon, p.coordinates.lat); return r && !r.nearBoundary && p.wards.includes(r.ward) ? r : null; };
const nyFacility = allPlaces.find((p) => p.kind === 'facility' && p.county === 'nyamira' && clean(p));
const ksFacility = allPlaces.find((p) => p.kind === 'facility' && p.county === 'kisii' && clean(p));
const road = allPlaces.find((p) => p.kind === 'road' && p.road.projectIds.length);
// A point inside the road's ward: the first facility point in that ward (fake: not a real visit).
const roadPoint = allPlaces.find((p) => p.coordinates && p.wards.includes(road.wards[0]) && clean(p))?.coordinates;
const otherWard = (ward) => allPlaces.find((p) => p.kind === 'facility' && p.county === 'nyamira' && !p.wards.includes(ward)).wards[0];

function visit(id, place, overrides = {}) {
  const { lat, lon } = place.coordinates;
  const chain = clean(place);
  return {
    _id: id, _uuid: `uuid-${id}`, _submission_time: '2026-11-30T08:00:00', start: '2026-11-30T10:00:00.000+03:00', end: '2026-11-30T10:20:00.000+03:00', today: '2026-11-30',
    _submitted_by: 'jane.placeholder', phonenumber: '+254700000000', deviceid: 'imei:000000000000000', username: 'jane.placeholder',
    county: chain.county, constituency: chain.constituency.toLowerCase().replace(/\s+/g, '-'), ward: chain.ward, place: place.id,
    location: `${lat + 0.0001} ${lon + 0.0001} 1700 8`, status: 'open', condition: 'fair', services: 'outpatient water', water_available: 'yes',
    photo_outside: '1700000000001.jpg', photo_no_people: 'OK', photo_consent_ok: 'OK', method: 'visit',
    notes: 'Met Mr Placeholder Person at the gate, 0711 000 000', institution_contact: '0722000000', privacy_ok: 'OK',
    _attachments: [{ filename: 'jane.placeholder/attachments/x/uuid/1700000000001.jpg' }],
    ...overrides,
  };
}

const run = (subs, opts = {}) => buildCandidates(subs, { form: 'place-visit', env, now, photoRecords: [], ...opts });

test('fixtures: a Nyamira and a Kisii facility and a road with a point inside their wards', () => {
  assert.ok(nyFacility && ksFacility && road && roadPoint);
});

test('ward locator: a point inside a test ward polygon, one just outside it, and one far outside', () => {
  const square = [{ slug: 'test-ward', county: 'nyamira', constituency: 'Test', rings: wktRings('MULTIPOLYGON(((35 -0.6, 35.01 -0.6, 35.01 -0.59, 35 -0.59, 35 -0.6)))') }];
  const L = makeWardLocator(square);
  assert.equal(L(35.005, -0.595).ward, 'test-ward');
  assert.equal(L(35.005, -0.595).method, 'inside');
  const near = L(35.0105, -0.595); // about 55 m east of the edge
  assert.equal(near.ward, 'test-ward');
  assert.equal(near.method, 'nearest');
  assert.ok(near.nearBoundary);
  assert.equal(L(35.1, -0.595), null);
  assert.equal(locate(36.82, -1.29), null, 'Nairobi is outside Kisii and Nyamira');
});

test('ward and constituency come from the GPS point, for both counties', () => {
  const r = run([visit(101, nyFacility), visit(102, ksFacility)]);
  assert.equal(r.skipped.length, 0, JSON.stringify(r.skipped));
  const ny = r.items.find((i) => i.koboRef.endsWith(':101'));
  const ks = r.items.find((i) => i.koboRef.endsWith(':102'));
  assert.equal(ny.wardId, nyFacility.wards[0]);
  assert.equal(ny.countyId, 'nyamira');
  assert.equal(ks.wardId, ksFacility.wards[0]);
  assert.equal(ks.countyId, 'kisii');
  assert.match(ny.constituencyId, /^\d+$/, 'IEBC constituency code');
  assert.equal(ny.verificationStatus, 'GROUND_VERIFIED');
  assert.equal(ny.evidence, 'verified');
  assert.equal(ny.observedAt, '2026-11-30T07:00:00Z');
  assert.equal(ny.observedOn, '2026-11-30');
  assert.equal(ny.locationPrecision, 'exact');
  assert.deepEqual(r.items.filter((i) => i.koboRef.endsWith(':101')).map((i) => i.capability), ['Open to the public', 'Outpatient care', 'Water flowing at the water point', 'Running water']);
});

test('a ward picked by the mapper that differs from the GPS ward is flagged; the GPS ward wins', () => {
  const wrong = otherWard(nyFacility.wards[0]);
  const r = run([visit(103, nyFacility, { ward: wrong })]);
  const it = r.items[0];
  assert.equal(it.wardId, nyFacility.wards[0]);
  assert.equal(it.picked.ward, wrong);
  assert.ok(it.flags.some((f) => f.flag === 'ward-mismatch'));
});

test('outside the two counties, no GPS, missing answers and bad timestamps are refused', () => {
  const r = run([
    visit(104, nyFacility, { location: '-1.29 36.82 1700 5' }),
    visit(105, nyFacility, { location: '' }),
    visit(106, nyFacility, { status: '' }),
    visit(107, nyFacility, { start: 'yesterday' }),
    visit(108, nyFacility, { start: '2027-01-01T10:00:00+03:00' }),
    visit(109, nyFacility, { place: 'new', new_place_name: 'Somewhere' }),
    visit(110, nyFacility, { status: 'demolished' }),
  ]);
  assert.equal(r.items.length, 0);
  const why = Object.fromEntries(r.skipped.map((s) => [s.reference.split(':').pop(), s.reason]));
  assert.match(why[104], /outside Kisii and Nyamira/);
  assert.match(why[105], /No GPS point/);
  assert.match(why[106], /Missing required answer\(s\): status/);
  assert.match(why[107], /start timestamp/);
  assert.match(why[108], /future/);
  assert.match(why[109], /held by npm run living:sync/);
  assert.match(why[110], /not a status on the form/);
});

test('personal fields are stripped: usernames, phones, device ids and notes never reach the review file', () => {
  const r = run([visit(111, nyFacility)]);
  const text = JSON.stringify(r);
  for (const bad of ['jane', 'placeholder', '+254700000000', '0711 000 000', '0722000000', 'imei', 'Mr Placeholder']) assert.ok(!text.toLowerCase().includes(bad.toLowerCase()), bad);
  assert.match(r.items[0].mapper, /^mp-[0-9a-f]{8}$/);
  assert.equal(r.items[0].mapper, mapperCode({ username: 'jane.placeholder' }, env));
  assert.throws(() => mapperCode({ username: 'someone' }, {}), /MAPPER_SALT/);
  assert.equal(mapperCode({}, {}), 'mp-anon');
});

test('a photo without the blur check is flagged and not published; an approved one is referenced by id only', () => {
  const r = run([visit(112, nyFacility)]);
  const it = r.items[0];
  assert.equal(it.photos.length, 1);
  assert.match(it.photos[0].id, /^ph-[0-9a-f]{12}$/);
  assert.equal(it.photos[0].check, 'needs-blur-check');
  assert.deepEqual(it.photoIds, []);
  assert.ok(it.flags.some((f) => f.flag === 'photo-needs-blur-check'));
  const approved = [{ source: 'kobo:place-visit:112', file: '1700000000001.jpg', status: 'approved', no_identifiable_people_confirmed: true }];
  const ok = run([visit(112, nyFacility)], { photoRecords: approved }).items[0];
  assert.deepEqual(ok.photoIds, [it.photos[0].id]);
  assert.ok(!JSON.stringify(ok).includes('base64'));
  const noPhoto = run([visit(113, nyFacility, { photo_outside: '' })]).items[0];
  assert.equal(noPhoto.verificationStatus, 'UNVERIFIED', 'GROUND_VERIFIED needs a photo taken on the visit');
  const resident = run([visit(114, nyFacility, { method: 'resident-report' })]).items[0];
  assert.equal(resident.verificationStatus, 'UNVERIFIED');
});

test('a sensitive category is forced to ward_only and loses its point', () => {
  const sacred = { ...nyFacility, id: 'nym-f9999', code: 'NYM-F9999', facility: { ...nyFacility.facility, id: 'NYM-F9999', category: 'Sacred site' } };
  const places = new Map([...placeById, [sacred.id, sacred]]);
  const it = run([visit(115, sacred)], { places }).items[0];
  assert.equal(it.locationPrecision, 'ward_only');
  assert.equal(it.lon, undefined);
  assert.ok(it.flags.some((f) => f.flag === 'sensitive-ward-only'));
  assert.deepEqual(locationRule({ category: 'Shrine', lon: 35, lat: -0.6, requested: 'exact' }).locationPrecision, 'ward_only');
  // Even if a review file is edited to say exact, the import puts it back to ward_only.
  const list = [sacred.facility];
  const file = { items: [{ ...it, locationPrecision: 'exact', lon: 35.0, lat: -0.6, review: { decision: 'accepted', reviewer: 'rv-test', note: '' }, reviewedAt: '2026-12-01T08:00:00Z' }] };
  const { added } = mergeFacilityObservations([], file, '2026-12-01T09:00:00Z', list);
  assert.equal(added[0].locationPrecision, 'ward_only');
  assert.equal('lon' in added[0], false);
  assert.throws(() => validateGroundFields([{ ...added[0], locationPrecision: 'exact', lon: 35, lat: -0.6, publishedAt: '2026-12-01T09:00:00Z' }], { categoryOf: () => 'Sacred site' }), /sensitive/);
  // And the database mapping drops the point too.
  const cols = groundColumns({ ...added[0], locationPrecision: 'exact', lon: 35, lat: -0.6 }, { place: { category: 'Sacred site', is_sensitive: true } });
  assert.equal(cols.location_precision, 'ward_only');
  assert.equal(cols.lon, null);
});

test('CSV export with semicolons, group prefixes and split select_multiple columns', () => {
  const s = visit(116, nyFacility);
  const head = ['_id', '_uuid', '_submission_time', 'start', 'today', '_submitted_by', 'grp/county', 'grp/constituency', 'grp/ward', 'grp/place', '_location_latitude', '_location_longitude', '_location_precision', 'status', 'condition', 'services/outpatient', 'services/maternity', 'photo_outside', 'photo_no_people', 'photo_consent_ok', 'method', 'notes', 'privacy_ok'];
  const [lat, lon] = s.location.split(' ');
  const row = [s._id, s._uuid, s._submission_time, s.start, s.today, s._submitted_by, s.county, s.constituency, s.ward, s.place, lat, lon, '6', 'closed', 'poor', '1', '0', s.photo_outside, 'OK', 'OK', 'visit', '"Notes; with a semicolon, and a comma"', 'OK'];
  const subs = parseKoboExport(`﻿${head.join(';')}\n${row.join(';')}\n`, 'place-visit');
  assert.equal(subs[0].county, s.county);
  assert.equal(subs[0].services, 'outpatient');
  assert.equal(subs[0].notes, 'Notes; with a semicolon, and a comma');
  const r = run(subs);
  assert.equal(r.skipped.length, 0, JSON.stringify(r.skipped));
  assert.equal(r.items[0].status, 'reported-unavailable');
  assert.equal(r.items[0].placeStatus, 'closed');
  assert.ok(!JSON.stringify(r).includes('semicolon'), 'notes are never copied');
  assert.equal(utc('2026-11-30T08:00:00'), '2026-11-30T08:00:00Z');
});

test('accept, import (dry run) and load mapping: GROUND_VERIFIED with observed_at, mapper, photo ids and precision', () => {
  const approved = [{ source: 'kobo:place-visit:117', file: '1700000000001.jpg', status: 'approved', no_identifiable_people_confirmed: true }];
  const file = run([visit(117, nyFacility), visit(118, nyFacility, { ward: otherWard(nyFacility.wards[0]) })], { photoRecords: approved });
  const flagged = file.items.find((i) => i.koboRef.endsWith(':118')).id;
  assert.throws(() => acceptItems(file, { reviewer: 'Jane Editor', allUnflagged: true, photoRecords: approved, now }), /pseudonymous/);
  assert.throws(() => acceptItems(file, { reviewer: 'rv-ab12', ids: [flagged], photoRecords: approved, now }), /flagged/);
  const done = acceptItems(file, { reviewer: 'rv-ab12', allUnflagged: true, photoRecords: approved, now });
  assert.ok(done.length >= 1 && done.every((id) => id.startsWith('fo-kobo-')));
  assert.ok(!done.includes(flagged), 'a flagged item is never accepted in bulk');

  const { added } = mergeFacilityObservations([], file, '2026-12-01T10:00:00Z');
  assert.equal(added.length, done.length, 'only accepted items are imported');
  const rec = added[0];
  assert.equal(rec.verificationStatus, 'GROUND_VERIFIED');
  assert.equal(rec.observedAt, '2026-11-30T07:00:00Z');
  // Owner decision 2 Dec 2026: mapper and reviewer codes stay in the review file, never in published data.
  assert.equal('mapper' in rec, false);
  assert.equal('reviewer' in rec, false);
  assert.match(file.items.find((i) => i.id === rec.id)?.mapper ?? '', /^mp-/, 'the code is still kept in the review file');
  assert.equal(rec.locationPrecision, 'exact');
  assert.equal(rec.photoIds.length, 1);
  for (const k of ['review', 'flags', 'photos', 'picked', 'gps', 'koboRef']) assert.equal(k in rec, false, k);
  // Re-importing the same file adds nothing.
  assert.equal(mergeFacilityObservations(added, file, '2026-12-02T10:00:00Z').added.length, 0);

  // Roads.
  const roadFile = buildCandidates([{ ...visit(119, nyFacility), place: undefined, road: road.id, location: `${roadPoint.lat} ${roadPoint.lon} 1700 5`, condition: 'poor', passable_by: 'motorbike foot', drainage: 'blocked', works_seen: 'no', photo: '1700000000002.jpg', photo_outside: undefined, _attachments: [{ filename: 'x/attachments/1700000000002.jpg' }], county: clean({ ...road, coordinates: roadPoint, wards: road.wards }).county, ward: road.wards[0] }], { form: 'road-check', env, now, photoRecords: [] });
  assert.equal(roadFile.skipped.length, 0, JSON.stringify(roadFile.skipped));
  const rc = roadFile.items[0];
  assert.equal(rc.roadId, road.code);
  assert.deepEqual(rc.checks.map((c) => c.status), ['reported-no', 'reported-no', 'reported-no']);
  assert.ok(rc.flags.some((f) => f.flag === 'photo-needs-blur-check'), 'road photos need the number-plate check');
  acceptItems(roadFile, { reviewer: 'rv-ab12', ids: [rc.id], note: '', photoRecords: [], now });
  const roads = mergeRoadConditions([], roadFile, '2026-12-01T10:00:00Z').added;
  assert.equal(roads[0].verificationStatus, 'GROUND_VERIFIED');
  assert.deepEqual(roads[0].photoIds, [], 'an unchecked photo is never published');

  // Load mapping into the civic database rows.
  const data = readSiteData();
  const { tables } = buildRows({ ...data, facilityObservations: added, roadConditions: roads });
  const o = tables.observation.find((x) => x.id === rec.id);
  assert.equal(o.verification_status, 'GROUND_VERIFIED');
  assert.equal(o.observed_at, '2026-11-30T07:00:00Z');
  assert.equal(o.entered_by, null);
  assert.equal(o.reviewed_by, null);
  assert.equal(o.ward_id, nyFacility.wards[0]);
  assert.equal(o.location_precision, 'exact');
  assert.deepEqual(o.photo_ids, rec.photoIds);
  assert.equal(o.photo_ref, rec.photoIds[0]);
  assert.ok(o.photo_faces_checked && o.photo_plates_checked);
  assert.equal(o.attributes.place_status, 'open');
  const r = tables.road_condition_observation[0];
  assert.equal(r.road_id, road.code);
  assert.equal(r.ward_id, road.wards[0]);
  assert.equal(r.verification_status, 'GROUND_VERIFIED');
  assert.equal(r.photo_ref, null);
});

test('a Kisii field visit imports like a Nyamira one', () => {
  const file = run([visit(120, ksFacility)]);
  acceptItems(file, { reviewer: 'rv-ab12', allUnflagged: true, photoRecords: [], now });
  const { added } = mergeFacilityObservations([], file, '2026-12-01T10:00:00Z');
  assert.ok(added.length > 0 && added.every((r) => r.facilityId === ksFacility.code && r.wardId === ksFacility.wards[0]));
});

test('review files stay outside the repository', () => {
  assert.throws(() => assertOutsideRepo(path.join(process.cwd(), 'review.json')), /outside the repository/);
  assert.ok(assertOutsideRepo(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kobo-')), 'review.json')));
});
