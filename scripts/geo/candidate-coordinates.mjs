// Candidate coordinates for facilities that have none (decision #137). Searches OpenStreetMap's free geocoder
// (Nominatim) by name, ward and county, and keeps a result only as a CANDIDATE for review. It never writes
// src/data: a reviewer applies candidates to facilities.json after checking each one.
//   node scripts/geo/candidate-coordinates.mjs            writes data-src/geo-candidates/facility-coordinates.json
//   node scripts/geo/candidate-coordinates.mjs --limit 5  first five only
// Nominatim policy: at most one request per second and an identifying User-Agent. Set ND_CONTACT_EMAIL to put a
// contact in the User-Agent; without it a generic name is sent.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const read = (p) => JSON.parse(readFileSync(root + p, 'utf8'));
const LIMIT = process.argv.includes('--limit') ? parseInt(process.argv[process.argv.indexOf('--limit') + 1], 10) : Infinity;
const OUT = 'data-src/geo-candidates/facility-coordinates.json';

const register = read('src/data/ward-register.json');
const adm3 = read('data-src/geoboundaries-ken-adm3-simplified.geojson');
const boundary = Object.fromEntries(register.wards.map((w) => [w.slug, w]));

const facilities = [
  ...read('src/data/facilities.json').map((f) => ({ ...f, county: 'nyamira' })),
  ...read('src/data/counties/kisii/facilities.json').map((f) => ({ ...f, county: 'kisii' })),
].filter((f) => !f.coordinates);

// Ray-casting point in polygon, holes respected.
function inside([x, y], geometry) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const ring = (r) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  return polys.some((p) => ring(p[0]) && !p.slice(1).some(ring));
}
const wardShape = (slug) => {
  const name = boundary[slug]?.boundaryName;
  return adm3.features.find((f) => f.properties.shapeName === name)?.geometry ?? null;
};

const CONTACT = process.env.ND_CONTACT_EMAIL || '';
const UA = `GusiiDailyMapping/1.0 (civic data project${CONTACT ? `; ${CONTACT}` : ''})`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(f) {
  const ward = register.wards.find((w) => w.slug === f.ward)?.name ?? f.ward;
  const county = f.county === 'kisii' ? 'Kisii County' : 'Nyamira County';
  const q = `${f.name}, ${ward}, ${county}, Kenya`;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&countrycodes=ke&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Nominatim ${res.status} for ${f.id}`);
  return { q, hits: await res.json() };
}

mkdirSync(root + 'data-src/geo-candidates', { recursive: true });
const done = existsSync(root + OUT) ? read(OUT).records : [];
const seen = new Set(done.map((r) => r.id));
const todo = facilities.filter((f) => !seen.has(f.id)).slice(0, LIMIT);
console.log(`facilities without coordinates: ${facilities.length}; to search now: ${todo.length}`);

const records = [...done];
for (const f of todo) {
  let q, hits;
  try { ({ q, hits } = await search(f)); } catch (err) { console.log('skip', f.id, err.message); await sleep(1100); continue; }
  const shape = wardShape(f.ward);
  const best = hits[0];
  const cand = best ? { lat: +best.lat, lon: +best.lon, displayName: best.display_name, osm: `${best.osm_type}/${best.osm_id}`, type: best.type, importance: best.importance } : null;
  const inWard = cand && shape ? inside([cand.lon, cand.lat], shape) : false;
  records.push({
    id: f.id, name: f.name, county: f.county, ward: f.ward, query: q,
    candidate: cand, hitsFound: hits.length, inWardBoundary: inWard,
    status: !cand ? 'no-result' : inWard ? 'candidate' : 'outside-ward: review',
  });
  writeFileSync(root + OUT, JSON.stringify({
    note: 'Candidates only. Not map locations until a reviewer confirms each one; apply with a reviewed step, never by writing facilities.json directly.',
    source: 'OpenStreetMap Nominatim search (ODbL). Boundaries: geoBoundaries ADM3 (CC BY 4.0).',
    generated: new Date().toISOString().slice(0, 10),
    records,
  }, null, 1) + '\n');
  await sleep(1100);
}
const tally = records.reduce((n, r) => ((n[r.status] = (n[r.status] || 0) + 1), n), {});
console.log('status counts', tally);
