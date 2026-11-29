// Place photo pipeline (decision #153, docs/PLACE_PHOTOS.md). Turns reviewed photos into the published copies:
//
//   PLACE_PHOTOS_DIR=D:/gusii-photos node scripts/fieldwork/process-photos.mjs [--check]
//
// - The originals live in a restricted folder OUTSIDE this repository (a path inside the repo is refused), one
//   folder per place: <PLACE_PHOTOS_DIR>/<place_id>/<file>. They are never copied into Git.
// - Only records in src/data/living/photos.json with `status: approved` that pass the validator
//   (src/lib/place-photos.js) are published. Anything else is skipped, and published copies of a photo that is no
//   longer approved are deleted from public/places/.
// - Output: public/places/<place_id>/hero-1200.webp and hero-640.webp. The published copy is re-encoded from the
//   pixels, so EXIF (GPS, device, time) is not carried over; the file's orientation is applied first.
// - Quality is lowered step by step until the 1200 px copy is at most 120 KB (the target is 60 to 120 KB).
// - Width, height and byte size of the 1200 px copy are written back to photos.json (the page needs them).
// `sharp` is not a direct dependency of the site (Astro brings it in for its own image work); it is loaded here on
// demand. If it is missing: npm i --no-save sharp.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePhotos, WIDTHS } from '../../src/lib/place-photo-rules.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const MAX_BYTES = 120 * 1024;
export const QUALITIES = [80, 72, 65, 58, 52, 46, 40];

// Refuses a folder inside the repository (or the repo itself): originals must never reach Git.
export function assertOutsideRepo(dir, repo = root) {
  if (!dir) throw new Error('Set PLACE_PHOTOS_DIR to the restricted folder that holds the original photos.');
  const abs = path.resolve(dir); const rel = path.relative(repo, abs);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) throw new Error(`Refusing ${abs}: it is inside the repository. Keep originals in a restricted folder outside it.`);
  return abs;
}

async function loadSharp() {
  try { return (await import('sharp')).default; }
  catch { throw new Error('sharp is not installed. Run: npm i --no-save sharp (it is optional and not a site dependency).'); }
}

export async function encode(sharp, input, width) {
  let out = null;
  for (const quality of QUALITIES) {
    out = await sharp(input).rotate().resize({ width, withoutEnlargement: true }).webp({ quality, effort: 5 }).toBuffer({ resolveWithObject: true });
    if (out.data.length <= MAX_BYTES) break;
  }
  return out; // no .withMetadata(): the metadata of the original is dropped
}

// records: the contents of photos.json. Returns { records (with sizes filled in), written, removed, skipped }.
export async function processPhotos({ dir, records, outRoot = path.join(root, 'public', 'places'), sharp }) {
  const base = assertOutsideRepo(dir);
  validatePhotos(records, { processed: false }); // a bad approved record stops everything
  sharp ??= await loadSharp();
  const written = []; const skipped = []; const removed = [];
  const next = [];
  for (const p of records) {
    if (p.status !== 'approved') { skipped.push(`${p.place_id}/${p.file}: ${p.status}`); next.push(p); continue; }
    const src = [path.join(base, p.place_id, p.file), path.join(base, p.file)].find((f) => fs.existsSync(f));
    if (!src) throw new Error(`${p.place_id}/${p.file}: the original is not in ${base}`);
    const buf = fs.readFileSync(src);
    const outDir = path.join(outRoot, p.place_id); fs.mkdirSync(outDir, { recursive: true });
    let main = null;
    for (const w of [...WIDTHS].reverse()) {
      const o = await encode(sharp, buf, w);
      fs.writeFileSync(path.join(outDir, `hero-${w}.webp`), o.data);
      written.push(`${p.place_id}/hero-${w}.webp (${o.info.width}x${o.info.height}, ${Math.round(o.data.length / 1024)} KB)`);
      main ??= o;
    }
    next.push({ ...p, width: main.info.width, height: main.info.height, bytes: main.data.length });
  }
  // A place whose photo is not approved (any more) must not keep a published copy.
  const keep = new Set(records.filter((p) => p.status === 'approved').map((p) => p.place_id));
  if (fs.existsSync(outRoot)) for (const d of fs.readdirSync(outRoot)) {
    if (keep.has(d)) continue;
    fs.rmSync(path.join(outRoot, d), { recursive: true, force: true }); removed.push(d);
  }
  return { records: next, written, removed, skipped };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const file = path.join(root, 'src', 'data', 'living', 'photos.json');
  const records = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (process.argv.includes('--check')) { validatePhotos(records, { processed: false }); console.log(`photos.json: ${records.length} record(s), valid.`); process.exit(0); }
  try {
    const r = await processPhotos({ dir: process.env.PLACE_PHOTOS_DIR, records });
    fs.writeFileSync(file, JSON.stringify(r.records, null, 2) + '\n');
    for (const l of r.written) console.log('wrote', l);
    for (const l of r.removed) console.log('removed published copies for', l);
    console.log(`${r.written.length / 2} photo(s) published, ${r.skipped.length} not approved (skipped).`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
