// Mock Neon client and Workers AI binding for the internal assistant's tests and walkthrough. No network.
// Every row here is a TEST FIXTURE with made-up amounts and document ids; none of it is a real figure.
import { civicQueries } from '../../functions/_shared/civic.generated.js';

const nameOf = (text) => Object.keys(civicQueries).find((k) => civicQueries[k] === text) || null;

export const DOCS = {
  'fixture-nyamira-pbb': { title: 'TEST FIXTURE: Nyamira county budget document', url: 'https://example.org/fixture-nyamira-pbb.pdf' },
  'fixture-kisii-pbb': { title: 'TEST FIXTURE: Kisii county budget document', url: 'https://example.org/fixture-kisii-pbb.pdf' },
  'fixture-ngcdf-borabu': { title: 'TEST FIXTURE: NG-CDF Borabu project list', url: 'https://example.org/fixture-ngcdf.pdf' },
  'fixture-roads-report': { title: 'TEST FIXTURE: county roads progress report', url: 'https://example.org/fixture-roads.pdf' },
  'fixture-facility-list': { title: 'TEST FIXTURE: facility list', url: 'https://example.org/fixture-facilities.pdf' },
};

const doc = (id) => ({ source_document_id: id, source_title: DOCS[id]?.title, source_url: DOCS[id]?.url });

export const BUDGET_LINES = [
  { id: 'bl-fx-001', county_id: 'nyamira', constituency_id: '273', ward_id: 'esise', financial_year: '2025/26', period_text: null, department: 'Health Services', item: 'Esise dispensary maternity wing', measure: 'budgeted', amount_kes: '4500000', verification_status: 'OFFICIAL_RECORD', source_page: 'p.43', ...doc('fixture-nyamira-pbb') },
  { id: 'bl-fx-002', county_id: 'nyamira', constituency_id: '273', ward_id: 'esise', financial_year: '2025/26', period_text: null, department: 'Education', item: 'ECDE classroom', measure: 'budgeted', amount_kes: '2300000', verification_status: 'OFFICIAL_RECORD', source_page: 'p.44', ...doc('fixture-nyamira-pbb') },
  { id: 'bl-fx-003', county_id: 'nyamira', constituency_id: '273', ward_id: 'esise', financial_year: '2025/26', period_text: null, department: 'Health Services', item: 'Medical supplies', measure: 'budgeted', amount_kes: '1200000', verification_status: 'UNVERIFIED', source_page: 'p.45', ...doc('fixture-nyamira-pbb') },
  { id: 'bl-fx-101', county_id: 'kisii', constituency_id: '261', ward_id: 'bomariba', financial_year: '2025/26', period_text: null, department: 'Health Services', item: 'Dispensary equipment', measure: 'budgeted', amount_kes: '3100000', verification_status: 'OFFICIAL_RECORD', source_page: 'p.12', ...doc('fixture-kisii-pbb') },
];

export const NGCDF_ROWS = [
  { record: 'allocation', id: 'ngcdf-alloc-fx-1', constituency_id: '273', financial_year: '2024/25', detail: 'total allocation', amount_kes: '137000000', verification_status: 'OFFICIAL_RECORD', source_document_id: 'fixture-ngcdf-borabu', source_page: 'p.2' },
  { record: 'project', id: 'ngcdf-proj-fx-1', constituency_id: '273', financial_year: '2024/25', detail: 'Classroom block, test fixture school', amount_kes: '3000000', verification_status: 'OFFICIAL_RECORD', source_document_id: 'fixture-ngcdf-borabu', source_page: 'p.7' },
  { record: 'allocation', id: 'ngcdf-alloc-fx-2', constituency_id: '261', financial_year: '2024/25', detail: 'total allocation', amount_kes: '140000000', verification_status: 'OFFICIAL_RECORD', source_document_id: 'fixture-ngcdf-bonchari', source_page: 'p.1' },
];

export const PLACES = [
  { id: 'NYM-F0001', name: 'Ensoko Primary School', category: 'Education', county_id: 'nyamira', constituency_id: '273', ward_id: 'esise', lon: 34.9, lat: -0.6, location_precision: 'exact', verification_status: 'UNVERIFIED', source_page: null, ...doc('fixture-facility-list') },
  { id: 'NYM-F0002', name: 'Kineni Primary School', category: 'Education', county_id: 'nyamira', constituency_id: '273', ward_id: 'esise', lon: null, lat: null, location_precision: 'ward_only', verification_status: 'GROUND_VERIFIED', source_page: null, ...doc('fixture-facility-list') },
];

export const GROUND = {
  subject: { kind: 'road', id: 'NYM-R0001', name: 'Kiabonyoru Girls - Ndurumo - Legio Maria', county_id: 'nyamira', ward_ids: ['kiabonyoru'], location_precision: 'ward_only' },
  official_records: [
    { row_id: 'budget_line:bl-fx-201', table: 'budget_line', money_stream: 'county', county_id: 'nyamira', ward_id: 'kiabonyoru', financial_year: '2024/25', period_text: null, title: 'Grading and gravelling (test fixture)', measure: 'contract', amount_kes: 5200000, verification_status: 'OFFICIAL_RECORD', source_document_id: 'fixture-roads-report', source_title: DOCS['fixture-roads-report'].title, source_url: DOCS['fixture-roads-report'].url, page: 'p.12' },
  ],
  latest_ground_observation: { row_id: 'road_condition_observation:rc-fx-1', table: 'road_condition_observation', observed_on: '2026-11-20', observed_at: null, status: null, place_status: null, condition: null, grade: 'fair', scope: 'section', photo_ids: ['ph-fx-1', 'ph-fx-2'], verification_status: 'GROUND_VERIFIED', ward_id: 'kiabonyoru', location_precision: 'ward_only' },
  ground_observation_count: 1,
  citation: {
    map_pin_ids: [], ward_ids: ['kiabonyoru'], observation_ids: ['road_condition_observation:rc-fx-1'],
    source_documents: [{ source_document_id: 'fixture-roads-report', title: DOCS['fixture-roads-report'].title, issuer: null, url: DOCS['fixture-roads-report'].url, page: 'p.12', verification_status: 'OFFICIAL_RECORD', row_ids: ['budget_line:bl-fx-201', 'road:NYM-R0001'] }],
  },
};

const match = (v, p) => p === null || p === undefined || v === p;

function citation(params) {
  const [placeIds, budgetIds, ngcdfIds, contractIds, auditIds] = params;
  const rows = [
    ...PLACES.filter((r) => placeIds.includes(r.id)).map((r) => ({ ...r, t: 'place' })),
    ...BUDGET_LINES.filter((r) => budgetIds.includes(r.id)).map((r) => ({ ...r, t: 'budget_line' })),
    ...NGCDF_ROWS.filter((r) => ngcdfIds.includes(r.id)).map((r) => ({ ...r, t: 'ngcdf_project' })),
  ];
  const docs = new Map();
  for (const r of rows) {
    const key = `${r.source_document_id}|${r.source_page}|${r.verification_status}`;
    if (!docs.has(key)) docs.set(key, { source_document_id: r.source_document_id, title: DOCS[r.source_document_id]?.title || null, issuer: null, url: DOCS[r.source_document_id]?.url || null, page: r.source_page, verification_status: r.verification_status, row_ids: [] });
    docs.get(key).row_ids.push(`${r.t}:${r.id}`);
  }
  void contractIds; void auditIds;
  return [{ citation: { map_pin_ids: PLACES.filter((r) => placeIds.includes(r.id) && r.lat !== null).map((r) => r.id), ward_ids: [], source_documents: [...docs.values()] } }];
}

/** A mock of the Neon HTTP client: query(text, params) -> rows. Only whitelisted SQL text is recognised. */
export function mockDb({ textChunks = false } = {}) {
  const calls = [];
  return {
    calls,
    async query(text, params) {
      const name = nameOf(text);
      calls.push({ name, params });
      if (!name) throw new Error('mock: SQL text is not one of the whitelisted queries');
      switch (name) {
        case 'budget_lines_by_area_fy':
          return BUDGET_LINES.filter((r) => match(r.county_id, params[0]) && match(r.constituency_id, params[1]) && match(r.ward_id, params[2]) && match(r.financial_year, params[3]));
        case 'ngcdf_by_constituency_fy':
          return NGCDF_ROWS.filter((r) => match(r.constituency_id, params[0]) && match(r.financial_year, params[1]));
        case 'places_by_area':
          return PLACES.filter((r) => match(r.county_id, params[0]) && match(r.constituency_id, params[1]) && match(r.ward_id, params[2]) && (params[3] === null || r.category.toLowerCase() === params[3].toLowerCase()));
        case 'budget_vs_ground':
          return params[1] === 'NYM-R0001' ? [{ budget_vs_ground: GROUND }] : [{ budget_vs_ground: { subject: null } }];
        case 'citation_object':
          return citation(params);
        case 'text_chunk_ready':
          if (!textChunks) throw new Error('relation "text_chunk" does not exist');
          return [{ ready: 1 }];
        case 'text_chunks_hybrid':
          return [{ id: 'tc-fx-1', table_name: 'audit_finding', row_id: 'af-fx-1', county_id: 'nyamira', ward_id: null, financial_year: '2024/25', chunk: 'TEST FIXTURE: the audit note says supporting documents for road works were not provided.', distance: 0.21, verification_status: 'AUDIT_FINDING', source_document_id: 'fixture-audit', source_page: 'p.88' }];
        default:
          return [];
      }
    },
  };
}

/** A mock Workers AI binding. `phrase` returns the rephrased text for an answer (default: unchanged). */
export function mockAI({ filters = null, phrase = (t) => t } = {}) {
  const calls = [];
  return {
    calls,
    async run(model, input) {
      calls.push({ model, input });
      if (model === '@cf/baai/bge-small-en-v1.5') return { data: [Array.from({ length: 384 }, (_, i) => (i % 7) / 10)] };
      const system = input.messages?.[0]?.content || '';
      if (system.includes('JSON filters')) return { response: JSON.stringify(filters || {}) };
      return { response: phrase(input.messages?.[1]?.content || '') };
    },
  };
}
