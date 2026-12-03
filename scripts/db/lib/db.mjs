// Database side of the loader and exporter: migrations, idempotent upserts and reads.
// Works with any object that has query(text, params) and exec(sql): node-postgres or PGlite.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { repoRoot } from './read-data.mjs';
import { TABLE_ORDER, TABLE_FILES } from './map.mjs';

export const MIGRATIONS_DIR = path.join(repoRoot, 'db', 'migrations');
export const OPTIONAL_MIGRATIONS_DIR = path.join(repoRoot, 'db', 'migrations-optional');

export function listMigrations({ withVector = false } = {}) {
  const read = (dir) => fs.readdirSync(dir).filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f)).sort().map((f) => {
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    return { name: f, sql, sha256: createHash('sha256').update(sql).digest('hex') };
  });
  return [...read(MIGRATIONS_DIR), ...(withVector ? read(OPTIONAL_MIGRATIONS_DIR) : [])];
}

/** Applies pending migrations in order, each in its own transaction. Applied files must not change. */
export async function migrate(db, { withVector = false, log = () => {} } = {}) {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Map((await db.query('SELECT name, sha256 FROM schema_migrations')).rows.map((r) => [r.name, r.sha256]));
  const applied = [];
  for (const m of listMigrations({ withVector })) {
    if (done.has(m.name)) {
      if (done.get(m.name) !== m.sha256) throw new Error(`Migration ${m.name} was changed after it was applied. Add a new migration instead.`);
      continue;
    }
    log(`applying ${m.name}`);
    await db.exec('BEGIN');
    try {
      await db.exec(m.sql);
      await db.query('INSERT INTO schema_migrations (name, sha256) VALUES ($1, $2)', [m.name, m.sha256]);
      await db.exec('COMMIT');
    } catch (e) {
      await db.exec('ROLLBACK');
      throw new Error(`${m.name}: ${e.message}`);
    }
    applied.push(m.name);
  }
  return applied;
}

// Columns that need a SQL expression or a cast on the way in.
const GEOM_EXPR = {
  county: { from: 'geom_wkt', to: 'geom', expr: (p) => `ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_GeomFromText(${p}::text, 4326)), 3))` },
  ward: { from: 'geom_wkt', to: 'geom', expr: (p) => `ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_GeomFromText(${p}::text, 4326)), 3))` },
  road: { from: 'geom_wkt', to: 'geom', expr: (p) => `ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_GeomFromText(${p}::text, 4326)), 2))` },
};
const JSONB = new Set(['attributes', 'checks', 'items']);
const TEXT_ARRAY = new Set(['ward_ids', 'project_refs', 'audit_refs', 'photo_ids']);

function columnsOf(rows) {
  const cols = [];
  const seen = new Set();
  for (const r of rows) for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); cols.push(k); }
  return cols;
}

/** Builds one INSERT ... ON CONFLICT statement for a batch of rows. Exported for tests. */
export function upsertStatement(table, rows) {
  const cols = columnsOf(rows);
  const geom = GEOM_EXPR[table];
  const target = cols.map((c) => (geom && c === geom.from ? geom.to : c));
  const params = [];
  const tuples = rows.map((r) => {
    const parts = cols.map((c) => {
      let v = r[c] === undefined ? null : r[c];
      if (JSONB.has(c)) v = JSON.stringify(v ?? (c === 'checks' || c === 'items' ? [] : {}));
      params.push(v);
      const p = `$${params.length}`;
      if (geom && c === geom.from) return geom.expr(p);
      if (JSONB.has(c)) return `${p}::jsonb`;
      if (TEXT_ARRAY.has(c)) return `${p}::text[]`;
      return p;
    });
    return `(${parts.join(', ')})`;
  });
  const updatable = target.filter((c) => c !== 'id');
  const sql = `INSERT INTO ${table} (${target.join(', ')}) VALUES ${tuples.join(', ')}
ON CONFLICT (id) DO UPDATE SET ${updatable.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}
WHERE (${updatable.map((c) => `${table}.${c}`).join(', ')}) IS DISTINCT FROM (${updatable.map((c) => `EXCLUDED.${c}`).join(', ')})`;
  return { sql, params };
}

/**
 * Writes all tables in one transaction: upsert every row by id, then remove rows that came from
 * the same data files but are no longer in them. Rows from other origins are never touched.
 */
export async function loadTables(db, tables, { batchSize = 200, log = () => {} } = {}) {
  const summary = {};
  await db.exec('BEGIN');
  try {
    for (const t of TABLE_ORDER) {
      const rows = tables[t] ?? [];
      for (let i = 0; i < rows.length; i += batchSize) {
        const { sql, params } = upsertStatement(t, rows.slice(i, i + batchSize));
        await db.query(sql, params);
      }
      summary[t] = { upserted: rows.length, removed: 0 };
    }
    for (const t of [...TABLE_ORDER].reverse()) {
      const rows = tables[t] ?? [];
      const ownFiles = TABLE_FILES[t];
      if (!ownFiles.length) continue;
      const res = await db.query(
        `DELETE FROM ${t} WHERE origin_file = ANY($1::text[]) AND NOT (id = ANY($2::text[]))`,
        [ownFiles, rows.map((r) => r.id)],
      );
      summary[t].removed = res.affectedRows ?? res.rowCount ?? 0;
    }
    await db.exec('COMMIT');
  } catch (e) {
    await db.exec('ROLLBACK');
    throw e;
  }
  log(summary);
  return summary;
}

/** Reads rows back for export. Places come through public_place so precision rules apply. */
export async function readTables(db) {
  const out = {};
  for (const t of TABLE_ORDER) {
    let sql;
    if (t === 'place') {
      sql = `SELECT (to_jsonb(p) - 'geom') || jsonb_build_object('lon', v.lon, 'lat', v.lat, 'ward_id', v.ward_id,
               'location_precision', v.location_precision) AS row
             FROM place p JOIN public_place v ON v.id = p.id ORDER BY p.origin_file, p.source_order, p.id`;
    } else if (GEOM_EXPR[t]) {
      sql = `SELECT (to_jsonb(x) - 'geom') || jsonb_build_object('geom_wkt', ST_AsText(x.geom)) AS row
             FROM ${t} x ORDER BY x.origin_file, x.source_order, x.id`;
    } else {
      sql = `SELECT to_jsonb(x) AS row FROM ${t} x ORDER BY x.origin_file, x.source_order, x.id`;
    }
    out[t] = (await db.query(sql)).rows.map((r) => r.row);
  }
  return out;
}

export async function countTables(db) {
  const out = {};
  for (const t of TABLE_ORDER) out[t] = Number((await db.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n);
  return out;
}
