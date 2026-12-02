// Adds editor-accepted facility observations from a review export
// (/api/review-facilities-export) to src/data/facility-observations.json.
// Dry run by default; pass --write to change the file. publishedAt records when
// the observation entered the public data; readers see it after the next deploy.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { validateFacilityObservations } from '../src/lib/facility-observations.js';
import { mergeReviewed, runImport } from './import-reviewed.js';
import { GROUND_FIELDS, prepareGroundItem, validateGroundFields } from './fieldwork/lib/ground-fields.mjs';

const dataPath = fileURLToPath(new URL('../src/data/facility-observations.json', import.meta.url));
const require = createRequire(import.meta.url);
// Both counties: a field visit to a Kisii facility is imported the same way as one in Nyamira.
const facilities = [...require('../src/data/facilities.json'), ...require('../src/data/counties/kisii/facilities.json')];
const exportFields = [
  'id', 'facilityId', 'category', 'capability', 'scope', 'status',
  'observedOn', 'source', 'sourceRef', 'evidence', 'reviewedAt',
  // Field visits only (scripts/fieldwork/kobo-to-review.mjs, docs/FIELD_TO_DATABASE.md).
  'placeStatus', 'condition', ...GROUND_FIELDS,
];
const PLACE_STATUSES = new Set(['open', 'closed', 'under-construction', 'stalled', 'unknown']);
const CONDITIONS = new Set(['good', 'fair', 'poor', 'unknown']);

export function validateFieldFacilityObservations(records, list = facilities) {
  validateFacilityObservations(records, list);
  for (const r of records) {
    if (r.placeStatus !== undefined && !PLACE_STATUSES.has(r.placeStatus)) throw new Error(`Facility observation ${r.id} has an unsupported placeStatus.`);
    if (r.condition !== undefined && !CONDITIONS.has(r.condition)) throw new Error(`Facility observation ${r.id} has an unsupported condition.`);
  }
  return validateGroundFields(records, { label: 'Facility observation' });
}

export function mergeFacilityObservations(existing, exported, publishedAt, list = facilities) {
  const byId = new Map(list.map((f) => [f.id, f]));
  return mergeReviewed({ existing, exported, publishedAt, fields: exportFields,
    prepare: (item) => prepareGroundItem(item, { category: byId.get(item?.facilityId)?.category }),
    validate: (records) => validateFieldFacilityObservations(records, list) });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runImport({ script: 'scripts/import-facility-observations.js', dataPath, merge: mergeFacilityObservations,
    describe: (r) => `${r.facilityId} · ${r.capability} · ${r.status} on ${r.observedOn}` });
}
