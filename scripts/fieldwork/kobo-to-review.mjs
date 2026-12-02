// KoboToolbox field visits -> editor review candidates (docs/FIELD_TO_DATABASE.md).
//
// Reads an export of the place-visit or road-check form (CSV or JSON from KoboToolbox, or the Kobo API with
// KOBO_TOKEN from the environment), checks every submission and writes candidates in the review export format the
// import scripts already read ({ items, skipped }). Nothing is published here: an editor accepts items, then the
// import scripts add accepted ones to the site data, and the civic database loader takes them from there.
//
//   node scripts/fieldwork/kobo-to-review.mjs --form place-visit --in export.csv --out D:/gusii-review/pv.json
//   node scripts/fieldwork/kobo-to-review.mjs --form road-check --kobo --out D:/gusii-review/rc.json
//   node scripts/fieldwork/kobo-to-review.mjs --accept D:/gusii-review/pv.json --reviewer rv-ab12cd34 [--ids a,b --note "..."]
//
// Rules:
// - Ward, constituency and county come from the GPS point and the ward outlines, never from the ward the mapper
//   picked or from free text. A different pick is flagged 'ward-mismatch' for the editor.
// - A point outside Kisii and Nyamira, a missing GPS point, a missing required answer or a bad timestamp is refused.
// - Personal data stays in Kobo: usernames, device ids and phone numbers become a pseudonymous mapper code
//   (MAPPER_SALT or REVIEWER_SALT); notes, the institution's contact and any other free text are never copied.
// - Photos are referenced by id only. A photo counts as cleared only when its record in src/data/living/photos.json
//   is approved (docs/PLACE_PHOTOS.md, then scripts/fieldwork/process-photos.mjs); otherwise 'needs-blur-check'.
// - GROUND_VERIFIED needs a field-team visit, a GPS point inside the two counties and a photo taken on the visit.
// - Sensitive categories (sacred sites, medicinal plant habitats, elders' homes ...) are always ward_only.
// - Records facts and dates only: no claims about candidates or officials (election year, brief Part B rule 9).
// - Review files hold GPS points: keep them outside the repository (the script refuses a path inside it).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './build-forms.mjs';
import { makeWardLocator } from './lib/ward-locator.mjs';
import { mapperCode, photoId, locationRule } from './lib/ground-fields.mjs';
import { placeById } from '../../src/lib/places.js';
import register from '../../src/data/ward-register.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const FORMS = {
  'place-visit': {
    required: ['county', 'constituency', 'ward', 'place', 'status', 'condition', 'method', 'privacy_ok'],
    placeField: 'place', photoFields: ['photo_outside', 'photo_inside'], output: 'facility-observations',
  },
  'road-check': {
    required: ['county', 'constituency', 'ward', 'road', 'condition', 'method', 'privacy_ok'],
    placeField: 'road', photoFields: ['photo'], output: 'road-conditions',
  },
};
// Kobo metadata that identifies a person or a phone. Never copied anywhere; the username and device id are only
// turned into the mapper code.
export const PERSONAL_KEYS = ['_submitted_by', 'username', 'deviceid', 'phonenumber', 'simserial', 'subscriberid', 'imei', 'email', 'audit', 'enumerator', 'enumerator_name', 'enumerator_phone', 'name', 'phone'];
// Free text the form collects for the reviewer: never copied (it may name people).
export const FREE_TEXT = ['notes', 'institution_contact', 'opening_hours', 'photo_caption', 'photo_alt', 'new_place_name', 'new_road_name', 'video_id'];

export const LOW_ACCURACY_M = 50;
export const FAR_FROM_PLACE_M = 500;
const NAIROBI_OFFSET_MS = 3 * 3600 * 1000;

// --- reading an export -------------------------------------------------------------------------------------------
function formFields(form) {
  const rows = parseCsv(fs.readFileSync(path.join(root, 'fieldwork', 'kobo', form, 'survey.csv'), 'utf8'));
  const [head, ...body] = rows;
  const t = head.indexOf('type'); const n = head.indexOf('name');
  return { names: new Set(body.map((r) => r[n]).filter(Boolean)), multi: new Set(body.filter((r) => r[t].startsWith('select_multiple')).map((r) => r[n])) };
}
export function choices(form) {
  const rows = parseCsv(fs.readFileSync(path.join(root, 'fieldwork', 'kobo', form, 'choices.csv'), 'utf8'));
  const out = {};
  for (const [list, name, label] of rows.slice(1)) (out[list] ??= new Map()).set(name, label);
  return out;
}

/** Splits a CSV export with either separator (KoboToolbox uses ';' by default). */
function parseDelimited(text) {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  if (sep === ',') return parseCsv(text);
  // Swap separators outside quotes, then reuse the CSV parser.
  let out = ''; let q = false;
  for (const c of text) {
    if (c === '"') q = !q;
    out += !q && c === ';' ? '\u0001' : !q && c === ',' ? '\u0002' : c;
  }
  return parseCsv(out.replaceAll('\u0001', ',').replaceAll('\u0002', '\u0003')).map((r) => r.map((v) => v.replaceAll('\u0003', ',')));
}

/** Kobo export (CSV text, JSON text, an array or { results }) -> plain submission objects with form keys. */
export function parseKoboExport(input, form) {
  const { names, multi } = formFields(form);
  let raw;
  if (typeof input === 'string') {
    const s = input.replace(/^\uFEFF/, '').trim();
    if (s.startsWith('[') || s.startsWith('{')) raw = JSON.parse(s);
    else {
      const [head, ...rows] = parseDelimited(s);
      raw = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
    }
  } else raw = input;
  if (!Array.isArray(raw)) raw = raw?.results;
  if (!Array.isArray(raw)) throw new Error('A Kobo export is a list of submissions (CSV rows, a JSON array or { results }).');
  return raw.map((r) => {
    const out = {}; const split = {};
    for (const [k, v] of Object.entries(r)) {
      if (k.startsWith('_')) { out[k] = v; continue; }
      const parts = k.split('/');
      const last = parts[parts.length - 1];
      const parent = parts[parts.length - 2];
      if (parent && multi.has(parent) && !names.has(last)) { // a split select_multiple column: services/outpatient = 1
        if (['1', 'true', 'True', 1, true].includes(v)) (split[parent] ??= []).push(last);
        continue;
      }
      out[names.has(last) ? last : k] = v;
    }
    for (const [q, list] of Object.entries(split)) if (!out[q]) out[q] = list.join(' ');
    return out;
  });
}

// --- checks ------------------------------------------------------------------------------------------------------
const present = (v) => v !== undefined && v !== null && String(v).trim() !== '';
const words = (v) => String(v ?? '').split(/\s+/).filter(Boolean);
const slugOf = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('-');
const short = (s) => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 10);

/** GPS from a Kobo geopoint ("lat lon alt accuracy"), _geolocation [lat, lon] or the split CSV columns. */
export function readPoint(s) {
  let lat; let lon; let acc;
  if (present(s.location) && typeof s.location === 'string') [lat, lon, , acc] = s.location.trim().split(/\s+/).map(Number);
  else if (present(s._location_latitude)) { lat = Number(s._location_latitude); lon = Number(s._location_longitude); acc = Number(s._location_precision); }
  else if (Array.isArray(s._geolocation) && s._geolocation[0] !== null) [lat, lon] = s._geolocation.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return null;
  return { lat, lon, accuracy: Number.isFinite(acc) ? acc : null };
}

/** A Kobo timestamp ("2026-11-30T10:12:33.000+03:00") -> UTC "2026-11-30T07:12:33Z", or null. */
export function utc(v) {
  if (!present(v)) return null;
  const s = String(v).trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(s)) return null;
  const t = Date.parse(/Z|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}Z`); // Kobo _submission_time is UTC without a zone
  return Number.isNaN(t) ? null : new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
const nairobiDate = (iso) => new Date(Date.parse(iso) + NAIROBI_OFFSET_MS).toISOString().slice(0, 10);

function metres(a, b) {
  const kx = 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot((a.lon - b.lon) * kx, (a.lat - b.lat) * 110574);
}

function constituencyOf(ward) {
  const w = register.wards.find((x) => x.slug === ward);
  const c = register.constituencies.find((x) => x.name === w.constituency && x.county === w.county);
  return { ward: w.slug, wardName: w.name, constituencyId: c.code, constituency: c.name, county: w.county };
}

function readPhotos(form, s, photoRecords, attachments) {
  const source = `kobo:${form}:${s._id}`;
  return FORMS[form].photoFields.filter((q) => present(s[q])).map((q) => {
    const file = path.basename(String(s[q]).trim());
    const rec = photoRecords.find((p) => p.source === source && p.file === file);
    const check = rec?.status === 'approved' && rec.no_identifiable_people_confirmed !== false ? 'cleared' : rec?.status === 'rejected' ? 'rejected' : 'needs-blur-check';
    return { id: photoId(form, s._id, file), question: q, koboFile: file, check, inExport: attachments ? attachments.has(file) : null };
  });
}

/**
 * Checks submissions and builds review candidates. Pure apart from the defaults (registry, outlines, photos.json).
 * Returns { form, items, skipped } in the review export format, plus review fields on each item.
 */
export function buildCandidates(submissions, {
  form, places = placeById, locate = makeWardLocator(), photoRecords = readPhotoRecords(), env = process.env, now = new Date(),
} = {}) {
  const spec = FORMS[form];
  if (!spec) throw new Error(`--form must be one of: ${Object.keys(FORMS).join(', ')}`);
  const ch = choices(form);
  const items = []; const skipped = [];
  for (const s of submissions) {
    const reference = `kobo:${form}:${s._id ?? '(no id)'}`;
    const refuse = (reason) => skipped.push({ reference, reason });
    if (!present(s._id) || !present(s._uuid)) { refuse('Missing the Kobo _id or _uuid; export again with metadata.'); continue; }
    const missing = spec.required.filter((f) => !present(s[f]));
    if (missing.length) { refuse(`Missing required answer(s): ${missing.join(', ')}.`); continue; }
    const badChoice = ['method', 'condition', ...(form === 'place-visit' ? ['status'] : [])].find((f) => !ch[f].has(String(s[f])));
    if (badChoice) { refuse(`"${s[badChoice]}" is not a ${badChoice} on the form.`); continue; }
    const started = utc(s.start);
    const submitted = utc(s._submission_time) ?? started;
    if (!started) { refuse('Missing or unreadable start timestamp.'); continue; }
    if (Date.parse(started) > now.getTime() + 5 * 60_000 || Date.parse(started) > Date.parse(submitted) + 5 * 60_000) { refuse('The start timestamp is in the future or after submission; check the phone clock.'); continue; }
    const point = readPoint(s);
    if (!point) { refuse('No GPS point. A field record needs one.'); continue; }
    const at = locate(point.lon, point.lat);
    if (!at) { refuse(`The GPS point (${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}) is outside Kisii and Nyamira.`); continue; }
    const placeKey = String(s[spec.placeField]).trim().toLowerCase();
    if (placeKey === 'new') { refuse('A place not on the list: it is held by npm run living:sync (new-places.json) until an editor adds it to the registry.'); continue; }
    const place = places.get(placeKey);
    if (!place) { refuse(`"${s[spec.placeField]}" is not in the place registry.`); continue; }
    if (form === 'place-visit' && place.kind !== 'facility') { refuse(`${place.code} is a ${place.kind}; only facilities have a ground observation file so far (county projects: follow-up).`); continue; }
    if (form === 'road-check' && place.kind !== 'road') { refuse(`${place.code} is not a road.`); continue; }

    const chain = constituencyOf(at.ward);
    const flags = [];
    const picked = { county: String(s.county), constituency: String(s.constituency), ward: String(s.ward) };
    if (slugOf(picked.ward) !== chain.ward) flags.push({ flag: 'ward-mismatch', detail: `Mapper picked ward "${picked.ward}"; the GPS point is in ${chain.wardName} (${chain.constituency}, ${register.counties[chain.county].name}).` });
    if (slugOf(picked.county) !== chain.county) flags.push({ flag: 'county-mismatch', detail: `Mapper picked county "${picked.county}"; the GPS point is in ${register.counties[chain.county].name}.` });
    if (at.nearBoundary) flags.push({ flag: 'near-boundary', detail: `${at.method === 'nearest' ? `${at.distance_m} m outside the nearest ward outline` : 'Close to another ward'}; the outlines are simplified (about 30 m), so check the ward on a map.` });
    if (!place.wards.includes(chain.ward)) flags.push({ flag: 'place-ward-mismatch', detail: `${place.code} is listed in ${place.wards.join(', ')}; the GPS point is in ${chain.ward}. Wrong place picked, or the listing's ward is wrong.` });
    if (place.coordinates) {
      const d = metres(point, place.coordinates);
      if (d > FAR_FROM_PLACE_M) flags.push({ flag: 'far-from-place', detail: `The GPS point is ${Math.round(d)} m from the listed point of ${place.code}.` });
    }
    if (point.accuracy !== null && point.accuracy > LOW_ACCURACY_M) flags.push({ flag: 'low-gps-accuracy', detail: `GPS accuracy ${Math.round(point.accuracy)} m.` });
    const observedOn = nairobiDate(started);
    if (present(s.today) && String(s.today).slice(0, 10) !== observedOn) flags.push({ flag: 'date-mismatch', detail: `The form's date (${String(s.today).slice(0, 10)}) differs from the start time (${observedOn}, Nairobi).` });

    const attachments = Array.isArray(s._attachments) ? new Set(s._attachments.map((a) => path.basename(String(a.filename ?? a.media_file_basename ?? '')))) : null;
    const photos = readPhotos(form, s, photoRecords, attachments);
    for (const p of photos) {
      if (p.check === 'needs-blur-check') flags.push({ flag: 'photo-needs-blur-check', detail: `${p.id} (${p.question}): check for faces, children and number plates (docs/PLACE_PHOTOS.md) before it is published.` });
      if (p.inExport === false) flags.push({ flag: 'photo-file-missing', detail: `${p.id}: ${p.koboFile} is not among the submission's attachments.` });
    }
    if (form === 'place-visit' && photos.length && !(present(s.photo_no_people) && present(s.photo_consent_ok))) flags.push({ flag: 'photo-attestation-missing', detail: 'The mapper did not confirm the photos show nobody identifiable and may be published.' });

    const visit = s.method === 'visit';
    const ground = visit && photos.length > 0;
    if (!ground) flags.push({ flag: 'not-ground-verified', detail: visit ? 'No photo was taken on the visit, so the record stays unverified.' : 'A resident report, not a field-team visit: unverified.' });
    const evidence = ground ? 'verified' : 'unverified';
    const category = place.kind === 'facility' ? place.facility.category : 'Road';
    const loc = locationRule({ category, subtype: place.subtype, lon: point.lon, lat: point.lat });
    if (loc.isSensitive) flags.push({ flag: 'sensitive-ward-only', detail: `${category} is a sensitive category: published at ward level only, its point dropped.` });

    const common = {
      observedOn,
      source: visit ? 'Gusii Daily field reporter' : 'Resident report',
      sourceRef: `Gusii Daily ${visit ? 'field visit' : 'resident report'} (KoboToolbox ${form} form), reviewed by an editor`,
      evidence,
      reviewedAt: null,
      verificationStatus: ground ? 'GROUND_VERIFIED' : 'UNVERIFIED',
      observedAt: started,
      mapper: mapperCode({ username: s._submitted_by ?? s.username, deviceId: s.deviceid }, env),
      wardId: chain.ward,
      locationPrecision: loc.locationPrecision,
      lon: loc.lon, lat: loc.lat,
      photoIds: photos.filter((p) => p.check === 'cleared').map((p) => p.id),
    };
    const reviewOnly = {
      koboRef: reference, constituencyId: chain.constituencyId, countyId: chain.county, picked,
      gps: { lat: point.lat, lon: point.lon, accuracy_m: point.accuracy }, photos, flags,
      review: { decision: 'pending', reviewer: '', note: '' },
    };
    const scope = `${visit ? 'Seen on a Gusii Daily field visit' : 'Reported by a resident'} on ${observedOn}; that day only`;
    const base = `${short(s._uuid)}`;
    if (form === 'place-visit') {
      const f = place.facility;
      const rows = [{ capability: 'Open to the public', status: { open: 'reported-available', closed: 'reported-unavailable' }[s.status] ?? 'unknown', key: 'open', placeStatus: String(s.status), condition: String(s.condition) }];
      for (const svc of words(s.services)) if (svc !== 'none' && ch.service.has(svc)) rows.push({ capability: ch.service.get(svc), status: 'reported-available', key: `svc-${svc}` });
      for (const [q, label] of [['water_available', 'Running water'], ['power_available', 'Electricity']]) {
        if (present(s[q])) rows.push({ capability: label, status: { yes: 'reported-available', no: 'reported-unavailable' }[s[q]] ?? 'unknown', key: q.split('_')[0] });
      }
      for (const r of rows) {
        items.push({
          id: `fo-kobo-${base}-${r.key}`, facilityId: f.id, category: f.category, capability: r.capability, scope, status: r.status,
          ...(r.placeStatus ? { placeStatus: r.placeStatus, condition: r.condition } : {}),
          ...common, ...reviewOnly,
        });
      }
    } else {
      const checks = [];
      const pass = words(s.passable_by);
      if (pass.length) checks.push({ label: 'A car or matatu can pass', status: pass.includes('car') ? 'reported-yes' : 'reported-no' });
      if (present(s.drainage) && s.drainage !== 'unknown') checks.push({ label: 'Drains and culverts working', status: s.drainage === 'working' ? 'reported-yes' : 'reported-no' });
      if (present(s.works_seen)) checks.push({ label: 'Road work going on', status: { yes: 'reported-yes', no: 'reported-no' }[s.works_seen] ?? 'unknown' });
      items.push({ id: `rc-kobo-${base}`, roadId: place.code, grade: String(s.condition), scope, ...common, checks, ...reviewOnly });
    }
  }
  return { form, generatedAt: now.toISOString().replace(/\.\d{3}Z$/, 'Z'), note: 'Review candidates from KoboToolbox. Nothing here is published until an editor accepts it and an import script adds it. Keep this file outside the repository.', items, skipped };
}

// --- accepting (the editor's step) -------------------------------------------------------------------------------
const REVIEWER = /^rv-[a-z0-9][a-z0-9-]{1,23}$/;
/**
 * Marks items accepted (or rejected) by a reviewer and refreshes photo checks from photos.json. Flagged items are
 * accepted only by id and with a note; 'all unflagged' never touches a flagged item.
 */
export function acceptItems(file, { reviewer, ids = null, allUnflagged = false, note = '', reject = false, photoRecords = readPhotoRecords(), now = new Date() }) {
  if (!REVIEWER.test(reviewer ?? '')) throw new Error('--reviewer must be your pseudonymous code (rv-...), never a name.');
  if (!ids && !allUnflagged) throw new Error('Name the items with --ids, or use --all-unflagged.');
  const at = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const want = ids ? new Set(ids) : null;
  const done = [];
  const blocking = (it) => it.flags.filter((f) => !['photo-needs-blur-check', 'not-ground-verified', 'sensitive-ward-only'].includes(f.flag));
  for (const it of file.items) {
    if (want ? !want.has(it.id) : blocking(it).length > 0) continue;
    if (want && blocking(it).length && !reject && note.trim().length < 3) throw new Error(`${it.id} is flagged (${blocking(it).map((f) => f.flag).join(', ')}); accept it with a --note saying why.`);
    for (const p of it.photos) {
      const rec = photoRecords.find((r) => r.source === it.koboRef && r.file === p.koboFile);
      p.check = rec?.status === 'approved' && rec.no_identifiable_people_confirmed !== false ? 'cleared' : rec?.status === 'rejected' ? 'rejected' : 'needs-blur-check';
    }
    it.photoIds = it.photos.filter((p) => p.check === 'cleared').map((p) => p.id);
    it.review = { decision: reject ? 'rejected' : 'accepted', reviewer, note: note.trim() };
    it.reviewedAt = reject ? null : at;
    done.push(it.id);
  }
  if (want) for (const id of want) if (!done.includes(id)) throw new Error(`No item ${id} in this review file.`);
  return done;
}

// --- I/O -----------------------------------------------------------------------------------------------------------
export function readPhotoRecords(file = path.join(root, 'src', 'data', 'living', 'photos.json')) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

export function assertOutsideRepo(file, repo = root) {
  const rel = path.relative(repo, path.resolve(file));
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error(`Refusing ${file}: review files hold GPS points and stay outside the repository.`);
  return path.resolve(file);
}

async function fetchKobo(form, env = process.env) {
  const uid = env[form === 'place-visit' ? 'KOBO_PLACE_VISIT' : 'KOBO_ROAD_CHECK'];
  if (!env.KOBO_TOKEN || !uid) throw new Error(`--kobo needs KOBO_TOKEN and ${form === 'place-visit' ? 'KOBO_PLACE_VISIT' : 'KOBO_ROAD_CHECK'} in the environment (never in a file in the repo).`);
  const server = env.KOBO_SERVER || 'https://kf.kobotoolbox.org';
  const out = []; let url = `${server}/api/v2/assets/${uid}/data/?format=json&limit=1000`;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Token ${env.KOBO_TOKEN}` } });
    if (!res.ok) throw new Error(`Kobo ${form}: HTTP ${res.status}`);
    const page = await res.json(); out.push(...page.results); url = page.next;
  }
  return out;
}

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const acceptFile = arg('--accept');
    if (acceptFile) {
      const f = assertOutsideRepo(acceptFile);
      const file = JSON.parse(fs.readFileSync(f, 'utf8'));
      const ids = arg('--ids')?.split(',').map((x) => x.trim()).filter(Boolean) ?? null;
      const done = acceptItems(file, { reviewer: arg('--reviewer'), ids, allUnflagged: process.argv.includes('--all-unflagged'), note: arg('--note') ?? '', reject: process.argv.includes('--reject') });
      fs.writeFileSync(f, JSON.stringify(file, null, 2) + '\n');
      console.log(`${process.argv.includes('--reject') ? 'Rejected' : 'Accepted'} ${done.length} item(s): ${done.join(', ') || 'none'}`);
    } else {
      const form = arg('--form'); const out = arg('--out');
      if (!FORMS[form] || !out || (!arg('--in') && !process.argv.includes('--kobo'))) throw new Error('Usage: node scripts/fieldwork/kobo-to-review.mjs --form place-visit|road-check (--in export.csv|export.json | --kobo) --out <file outside the repo>');
      const target = assertOutsideRepo(out);
      const subs = parseKoboExport(arg('--in') ? fs.readFileSync(arg('--in'), 'utf8') : await fetchKobo(form), form);
      const result = buildCandidates(subs, { form });
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, JSON.stringify(result, null, 2) + '\n');
      const flagged = result.items.filter((i) => i.flags.length).length;
      console.log(`${subs.length} submission(s): ${result.items.length} candidate(s) (${flagged} flagged), ${result.skipped.length} refused or held.`);
      for (const s of result.skipped) console.log(`  refused ${s.reference}: ${s.reason}`);
      console.log(`Wrote ${target}. Next: review it, then --accept, then node scripts/import-${FORMS[form].output}.js ${target}`);
    }
  } catch (e) { console.error(`kobo-to-review: ${e.message}`); process.exit(1); }
}
