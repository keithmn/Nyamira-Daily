import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { assertOutsideRepo, processPhotos, MAX_BYTES } from './process-photos.mjs';
import { validatePhotos } from '../../src/lib/place-photo-rules.js';
import { placeById } from '../../src/lib/places.js';

const place = [...placeById.keys()].find((id) => placeById.get(id).kind === 'facility');
const good = { place_id: place, file: 'a.jpg', caption: 'Main entrance and signboard', alt: 'A single-storey building with a blue roof.', credit: 'Gusii Daily field team',
  taken_on: '2026-11-20', reporter_id: 'rep-ab12cd34', consent_ok: true, no_identifiable_people_confirmed: true, reviewed_by: 'KM', reviewed_on: '2026-11-22', status: 'approved' };

test('the real photos.json is valid', async () => {
  const records = JSON.parse(fs.readFileSync(new URL('../../src/data/living/photos.json', import.meta.url), 'utf8'));
  validatePhotos(records);
});

test('the validator refuses an approved photo that lacks alt, credit, a confirmation, a reviewer or a caption', () => {
  const run = (patch) => validatePhotos([{ ...good, width: 1200, height: 800, bytes: 90000, ...patch }]);
  assert.doesNotThrow(() => run({}));
  for (const [patch, re] of [[{ alt: '' }, /alt/], [{ credit: ' ' }, /credit/], [{ consent_ok: false }, /consent/], [{ no_identifiable_people_confirmed: undefined }, /no_identifiable/],
    [{ reviewed_by: '' }, /reviewer/], [{ reviewed_on: undefined }, /review date/], [{ caption: '' }, /caption/], [{ taken_on: undefined }, /date it was taken/],
    [{ alt: 'Call 0712 345 678' }, /phone/], [{ width: undefined }, /not processed/], [{ place_id: 'nym-zzz' }, /unknown place/], [{ reporter_id: 'Jane Atieno' }, /pseudonymous/]]) {
    assert.throws(() => run(patch), re, JSON.stringify(patch));
  }
  // pending and rejected need no review fields
  assert.doesNotThrow(() => validatePhotos([{ place_id: place, file: 'p.jpg', reporter_id: 'rep-ab12cd34', status: 'pending' }, { place_id: place, file: 'r.jpg', reporter_id: 'rep-ab12cd34', status: 'rejected' }]));
  assert.throws(() => validatePhotos([{ ...good, width: 1, height: 1, bytes: 1 }, { ...good, file: 'b.jpg', width: 1, height: 1, bytes: 1 }]), /only one approved/);
});

test('originals inside the repository are refused', () => {
  assert.throws(() => assertOutsideRepo(path.join(process.cwd(), 'public')), /inside the repository/);
  assert.throws(() => assertOutsideRepo(process.cwd()), /inside the repository/);
  assert.throws(() => assertOutsideRepo(''), /PLACE_PHOTOS_DIR/);
  assert.doesNotThrow(() => assertOutsideRepo(os.tmpdir()));
});

test('only approved photos are published; EXIF and GPS are stripped; sizes are right and within budget', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nd-photos-'));
  const dir = path.join(tmp, 'originals'); const out = path.join(tmp, 'public-places');
  fs.mkdirSync(path.join(dir, place), { recursive: true });
  // A generated, people-free test image: noisy bands, 3000x2000, with an EXIF block that carries a GPS position.
  const raw = Buffer.alloc(3000 * 2000 * 3); for (let i = 0; i < raw.length; i++) raw[i] = ((i * 2654435761) >>> 24) ^ ((i / 9000) | 0);
  const jpg = await sharp(raw, { raw: { width: 3000, height: 2000, channels: 3 } })
    .withExif({ IFD0: { Copyright: 'secret-owner', Make: 'TestCam' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '0/1 33/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '34/1 56/1 0/1' } }).jpeg({ quality: 92 }).toBuffer();
  assert.ok((await sharp(jpg).metadata()).exif, 'the fixture carries EXIF');
  fs.writeFileSync(path.join(dir, place, 'a.jpg'), jpg);
  fs.writeFileSync(path.join(dir, place, 'p.jpg'), jpg);
  const records = [{ ...good }, { ...good, file: 'p.jpg', place_id: place, status: 'pending' }];
  const r = await processPhotos({ dir, records, outRoot: out, sharp });
  const files = fs.readdirSync(path.join(out, place)).sort();
  assert.deepEqual(files, ['hero-1200.webp', 'hero-640.webp']);
  for (const [w, f] of [[1200, 'hero-1200.webp'], [640, 'hero-640.webp']]) {
    const b = fs.readFileSync(path.join(out, place, f)); const m = await sharp(b).metadata();
    assert.equal(m.width, w); assert.equal(m.format, 'webp');
    assert.ok(!m.exif && !m.icc && !b.includes(Buffer.from('secret-owner')) && !b.includes(Buffer.from('TestCam')), 'no EXIF in the published copy');
    assert.ok(b.length <= MAX_BYTES, `${f} is ${b.length} bytes`);
  }
  assert.equal(r.records[0].width, 1200); assert.equal(r.records[0].height, 800); assert.ok(r.records[0].bytes > 0);
  assert.equal(r.records[1].width, undefined, 'a pending photo is not processed');
  assert.equal(r.skipped.length, 1);
  // Rejecting it later removes the published copies
  const again = await processPhotos({ dir, records: [{ ...good, status: 'rejected' }], outRoot: out, sharp });
  assert.deepEqual(again.removed, [place]); assert.ok(!fs.existsSync(path.join(out, place)));
  // A bad approved record stops the run before anything is written
  await assert.rejects(processPhotos({ dir, records: [{ ...good, alt: '' }], outRoot: out, sharp }), /alt/);
  fs.rmSync(tmp, { recursive: true, force: true });
});
