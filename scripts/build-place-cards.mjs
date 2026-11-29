// Place share cards (decision #160): one 1200x630 PNG per place that has an approved photo, used as the
// WhatsApp/Facebook/X preview of the place page. Output: public/brand/share/place-<id>.png.
//   node scripts/build-place-cards.mjs         (npm run share:places)
// The photo is the published hero (public/places/<id>/hero-1200.webp, from `npm run photos:process`), cropped to
// fit; the v5 logo, the place name, the ward and the county sit on a white band. Only approved, processed photos
// count (the rules in src/lib/place-photo-rules.js). A card whose photo is no longer approved is deleted.
// With zero approved photos it writes nothing and exits 0. Needs Playwright only when there is a card to draw.
// Set CHROME_PATH to use a local Chrome or Chromium instead of Playwright's own download.
import { readFileSync, mkdirSync, writeFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { photoPlaces } from '../src/lib/place-photos.js';
import { placeById } from '../src/lib/places.js';
import { placeWhere } from '../src/lib/place-share.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(`${root}${p}`);
const out = `${root}public/brand/share`;
const font = (f) => `data:font/woff2;base64,${read(`public/brand/fonts/${f}`).toString('base64')}`;
const logo = `data:image/svg+xml;base64,${read('public/brand/v5/gusii-daily_logo-horizontal_colour.svg').toString('base64')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function html(place, photoUrl) {
  const { ward, county } = placeWhere(place);
  const where = [ward, county].filter(Boolean).join(' · ');
  const size = place.name.length > 44 ? 40 : place.name.length > 26 ? 48 : 58;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: IN; font-weight: 500; src: url(${font('Inter-Medium-Latin.woff2')}); }
@font-face { font-family: PO; font-weight: 600; src: url(${font('Poppins-SemiBold-Latin.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #FFFFFF; color: #111111; font-family: IN, sans-serif; position: relative; overflow: hidden; }
.photo { position: absolute; left: 0; top: 0; width: 1200px; height: 400px; object-fit: cover; object-position: center; }
.band { position: absolute; left: 0; right: 0; top: 400px; bottom: 14px; padding: 22px 72px 0; display: grid; grid-template-columns: 1fr auto; gap: 40px; align-items: start; }
h1 { font-family: PO, sans-serif; font-weight: 600; font-size: ${size}px; line-height: 1.08; }
.where { margin-top: 10px; font-size: 30px; font-weight: 500; color: #45474a; }
.logo { height: 60px; margin-top: 2px; }
.strip { position: absolute; left: 0; right: 0; bottom: 0; height: 14px; background: #1FD07A; }
</style></head><body>
<img class="photo" src="${photoUrl}" alt="">
<div class="band"><div><h1>${esc(place.name)}</h1>${where ? `<div class="where">${esc(where)}</div>` : ''}</div><img class="logo" src="${logo}" alt=""></div>
<div class="strip"></div>
</body></html>`;
}

async function main() {
  const jobs = photoPlaces.map((p) => ({ place: placeById.get(p.place_id), file: `${root}public/places/${p.place_id.toLowerCase()}/hero-1200.webp` }))
    .filter((j) => {
      if (!j.place) return false;
      if (!existsSync(j.file)) { console.warn(`Skipped ${j.place.id}: no published photo at ${j.file}`); return false; }
      return true;
    });
  const wanted = new Set(jobs.map((j) => `place-${j.place.id.toLowerCase()}.png`));
  mkdirSync(out, { recursive: true });
  // Remove cards for places whose photo is no longer approved.
  for (const f of readdirSync(out)) if (/^place-.*\.png$/.test(f) && !wanted.has(f)) { unlinkSync(`${out}/${f}`); console.log(`Removed stale card ${f}`); }
  if (!jobs.length) { console.log('No approved place photos: no place cards to draw.'); return; }

  const { chromium } = await import('playwright');
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    for (const j of jobs) {
      const url = `data:image/webp;base64,${readFileSync(j.file).toString('base64')}`;
      await page.setContent(html(j.place, url), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      writeFileSync(`${out}/place-${j.place.id.toLowerCase()}.png`, await page.screenshot({ type: 'png' }));
    }
  } finally { await browser.close(); }
  console.log(`Wrote ${jobs.length} place card${jobs.length === 1 ? '' : 's'} to public/brand/share/`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
