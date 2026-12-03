// The whitelist of parameterised queries the internal assistant may run (SQL text from db/queries, copied into
// civic.generated.js by scripts/build-function-data.js). Model output can never become SQL: a caller names a query
// from QUERY_SPECS and gives filter values; each value is checked against the allowed set and bound as a parameter.
import { civicQueries, wardRegister } from '../civic.generated.js';
import { CATEGORIES, COUNTIES, isFinancialYear } from './parse.js';

const CONSTITUENCY_IDS = new Set(wardRegister.constituencies.map((c) => c.code));
const WARD_IDS = new Set(wardRegister.wards.map((w) => w.slug));
const DB_STREAMS = new Set(['county', 'ngcdf', 'ngaaf', 'national']);
const ROW_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;

// Validators: return the value to bind, or null ("any"). Anything not allowed becomes null and is reported.
const check = {
  county: (v) => (COUNTIES.includes(v) ? v : null),
  constituency: (v) => (CONSTITUENCY_IDS.has(v) ? v : null),
  ward: (v) => (WARD_IDS.has(v) ? v : null),
  fy: (v) => (isFinancialYear(v) ? v : null),
  db_stream: (v) => (DB_STREAMS.has(v) ? v : null),
  place_category: (v) => (CATEGORIES[v]?.place ?? null),
  limit: (v) => (Number.isInteger(v) && v > 0 && v <= 200 ? v : null),
  row_id: (v) => (typeof v === 'string' && ROW_ID.test(v) ? v : null),
  id_array: (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && ROW_ID.test(x)).slice(0, 200) : []),
  link_array: (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && /^(budget_line|ngcdf_project|contract|audit_finding):[A-Za-z0-9_.:-]{1,80}$/.test(x)).slice(0, 50) : []),
  vector: (v) => (Array.isArray(v) && v.length === 384 && v.every(Number.isFinite) ? `[${v.join(',')}]` : null),
  table_name: (v) => (['budget_line', 'audit_finding', 'ngcdf_project', 'contract'].includes(v) ? v : null),
};

// Each spec lists its positional parameters ($1, $2 ...) as [filter key, validator].
export const QUERY_SPECS = Object.freeze({
  places_by_area: [['county', 'county'], ['constituency', 'constituency'], ['ward', 'ward'], ['category', 'place_category'], ['limit', 'limit']],
  budget_lines_by_area_fy: [['county', 'county'], ['constituency', 'constituency'], ['ward', 'ward'], ['financial_year', 'fy'], ['measure', null], ['limit', 'limit']],
  ngcdf_by_constituency_fy: [['constituency', 'constituency'], ['financial_year', 'fy']],
  contracts_by_area_fy: [['county', 'county'], ['constituency', 'constituency'], ['ward', 'ward'], ['financial_year', 'fy'], ['db_stream', 'db_stream'], ['limit', 'limit']],
  audit_findings_by_area_fy: [['county', 'county'], ['ward', 'ward'], ['financial_year', 'fy'], ['db_stream', 'db_stream']],
  money_by_stream: [['county', 'county'], ['financial_year', 'fy']],
  budget_vs_ground: [['place_id', 'row_id'], ['road_id', 'row_id'], ['links', 'link_array']],
  citation_object: [['place_ids', 'id_array'], ['budget_line_ids', 'id_array'], ['ngcdf_project_ids', 'id_array'], ['contract_ids', 'id_array'], ['audit_finding_ids', 'id_array']],
  text_chunk_ready: [],
  text_chunks_hybrid: [['county', 'county'], ['financial_year', 'fy'], ['table_name', 'table_name'], ['embedding', 'vector'], ['limit', 'limit']],
});

// Which query answers which intent. Nothing else can be chosen.
export const INTENT_QUERY = Object.freeze({
  places: 'places_by_area',
  budget: 'budget_lines_by_area_fy',
  ngcdf: 'ngcdf_by_constituency_fy',
  ngaaf: 'money_by_stream',
  contracts: 'contracts_by_area_fy',
  audit: 'audit_findings_by_area_fy',
  budget_vs_ground: 'budget_vs_ground',
});

/** The query name for an intent, or null. Input that is not a known intent (including SQL) gives null. */
export function chooseQuery(intent) {
  return typeof intent === 'string' && Object.hasOwn(INTENT_QUERY, intent) ? INTENT_QUERY[intent] : null;
}

/** Builds the bound parameter list for a whitelisted query. Throws for any name not in QUERY_SPECS. */
export function buildParams(name, filters = {}) {
  if (typeof name !== 'string' || !Object.hasOwn(QUERY_SPECS, name)) throw new Error('Query is not on the whitelist.');
  return QUERY_SPECS[name].map(([key, kind]) => {
    if (kind === null) return null; // parameters the assistant never sets (budget measure): always "any"
    const v = check[kind](filters[key]);
    return v === undefined ? null : v;
  });
}

/** Runs a whitelisted query with validated parameters. db has query(text, params) -> rows (Neon HTTP driver shape). */
export async function runQuery(db, name, filters) {
  const params = buildParams(name, filters);
  const text = civicQueries[name];
  if (!text) throw new Error('Query text is missing.');
  const rows = await db.query(text, params);
  return { name, params, rows: Array.isArray(rows) ? rows : rows?.rows || [] };
}

/** Neon serverless HTTP client (only loaded when DATABASE_URL is set; tests inject a mock instead). */
export async function neonClient(url) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);
  return { query: (text, params) => sql.query(text, params) };
}
