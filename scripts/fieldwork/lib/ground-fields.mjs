// Ground-verification fields on a reviewed observation (docs/FIELD_TO_DATABASE.md). Shared by
// scripts/fieldwork/kobo-to-review.mjs (writes candidates), the import scripts (copy accepted ones into
// src/data/facility-observations.json and road-conditions.json) and the civic database mapping.
//
// Optional fields on a published observation, all written by the Kobo route only:
//   verificationStatus  GROUND_VERIFIED (evidence "verified") or UNVERIFIED (evidence "unverified")
//   observedAt          UTC timestamp the visit started (Kobo "start")
//   (mapper and reviewer codes are NOT published: owner decision 2 Dec 2026. They stay in the review files outside
//    the repo, so no one can trace one mapper's visits through the public data.)
//   wardId              the ward that contains the GPS point (never the ward the mapper picked)
//   locationPrecision   exact | ward_only | withheld; sensitive categories are always ward_only or withheld
//   lon, lat            the GPS point, only when locationPrecision is exact
//   photoIds            ids of photos that passed the face and number-plate check; never the image itself
import crypto from 'node:crypto';
import { isSensitiveCategory, EVIDENCE_TO_STATUS } from '../../db/lib/map.mjs';
import { isUtcTimestamp } from '../../../src/lib/facility-observations.js';

export const GROUND_FIELDS = ['verificationStatus', 'observedAt', 'mapper', 'reviewer', 'wardId', 'locationPrecision', 'lon', 'lat', 'photoIds'];
export const PRECISIONS = new Set(['exact', 'ward_only', 'withheld']);
const CODE = /^(mp|rv)-[a-z0-9][a-z0-9-]{1,23}$/;
const PHOTO_ID = /^ph-[0-9a-f]{12}$/;

/** Pseudonymous mapper code: never the Kobo username, device id or phone number. */
export function mapperCode({ username, deviceId } = {}, env = process.env) {
  const who = String(username ?? '').trim().toLowerCase();
  const device = String(deviceId ?? '').trim().toLowerCase();
  if (!who && !device) return 'mp-anon';
  const salt = env.MAPPER_SALT || env.REVIEWER_SALT;
  if (!salt) throw new Error('Set MAPPER_SALT (or REVIEWER_SALT), a secret string kept outside the repo, so mappers are stored as codes, never as usernames.');
  const key = who ? `user:${who}` : `device:${device}`;
  return 'mp-' + crypto.createHash('sha256').update(`${salt}:mapper:${key}`).digest('hex').slice(0, 8);
}

/** Stable photo id from the Kobo submission and file name. The image itself never enters the data. */
export function photoId(form, submissionId, file) {
  return 'ph-' + crypto.createHash('sha256').update(`kobo:${form}:${submissionId}:${file}`).digest('hex').slice(0, 12);
}

/**
 * Location precision for a record: a sensitive category is never exact (ward only, its point dropped).
 * Returns { locationPrecision, lon, lat, isSensitive }.
 */
export function locationRule({ category, subtype, lon, lat, requested }) {
  const isSensitive = isSensitiveCategory(category, subtype);
  const has = Number.isFinite(lon) && Number.isFinite(lat);
  let p = requested ?? (has ? 'exact' : 'ward_only');
  if (isSensitive && p === 'exact') p = 'ward_only';
  if (p === 'exact' && !has) p = 'ward_only';
  return p === 'exact'
    ? { locationPrecision: p, lon: round(lon), lat: round(lat), isSensitive }
    : { locationPrecision: p, lon: undefined, lat: undefined, isSensitive };
}
const round = (v) => Math.round(v * 1e5) / 1e5; // about 1 m

/**
 * Prepares one accepted review item for the public file: keeps only photo ids whose check is 'cleared',
 * and applies the sensitive-location rule again (whatever the review file says).
 */
export function prepareGroundItem(item, { category } = {}) {
  if (!item || item.verificationStatus === undefined) return item; // a site report from the D1 review export
  const out = { ...item };
  if (Array.isArray(item.photos)) out.photoIds = item.photos.filter((p) => p.check === 'cleared').map((p) => p.id);
  const loc = locationRule({ category: category ?? item.category, lon: item.lon, lat: item.lat, requested: item.locationPrecision });
  out.locationPrecision = loc.locationPrecision;
  out.lon = loc.lon; out.lat = loc.lat;
  delete out.mapper; delete out.reviewer; // kept in the review file outside the repo, never published
  return out;
}

/** Checks the ground fields of published records. `categoryOf(record)` gives the record's category. */
export function validateGroundFields(records, { categoryOf = (r) => r.category, label = 'Observation' } = {}) {
  for (const r of records) {
    if (r.verificationStatus === undefined) {
      for (const f of GROUND_FIELDS) if (r[f] !== undefined) throw new Error(`${label} ${r.id} has ${f} without verificationStatus.`);
      continue;
    }
    const at = `${label} ${r.id}`;
    if (EVIDENCE_TO_STATUS[r.evidence] !== r.verificationStatus) throw new Error(`${at}: verificationStatus ${r.verificationStatus} does not match evidence ${r.evidence}.`);
    if (!['GROUND_VERIFIED', 'UNVERIFIED'].includes(r.verificationStatus)) throw new Error(`${at}: a field record is GROUND_VERIFIED or UNVERIFIED.`);
    if (!isUtcTimestamp(r.observedAt) || r.observedAt.slice(0, 10) > r.publishedAt?.slice(0, 10)) throw new Error(`${at} needs a UTC observedAt no later than publication.`);
    if (r.mapper !== undefined || r.reviewer !== undefined) throw new Error(`${at} must not carry mapper or reviewer codes; they stay in the review file outside the repo.`);
    if (typeof r.wardId !== 'string' || !r.wardId) throw new Error(`${at} needs the wardId from its GPS point.`);
    if (!PRECISIONS.has(r.locationPrecision)) throw new Error(`${at} has an unsupported locationPrecision.`);
    const hasPoint = r.lon !== undefined || r.lat !== undefined;
    if (r.locationPrecision === 'exact' && !(Number.isFinite(r.lon) && Number.isFinite(r.lat))) throw new Error(`${at} is exact but has no point.`);
    if (r.locationPrecision !== 'exact' && hasPoint) throw new Error(`${at} is ${r.locationPrecision} but carries a point.`);
    if (isSensitiveCategory(categoryOf(r)) && r.locationPrecision === 'exact') throw new Error(`${at} is in a sensitive category and can never be exact.`);
    if (!Array.isArray(r.photoIds) || r.photoIds.some((p) => !PHOTO_ID.test(p))) throw new Error(`${at} needs a photoIds list of photo ids (ph-...).`);
  }
  return records;
}
