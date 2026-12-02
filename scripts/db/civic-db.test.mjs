// Pure tests for the civic database loader and exporter: mapping functions, connection rules and
// a round trip from src/data to rows and back, with no database.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readSiteData, DATA_FILES, repoRoot } from './lib/read-data.mjs';
import {
  buildRows, countRows, statusFromEvidence, evidenceFromStatus, kes, kesBack, millionToKes, kesToMillion,
  placeLocation, svgPathToWkt, makeIdFactory, TABLE_ORDER,
} from './lib/map.mjs';
import { exportShapes, exportWards, exportFacilities, exportWardspendProjects } from './lib/shapes.mjs';
import os from 'node:os';
import { checkDatabaseUrl, loadEnvFile, pickDatabaseUrl, withVerifyFull } from './lib/connection.mjs';
import { upsertStatement, listMigrations } from './lib/db.mjs';

const data = readSiteData();
const built = buildRows(data);
// Rows as they come back from the database: plain JSON (to_jsonb), no undefined, no class instances.
const tables = JSON.parse(JSON.stringify(built.tables));

test('site evidence labels map to the five verification levels and back', () => {
  assert.equal(statusFromEvidence('verified'), 'GROUND_VERIFIED');
  assert.equal(statusFromEvidence('audit'), 'AUDIT_FINDING');
  assert.equal(statusFromEvidence('official'), 'OFFICIAL_RECORD');
  assert.equal(statusFromEvidence('unverified'), 'UNVERIFIED');
  for (const l of ['verified', 'audit', 'official', 'unverified']) assert.equal(evidenceFromStatus(statusFromEvidence(l)), l);
  assert.throws(() => statusFromEvidence('probably'), /Unknown evidence label/);
  assert.throws(() => evidenceFromStatus('ELDER_OR_ACADEMIC_VERIFIED'), /no site evidence label/);
});

test('money is integer shillings; cents are kept, never invented', () => {
  assert.deepEqual(kes(500000), { amount_kes: 500000, amount_recorded: null });
  assert.deepEqual(kes(140081460.14), { amount_kes: 140081460, amount_recorded: '140081460.14' });
  assert.deepEqual(kes(109040875.5), { amount_kes: 109040876, amount_recorded: '109040875.5' });
  assert.deepEqual(kes(null), { amount_kes: null, amount_recorded: null });
  assert.throws(() => kes(1.234), /more than two decimal places/);
  assert.equal(kesBack('140081460', '140081460.14'), 140081460.14);
  assert.equal(kesBack('500000', null), 500000);
  assert.equal(millionToKes(726.1), 726100000);
  assert.equal(millionToKes(296.77), 296770000);
  assert.equal(kesToMillion('296770000'), 296.77);
  assert.equal(millionToKes(null), null);
});

test('every amount in every table is a whole number of shillings', () => {
  for (const t of TABLE_ORDER) {
    for (const r of tables[t]) {
      for (const k of ['amount_kes', 'actual_kes']) if (r[k] !== undefined && r[k] !== null) assert.ok(Number.isSafeInteger(r[k]), `${t} ${r.id} ${k}`);
    }
  }
});

test('sensitive cultural locations are ward-level only and never carry coordinates', () => {
  assert.deepEqual(placeLocation({ lon: 34.9, lat: -0.5, category: 'Health' }), { lon: 34.9, lat: -0.5, location_precision: 'exact', is_sensitive: false, dropped: false });
  const sacred = placeLocation({ lon: 34.9, lat: -0.5, category: 'Sacred site' });
  assert.equal(sacred.location_precision, 'ward_only');
  assert.equal(sacred.lon, null);
  assert.equal(sacred.is_sensitive, true);
  assert.equal(sacred.dropped, true);
  assert.equal(placeLocation({ category: 'Market' }).location_precision, 'ward_only');
  assert.equal(placeLocation({ lon: 1, lat: 1, category: 'Market', withheld: true }).location_precision, 'withheld');
  for (const p of tables.place) {
    if (p.location_precision !== 'exact') assert.equal(p.lon, null, p.id);
    if (p.is_sensitive) assert.notEqual(p.location_precision, 'exact', p.id);
  }
});

test('ward outlines invert the geo.json projection to longitude and latitude', () => {
  const { proj } = data.geo;
  const wkt = svgPathToWkt('M0 0L10 0L10 10Z', proj);
  assert.match(wkt, /^MULTIPOLYGON\(\(\(/);
  const first = wkt.match(/\(\(\(([-\d.]+) ([-\d.]+)/);
  assert.ok(Math.abs(Number(first[1]) - proj.minx) < 1e-6);
  assert.ok(Math.abs(Number(first[2]) - proj.maxy) < 1e-6);
  // Every ward lies in the Gusii highlands.
  for (const w of tables.ward) {
    assert.ok(w.geom_wkt, `${w.id} has an outline`);
    for (const [, lon, lat] of w.geom_wkt.matchAll(/([-\d.]+) ([-\d.]+)/g)) {
      assert.ok(Number(lon) > 34.4 && Number(lon) < 35.3 && Number(lat) > -1.1 && Number(lat) < -0.3, `${w.id} ${lon} ${lat}`);
    }
  }
});

test('content ids are stable and duplicates are numbered in file order', () => {
  const a = makeIdFactory();
  const b = makeIdFactory();
  const row = { x: 1, y: [2, 3] };
  const first = a('p-', row);
  assert.equal(first, b('p-', { y: [2, 3], x: 1 }), 'key order does not change the id');
  assert.equal(a('p-', row), `${first}-2`);
  assert.deepEqual(buildRows(data).tables.budget_line.map((r) => r.id), built.tables.budget_line.map((r) => r.id));
});

test('every row has provenance: origin file, verification level, and a known source document', () => {
  const docs = new Set(tables.source_document.map((d) => d.id));
  for (const t of TABLE_ORDER) {
    for (const r of tables[t]) {
      assert.ok(r.origin_file, `${t} ${r.id} origin_file`);
      assert.ok(r.verification_status, `${t} ${r.id} verification_status`);
      if (r.source_document_id) assert.ok(docs.has(r.source_document_id), `${t} ${r.id} source`);
    }
  }
  for (const t of ['place', 'budget_line', 'ngcdf_allocation', 'ngcdf_project', 'contract', 'audit_finding', 'audit_opinion']) {
    for (const r of tables[t]) assert.ok(r.source_document_id, `${t} ${r.id} names its source document`);
  }
});

test('county money, NG-CDF and national money stay apart', () => {
  assert.ok(tables.budget_line.every((b) => !b.money_stream || b.money_stream === 'county'));
  assert.ok(tables.ngcdf_project.length > 0 && tables.ngcdf_allocation.length > 0);
  assert.equal(tables.ngaaf_line.length, 0);
  const streams = new Set(tables.contract.map((c) => c.money_stream));
  assert.deepEqual([...streams].sort(), ['county', 'national', 'ngcdf']);
  for (const c of tables.contract) if (c.group_key === 'ng-cdf') assert.equal(c.money_stream, 'ngcdf');
  for (const c of tables.contract) if (c.classification) assert.equal(c.money_stream, 'national', c.id);
});

test('both counties are loaded on equal terms', () => {
  const counties = (rows) => new Set(rows.map((r) => r.county_id));
  assert.deepEqual([...counties(tables.ward)].sort(), ['kisii', 'nyamira']);
  assert.deepEqual([...counties(tables.place)].sort(), ['kisii', 'nyamira']);
  const cob = tables.budget_line.filter((b) => b.id.startsWith('cob-'));
  assert.deepEqual([...counties(cob)].sort(), ['kisii', 'nyamira']);
});

test('no private individuals: office holders, people tree and withheld contractors are not loaded', () => {
  const json = JSON.stringify(tables);
  const leaders = JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/leaders.json'), 'utf8'));
  for (const l of [...leaders.county, ...leaders.national]) assert.ok(!json.includes(l.name), `${l.office} name not loaded`);
  for (const c of data.contracts.contracts.filter((x) => x.contractorWithheld)) {
    const row = tables.contract.find((r) => r.id === c.id);
    assert.equal(row.contractor, null);
    assert.ok(!JSON.stringify(row).includes(String(c.contractor ?? '\u0000')), `${c.id} contractor kept out of attributes`);
  }
  const files = new Set(Object.values(DATA_FILES));
  for (const f of ['src/data/leaders.json', 'src/data/people-tree.json', 'src/data/living/photos.json']) assert.ok(!files.has(f), f);
  const columns = new Set(TABLE_ORDER.flatMap((t) => tables[t].flatMap((r) => Object.keys(r))));
  for (const c of ['phone', 'email', 'consent', 'voice', 'payout', 'national_id']) assert.ok(![...columns].some((k) => k.includes(c)), c);
});

test('round trip: wards, register wards, places and budget lines come back exactly as the site reads them', () => {
  const byFile = Object.fromEntries(Object.entries(DATA_FILES).map(([k, v]) => [v, data[k]]));
  for (const e of exportShapes(tables)) {
    const want = e.part ? byFile[e.file][e.part] : byFile[e.file];
    assert.deepStrictEqual(e.value, want, e.file);
  }
  assert.equal(exportWards(tables).length, data.wards.length);
  assert.equal(exportFacilities(tables, DATA_FILES.facilities).length, data.facilities.length);
  assert.equal(exportWardspendProjects(tables).length, data.wardspend.projects.length);
});

test('round trip through Postgres-style values (bigint and numeric as strings)', () => {
  const pgLike = JSON.parse(JSON.stringify(tables), (k, v) => (['amount_kes', 'amount_recorded', 'actual_kes', 'source_order'].includes(k) && v !== null && v !== undefined ? String(v) : v));
  assert.deepStrictEqual(exportWardspendProjects(pgLike), data.wardspend.projects);
  const money = exportShapes(pgLike).find((e) => e.file === DATA_FILES.money);
  assert.deepStrictEqual(money.value, data.money.years);
});

test('a place marked ward_only exports without coordinates', () => {
  const copy = JSON.parse(JSON.stringify(tables));
  const p = copy.place.find((x) => x.dataset === 'facility' && x.location_precision === 'exact');
  p.location_precision = 'ward_only';
  const out = exportFacilities(copy, p.origin_file).find((x) => x.id === p.id);
  assert.equal(out.coordinates, null);
});

test('DATABASE_URL rules: required, from the environment, production flag must match the host', () => {
  assert.throws(() => checkDatabaseUrl(undefined), /DATABASE_URL is not set/);
  assert.throws(() => checkDatabaseUrl(''), /not set/);
  assert.throws(() => checkDatabaseUrl('mysql://x@localhost/db'), /postgres/);
  assert.throws(() => checkDatabaseUrl('postgres://u:p@localhost:5432/civic', { production: true }), /points to this machine/);
  assert.throws(() => checkDatabaseUrl('postgres://u:p@127.0.0.1/civic', { production: true }), /points to this machine/);
  assert.throws(() => checkDatabaseUrl('postgres://u:p@ep-x.neon.tech/neondb?sslmode=require'), /Add --production/);
  assert.throws(() => checkDatabaseUrl('postgres://u:p@ep-x.neon.tech/neondb', { production: true }), /sslmode=require/);
  assert.equal(checkDatabaseUrl('postgres://u:p@localhost/civic').local, true);
  assert.equal(checkDatabaseUrl('postgresql://u:p@ep-x.neon.tech/neondb?sslmode=require', { production: true }).local, false);
});

test('--env-file reads only the two URL variables, from outside the repo, without overriding the environment', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'civic-env-'));
  const file = path.join(dir, '.env.local');
  fs.writeFileSync(file, 'DATABASE_URL="postgres://u:p@ep-a-pooler.neon.tech/neondb?sslmode=require"\r\nOTHER_SECRET=x\n# note\nexport DATABASE_URL_UNPOOLED=postgres://u:p@ep-a.neon.tech/neondb?sslmode=require\n');
  try {
    const env = {};
    assert.deepEqual(loadEnvFile(file, { env, repoRoot }), ['DATABASE_URL', 'DATABASE_URL_UNPOOLED']);
    assert.equal(env.OTHER_SECRET, undefined);
    assert.equal(env.DATABASE_URL, 'postgres://u:p@ep-a-pooler.neon.tech/neondb?sslmode=require');
    assert.equal(pickDatabaseUrl(env, { unpooled: true }).name, 'DATABASE_URL_UNPOOLED');
    assert.equal(pickDatabaseUrl(env).name, 'DATABASE_URL');
    assert.equal(pickDatabaseUrl({ DATABASE_URL: 'x' }, { unpooled: true }).name, 'DATABASE_URL', 'falls back to DATABASE_URL');
    const kept = { DATABASE_URL: 'postgres://already@localhost/x' };
    loadEnvFile(file, { env: kept, repoRoot });
    assert.equal(kept.DATABASE_URL, 'postgres://already@localhost/x');
    assert.throws(() => loadEnvFile(path.join(repoRoot, 'package.json'), { env: {}, repoRoot }), /outside the repo/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.match(withVerifyFull('postgres://u:p@h.neon.tech/db?sslmode=require'), /sslmode=verify-full/);
  assert.match(withVerifyFull('postgres://u:p@localhost/db'), /^postgres:\/\/u:p@localhost\/db$/);
});

test('upserts are idempotent statements keyed on id that skip unchanged rows', () => {
  const { sql, params } = upsertStatement('ward', tables.ward.slice(0, 2));
  assert.match(sql, /^INSERT INTO ward \(/);
  assert.match(sql, /ON CONFLICT \(id\) DO UPDATE SET/);
  assert.match(sql, /IS DISTINCT FROM/);
  assert.match(sql, /ST_GeomFromText\(\$\d+::text, 4326\)/);
  assert.ok(!/\bgeom_wkt\b/.test(sql));
  assert.equal(params.length, Object.keys(tables.ward[0]).length * 2);
  assert.ok(!upsertStatement('place', tables.place.slice(0, 1)).sql.includes(' geom'), 'generated place.geom is never written');
});

test('migrations are numbered, snake_case, and the vector extension is optional', () => {
  const core = listMigrations();
  assert.ok(core.length >= 7);
  core.forEach((m, i) => assert.match(m.name, new RegExp(`^${String(i + 1).padStart(4, '0')}_[a-z0-9_]+\\.sql$`)));
  assert.ok(!core.some((m) => /extension[^;]*vector/i.test(m.sql)), 'vector is not in the core migrations');
  const all = listMigrations({ withVector: true });
  assert.ok(all.some((m) => /CREATE EXTENSION IF NOT EXISTS vector/.test(m.sql)));
  const sql = core.map((m) => m.sql).join('\n');
  for (const t of TABLE_ORDER) {
    assert.match(sql, new RegExp(`CREATE TABLE ${t} \\(`), t);
    const body = sql.slice(sql.indexOf(`CREATE TABLE ${t} (`)).split(/\n\);/)[0];
    for (const c of ['source_document_id', 'verification_status', 'origin_file', 'created_at', 'updated_at']) assert.ok(body.includes(c), `${t}.${c}`);
  }
  assert.ok(!sql.includes(String.fromCharCode(0x2014)), 'no em dashes');
});

test('dry-run counts', () => {
  const c = countRows(tables);
  assert.equal(c.county, 2);
  assert.equal(c.constituency, 13);
  assert.equal(c.ward, 65);
  assert.equal(c.place, data.facilities.length + data.kisiiFacilities.length + data.wardPlaces.length + data.towns.places.length);
  assert.equal(c.contract, data.contracts.contracts.length);
  assert.equal(c.observation, 0);
});
