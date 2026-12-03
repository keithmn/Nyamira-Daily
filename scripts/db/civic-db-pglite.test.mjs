// Integration test of the civic database in PGlite (Postgres in WebAssembly) with PostGIS:
// runs every migration, loads the real src/data rows, loads them again (idempotent), reads them
// back through the export path and the public views, and runs each example query. No real
// database and no network. The optional pgvector migration is not run here (this PGlite build
// has no vector extension); its SQL is checked only for shape in civic-db.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readSiteData, DATA_FILES, repoRoot } from './lib/read-data.mjs';
import { buildRows, countRows } from './lib/map.mjs';
import { migrate, loadTables, readTables, countTables, listMigrations } from './lib/db.mjs';
import { wrapPglite } from './lib/connection.mjs';
import { exportShapes } from './lib/shapes.mjs';

let PGlite = null;
let postgis = null;
try {
  ({ PGlite } = await import('@electric-sql/pglite'));
  ({ postgis } = await import('@electric-sql/pglite-postgis'));
} catch {
  // Not installed: the test is skipped with a message (run npm ci).
}

const skip = PGlite && postgis ? false : 'PGlite with PostGIS is not installed (npm ci installs it as a dev dependency)';

test('civic database in PGlite: migrations, load, reload, export, views and queries', { skip, timeout: 600_000 }, async (t) => {
  const pg = await PGlite.create({ extensions: { postgis } });
  const db = wrapPglite(pg);
  const data = readSiteData();
  const { tables } = buildRows(data);
  const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v);
  // A road whose project ids appear in the money tables (for budget_vs_ground).
  const linkedRoad = tables.road.find((r) => r.project_refs.some((ref) => tables.budget_line.some((b) => b.project_ref === ref)));
  try {
    await t.test('migrations apply in order and record themselves', async () => {
      const applied = await migrate(db);
      assert.deepEqual(applied, listMigrations().map((m) => m.name));
      assert.deepEqual(await migrate(db), [], 'a second run applies nothing');
      const { rows } = await db.query("SELECT postgis_version() AS v");
      assert.match(rows[0].v, /^3\./);
    });

    await t.test('load writes every row; a second load changes nothing', async () => {
      await loadTables(db, tables);
      assert.deepEqual(await countTables(db), countRows(tables));
      const before = (await db.query('SELECT max(updated_at) AS m FROM budget_line')).rows[0].m;
      const again = await loadTables(db, tables);
      assert.ok(Object.values(again).every((s) => s.removed === 0));
      assert.deepEqual(await countTables(db), countRows(tables));
      const after = (await db.query('SELECT max(updated_at) AS m FROM budget_line')).rows[0].m;
      assert.equal(String(after), String(before), 'unchanged rows are not rewritten');
    });

    await t.test('a row that leaves the data file leaves the database; hand-entered rows stay', async () => {
      await db.query(`INSERT INTO source_document (id, title, origin_file) VALUES ('manual-test', 'Entered by hand', NULL)`);
      const fewer = { ...tables, road: tables.road.slice(1) };
      const s = await loadTables(db, fewer);
      assert.equal(s.road.removed, 1);
      await loadTables(db, tables);
      assert.equal((await db.query(`SELECT count(*)::int AS n FROM source_document WHERE id = 'manual-test'`)).rows[0].n, 1);
      await db.query(`DELETE FROM source_document WHERE id = 'manual-test'`);
    });

    await t.test('0009: assembly records and statistics load, reload unchanged, and refuse rows without a source', async () => {
      const n = async (tbl) => (await db.query(`SELECT count(*)::int AS n FROM ${tbl}`)).rows[0].n;
      assert.equal(await n('assembly_record'), tables.assembly_record.length);
      assert.equal(await n('statistic'), tables.statistic.length);
      const before = (await db.query('SELECT max(updated_at) AS m FROM statistic')).rows[0].m;
      const again = await loadTables(db, tables);
      assert.equal(again.statistic.removed + again.assembly_record.removed, 0);
      assert.equal(String((await db.query('SELECT max(updated_at) AS m FROM statistic')).rows[0].m), String(before), 'unchanged statistics are not rewritten');
      const s = (await db.query(`SELECT county_id, value::float8 AS v FROM statistic WHERE dataset = 'census' AND area_level = 'county' AND measure = 'population' AND category IS NULL ORDER BY county_id`)).rows;
      assert.deepEqual(s.map((r) => [r.county_id, r.v]), [['kisii', data.kisiiCensus.county.population], ['nyamira', data.census.county.population]]);
      const items = (await db.query(`SELECT items FROM assembly_record WHERE record_kind = 'sitting' LIMIT 1`)).rows[0].items;
      assert.ok(Array.isArray(json(items)));
      // A statistic that leaves its file leaves the database.
      const fewer = { ...tables, statistic: tables.statistic.slice(1), assembly_record: tables.assembly_record.slice(1) };
      const out = await loadTables(db, fewer);
      assert.equal(out.statistic.removed, 1);
      assert.equal(out.assembly_record.removed, 1);
      await loadTables(db, tables);
      await assert.rejects(db.query(`INSERT INTO statistic (id, dataset, county_id, area_level, area_name, year, measure, value, unit, source_page)
        VALUES ('t-s1', 'census', 'nyamira', 'county', 'Nyamira', 2019, 'x', 1, 'persons', 'p.1')`), 'a source document is required');
      await assert.rejects(db.query(`INSERT INTO statistic (id, dataset, county_id, area_level, area_name, measure, value, unit, source_document_id, source_page)
        VALUES ('t-s2', 'census', 'nyamira', 'county', 'Nyamira', 'x', 1, 'persons', 'knbs-kphc-2019-vol-i', 'p.1')`), 'a year or a period is required');
      await assert.rejects(db.query(`INSERT INTO assembly_record (id, county_id, record_kind, title, year, source_document_id)
        VALUES ('t-a1', 'kisii', 'act', 'x', 2020, 'knbs-kphc-2019-vol-i')`), 'a page is required');
    });

    await t.test('export from the database gives back the site files exactly', async () => {
      const back = await readTables(db);
      const byFile = Object.fromEntries(Object.entries(DATA_FILES).map(([k, v]) => [v, data[k]]));
      for (const e of exportShapes(back)) {
        const want = e.part ? byFile[e.file][e.part] : byFile[e.file];
        assert.deepStrictEqual(e.value, want, e.file);
      }
    });

    await t.test('ward geometry is valid WGS84 and every place with a point falls in or near its ward', async () => {
      const bad = (await db.query(`SELECT id FROM ward WHERE geom IS NULL OR NOT ST_IsValid(geom) OR ST_SRID(geom) <> 4326`)).rows;
      assert.deepEqual(bad, []);
      const far = (await db.query(`
        SELECT p.id FROM place p JOIN ward w ON w.id = p.ward_id
        WHERE p.geom IS NOT NULL AND ST_Distance(p.geom::geography, w.geom::geography) > 3000`)).rows;
      assert.deepEqual(far, [], 'no point is more than 3 km outside its ward outline');
    });

    await t.test('constraints refuse exact coordinates on sensitive or ward-level places', async () => {
      await assert.rejects(db.query(`INSERT INTO place (id, dataset, county_id, ward_id, name, category, lon, lat, location_precision, is_sensitive)
        VALUES ('t1', 'facility', 'nyamira', 'esise', 'Test', 'Sacred site', 34.9, -0.6, 'exact', true)`));
      await assert.rejects(db.query(`INSERT INTO place (id, dataset, county_id, ward_id, name, category, lon, lat, location_precision)
        VALUES ('t2', 'facility', 'nyamira', 'esise', 'Test', 'Shrine', 34.9, -0.6, 'ward_only')`));
      await assert.rejects(db.query(`INSERT INTO budget_line (id, county_id, financial_year, measure, amount_kes) VALUES ('t3', 'nyamira', '2025-26', 'x', 1)`), 'financial year format is checked');
      await assert.rejects(db.query(`INSERT INTO budget_line (id, money_stream, county_id, financial_year, measure) VALUES ('t4', 'ngcdf', 'nyamira', '2025/26', 'x')`), 'NG-CDF never goes in budget_line');
    });

    await t.test('public_place hides points for ward_only and wards for withheld', async () => {
      await db.query(`INSERT INTO place (id, dataset, county_id, ward_id, name, category, location_precision, is_sensitive)
        VALUES ('t-ward', 'facility', 'nyamira', 'esise', 'Ward level', 'Sacred site', 'ward_only', true),
               ('t-held', 'facility', 'nyamira', 'esise', 'Withheld', 'Sacred site', 'withheld', true)`);
      const rows = (await db.query(`SELECT id, ward_id, lon, geom FROM public_place WHERE id IN ('t-ward', 't-held') ORDER BY id`)).rows;
      assert.deepEqual(rows.map((r) => [r.id, r.ward_id, r.lon, r.geom]), [['t-held', null, null, null], ['t-ward', 'esise', null, null]]);
      const exact = (await db.query(`SELECT count(*)::int AS n FROM public_place WHERE location_precision = 'exact' AND geom IS NOT NULL`)).rows[0].n;
      assert.ok(exact > 100);
      await db.query(`DELETE FROM place WHERE id IN ('t-ward', 't-held')`);
    });

    await t.test('example queries run with parameters and return source document ids', async () => {
      const q = (name) => fs.readFileSync(path.join(repoRoot, 'db', 'queries', name), 'utf8');
      const nyamiraTown = data.towns.places.find((p) => p.kind === 'town' && p.ward === 'township');
      const borabu = tables.constituency.find((c) => c.name === 'Borabu').id;
      const cases = {
        'places_by_area.sql': [['nyamira', null, null, 'Health', 50], (r) => r.every((x) => x.category === 'Health' && x.source_document_id)],
        'places_near_point.sql': [[nyamiraTown.lon, nyamiraTown.lat, 5000, null, 20], (r) => r.length > 0 && r.every((x) => x.distance_m <= 5000)],
        'ward_at_point.sql': [[nyamiraTown.lon, nyamiraTown.lat], (r) => r.some((x) => x.ward_id === 'township')],
        'budget_lines_by_area_fy.sql': [['nyamira', null, 'magwagwa', '2025/26', null, 50], (r) => r.length > 0 && r.every((x) => x.ward_id === 'magwagwa' && x.source_document_id)],
        'money_by_stream.sql': [['kisii', '2023/24'], (r) => r.length > 0 && r.every((x) => x.county_id === 'kisii' && x.money_stream === 'county')],
        'ngcdf_by_constituency_fy.sql': [[borabu, null], (r) => r.length > 0 && r.every((x) => x.constituency_id === borabu)],
        'contracts_by_area_fy.sql': [['nyamira', null, null, null, 'national', 20], (r) => r.length > 0 && r.every((x) => x.money_stream === 'national')],
        'audit_findings_by_area_fy.sql': [['nyamira', null, '2022/23', 'county'], (r) => r.length > 0 && r.every((x) => x.verification_status === 'AUDIT_FINDING')],
        'budget_vs_ground.sql': [[null, linkedRoad.id, []], (r) => r.length === 1 && json(r[0].budget_vs_ground).official_records.length > 0],
      };
      const files = fs.readdirSync(path.join(repoRoot, 'db', 'queries')).filter((f) => f.endsWith('.sql') && f !== 'citation_object.sql');
      assert.deepEqual(files.sort(), Object.keys(cases).sort(), 'every example query has a test case');
      for (const [file, [params, ok]] of Object.entries(cases)) {
        const { rows } = await db.query(q(file), params);
        assert.ok(ok(rows), `${file} returned ${rows.length} unexpected row(s)`);
      }
    });

    await t.test('citation object: map pins, ward ids and source documents with page and verification level', async () => {
      const exact = tables.place.find((p) => p.location_precision === 'exact').id;
      const wardLevel = tables.place.find((p) => p.location_precision === 'ward_only' && p.ward_id).id;
      const line = tables.budget_line.find((b) => b.ward_id && b.source_page).id;
      const finding = tables.audit_finding[0].id;
      const sql = fs.readFileSync(path.join(repoRoot, 'db', 'queries', 'citation_object.sql'), 'utf8');
      const { rows } = await db.query(sql, [[exact, wardLevel], [line], [], [], [finding]]);
      const c = typeof rows[0].citation === 'string' ? JSON.parse(rows[0].citation) : rows[0].citation;
      assert.deepEqual(c.map_pin_ids, [exact]);
      assert.equal(c.ward_ids.length, 1);
      assert.ok(c.source_documents.length >= 3);
      for (const d of c.source_documents) {
        assert.ok(d.source_document_id && d.title && d.verification_status && Array.isArray(d.row_ids));
        assert.ok('page' in d);
      }
      assert.ok(c.source_documents.some((d) => d.verification_status === 'AUDIT_FINDING'));
    });
    await t.test('ground observations load (GROUND_VERIFIED, observed_at, mapper, photo ids, precision) and budget_vs_ground sets them beside the money', async () => {
      const exact = tables.place.find((p) => p.location_precision === 'exact' && p.dataset === 'facility');
      const base = { observedOn: '2026-11-30', source: 'Gusii Daily field reporter', sourceRef: 'Gusii Daily field visit (KoboToolbox), reviewed by an editor', evidence: 'verified', reviewedAt: '2026-12-01T08:00:00Z', publishedAt: '2026-12-01T09:00:00Z', verificationStatus: 'GROUND_VERIFIED', mapper: 'mp-0a1b2c3d', reviewer: 'rv-ab12' };
      const facilityObservations = [
        { ...base, id: 'fo-kobo-test-open', facilityId: exact.id, category: exact.category, capability: 'Open to the public', scope: 'Seen on a visit; that day only', status: 'reported-available', placeStatus: 'stalled', condition: 'poor', observedAt: '2026-11-30T07:00:00Z', wardId: exact.ward_id, locationPrecision: 'exact', lon: exact.lon, lat: exact.lat, photoIds: ['ph-0123456789ab'] },
      ];
      const roadConditions = [
        { ...base, id: 'rc-kobo-old', roadId: linkedRoad.id, grade: 'fair', scope: 'Seen on a visit; that day only', observedOn: '2026-10-01', observedAt: '2026-10-01T07:00:00Z', checks: [], wardId: linkedRoad.ward_ids[0], locationPrecision: 'ward_only', photoIds: [] },
        { ...base, id: 'rc-kobo-new', roadId: linkedRoad.id, grade: 'impassable', scope: 'Seen on a visit; that day only', observedAt: '2026-11-30T07:00:00Z', checks: [{ label: 'A car or matatu can pass', status: 'reported-no' }], wardId: linkedRoad.ward_ids[0], locationPrecision: 'ward_only', photoIds: ['ph-ba9876543210'] },
      ];
      const withObs = buildRows({ ...data, facilityObservations, roadConditions }).tables;
      await loadTables(db, withObs);
      const again = await loadTables(db, withObs);
      assert.equal(again.observation.removed + again.road_condition_observation.removed, 0, 'a reload is idempotent');
      const o = (await db.query(`SELECT * FROM observation WHERE id = 'fo-kobo-test-open'`)).rows[0];
      assert.equal(o.verification_status, 'GROUND_VERIFIED');
      assert.equal(new Date(o.observed_at).toISOString(), '2026-11-30T07:00:00.000Z');
      assert.equal(o.entered_by, 'mp-0a1b2c3d');
      assert.equal(o.reviewed_by, 'rv-ab12');
      assert.deepEqual(o.photo_ids, ['ph-0123456789ab']);
      assert.equal(o.location_precision, 'exact');
      const pub = (await db.query(`SELECT * FROM public_observation WHERE id = 'fo-kobo-test-open'`)).rows[0];
      assert.equal(pub.place_status, 'stalled');
      assert.equal(pub.lon, exact.lon);

      // The place: the latest ground observation, a map pin, and no official records unless an editor confirms a link.
      const sql = fs.readFileSync(path.join(repoRoot, 'db', 'queries', 'budget_vs_ground.sql'), 'utf8');
      const line = tables.budget_line.find((b) => b.ward_id === exact.ward_id && b.source_document_id) ?? tables.budget_line.find((b) => b.source_document_id);
      const place = json((await db.query(sql, [exact.id, null, [`budget_line:${line.id}`]])).rows[0].budget_vs_ground);
      assert.equal(place.subject.kind, 'place');
      assert.equal(place.latest_ground_observation.place_status, 'stalled');
      assert.deepEqual(place.latest_ground_observation.photo_ids, ['ph-0123456789ab']);
      assert.equal(place.latest_ground_observation.verification_status, 'GROUND_VERIFIED');
      assert.deepEqual(place.official_records.map((r) => r.row_id), [`budget_line:${line.id}`]);
      assert.deepEqual(place.citation.map_pin_ids, [exact.id]);
      assert.ok(place.citation.source_documents.some((d) => d.row_ids.includes(`budget_line:${line.id}`)));
      assert.deepEqual(json((await db.query(sql, [exact.id, null, []])).rows[0].budget_vs_ground).official_records, []);

      // The road: money through its project ids, every row with its own amount and document, never a total.
      const r = json((await db.query(sql, [null, linkedRoad.id, []])).rows[0].budget_vs_ground);
      assert.equal(r.subject.id, linkedRoad.id);
      assert.ok(r.official_records.length > 0);
      for (const rec of r.official_records) {
        assert.ok(rec.source_document_id && rec.verification_status && 'amount_kes' in rec && rec.county_id === linkedRoad.county_id, rec.row_id);
      }
      assert.ok(!JSON.stringify(r).match(/"(total|sum|blame|score)[a-z_]*"/i), 'nothing is summed or scored');
      assert.equal(r.latest_ground_observation.row_id, 'road_condition_observation:rc-kobo-new');
      assert.equal(r.latest_ground_observation.grade, 'impassable');
      assert.equal(r.ground_observation_count, 2);
      assert.deepEqual(r.citation.map_pin_ids, []);
      assert.deepEqual(r.citation.ward_ids, [...linkedRoad.ward_ids].sort());
      assert.deepEqual(r.citation.observation_ids, ['road_condition_observation:rc-kobo-new']);

      // Sensitive places: never exact, and their observations show no photo.
      await db.query(`INSERT INTO place (id, dataset, county_id, ward_id, name, category, location_precision, is_sensitive)
        VALUES ('t-sacred', 'facility', 'nyamira', 'esise', 'Test', 'Sacred site', 'ward_only', true)`);
      await assert.rejects(db.query(`INSERT INTO observation (id, kind, place_id, observed_on, status, is_sensitive, location_precision, lon, lat)
        VALUES ('t-o1', 'facility_capability', 't-sacred', '2026-11-30', 'unknown', true, 'exact', 34.9, -0.6)`));
      await assert.rejects(db.query(`INSERT INTO observation (id, kind, place_id, observed_on, status, photo_ids)
        VALUES ('t-o2', 'facility_capability', 't-sacred', '2026-11-30', 'unknown', '{ph-000000000000}')`), 'photo ids need the face and plate checks');
      await db.query(`INSERT INTO observation (id, kind, place_id, observed_on, status, is_sensitive, photo_ids, photo_ref, photo_faces_checked, photo_plates_checked)
        VALUES ('t-o3', 'facility_capability', 't-sacred', '2026-11-30', 'unknown', true, '{ph-000000000000}', 'ph-000000000000', true, true)`);
      const hidden = (await db.query(`SELECT photo_ids, photo_ref, lon, location_precision FROM public_observation WHERE id = 't-o3'`)).rows[0];
      assert.deepEqual([hidden.photo_ids, hidden.photo_ref, hidden.lon, hidden.location_precision], [[], null, null, 'ward_only']);
      await db.query(`DELETE FROM observation WHERE id = 't-o3'`);
      await db.query(`DELETE FROM place WHERE id = 't-sacred'`);

      // Back to the site files: the synthetic observations leave the database again.
      const back = await loadTables(db, tables);
      assert.equal(back.observation.removed, 1);
      assert.equal(back.road_condition_observation.removed, 2);
    });
  } finally {
    await db.close();
  }
});
