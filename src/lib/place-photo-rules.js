// Place photo rules (decision #153, docs/PLACE_PHOTOS.md; brief 7.8). The review file is src/data/living/photos.json:
// one record per photo, `pending` until a named reviewer has checked it against the checklist. Only `approved`
// records that pass `validatePhotos` are ever published; an approved record that fails stops the build.
// Pure functions only (no data file, no file access), so the site build, the process script and the tests share one rulebook.
import { placeById } from './places.js';

export const STATUSES = ['pending', 'approved', 'rejected'];
export const WIDTHS = [640, 1200];
export const photoPath = (placeId, w) => `/places/${placeId.toLowerCase()}/hero-${w}.webp`;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /\d[\d\s-]{6,}\d/; // seven or more digits in a row: a phone number or id number has no place in a caption
const text = (v) => typeof v === 'string' && v.trim().length > 0;

// Throws on the first record that breaks a rule. `processed: true` also requires the sizes the process script writes.
export function validatePhotos(list, { processed = true, knownPlace = (id) => placeById.has(id) } = {}) {
  const seen = new Set(); const approvedPerPlace = new Set();
  list.forEach((p, i) => {
    const at = `photo ${i} (${p.place_id}/${p.file})`;
    if (!text(p.place_id) || !knownPlace(String(p.place_id).toLowerCase())) throw new Error(`${at}: unknown place`);
    if (p.place_id !== p.place_id.toLowerCase()) throw new Error(`${at}: place_id must be lower case`);
    if (!text(p.file) || /[\\/]/.test(p.file) || p.file.includes('..')) throw new Error(`${at}: file must be a plain file name`);
    if (!STATUSES.includes(p.status)) throw new Error(`${at}: status must be pending, approved or rejected`);
    if (!/^rep-[a-z0-9]{4,16}$/.test(p.reporter_id ?? '')) throw new Error(`${at}: reporter_id must be a pseudonymous code like rep-ab12cd34`);
    if (p.taken_on && !DATE.test(p.taken_on)) throw new Error(`${at}: taken_on must be YYYY-MM-DD`);
    const key = `${p.place_id}/${p.file}`;
    if (seen.has(key)) throw new Error(`${at}: listed twice`);
    seen.add(key);
    if (p.status !== 'approved') return;
    // Everything below is what "publishable" means.
    if (!text(p.caption)) throw new Error(`${at}: an approved photo needs a caption`);
    if (!text(p.alt)) throw new Error(`${at}: an approved photo needs plain-words alt text`);
    if (!text(p.credit)) throw new Error(`${at}: an approved photo needs a credit`);
    if (!DATE.test(p.taken_on ?? '')) throw new Error(`${at}: an approved photo needs the date it was taken`);
    if (p.consent_ok !== true) throw new Error(`${at}: consent_ok must be true`);
    if (p.no_identifiable_people_confirmed !== true) throw new Error(`${at}: no_identifiable_people_confirmed must be true`);
    if (!text(p.reviewed_by)) throw new Error(`${at}: an approved photo needs a named reviewer`);
    if (!DATE.test(p.reviewed_on ?? '')) throw new Error(`${at}: an approved photo needs the review date`);
    if (PHONE.test(`${p.caption} ${p.alt}`)) throw new Error(`${at}: caption or alt text looks like it holds a phone or id number`);
    if (approvedPerPlace.has(p.place_id)) throw new Error(`${at}: only one approved photo per place is published for now (the hero)`);
    approvedPerPlace.add(p.place_id);
    if (processed && !(p.width > 0 && p.height > 0 && p.bytes > 0)) throw new Error(`${at}: approved but not processed yet; run node scripts/fieldwork/process-photos.mjs`);
  });
  return list;
}

