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
  } finally {
    await db.close();
  }
});
