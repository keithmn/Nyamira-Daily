// Apply reviewed coordinates to facility records (decision #168). Only candidates a reviewer has marked
// "approved": true in data-src/geo-candidates/facility-coordinates.json are written, and each write records who
// approved it and the source. Nothing is applied automatically.
//   node scripts/geo/apply-coordinates.mjs            dry run: lists what would change
//   node scripts/geo/apply-coordinates.mjs --apply    writes the approved coordinates
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const APPLY = process.argv.includes('--apply');
const cands = JSON.parse(readFileSync(root + 'data-src/geo-candidates/facility-coordinates.json', 'utf8')).records;
const approved = cands.filter((r) => r.approved === true && r.candidate && (r.inWardBoundary || r.approvedOutsideWard === true));
const files = { nyamira: root + 'src/data/facilities.json', kisii: root + 'src/data/counties/kisii/facilities.json' };
const sets = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, JSON.parse(readFileSync(f, 'utf8'))]));
let n = 0;
for (const r of approved) {
  const list = sets[r.county];
  const f = list.find((x) => x.id === r.id);
  if (!f || f.coordinates) continue;
  n++;
  console.log(`${r.id} ${r.name}: ${r.candidate.lat.toFixed(5)}, ${r.candidate.lon.toFixed(5)} (${r.approvedBy ?? 'approver not recorded'})`);
  if (APPLY) {
    f.coordinates = { lat: r.candidate.lat, lon: r.candidate.lon, source: `OpenStreetMap Nominatim ${r.candidate.osm}`, approvedBy: r.approvedBy ?? null, approvedOn: r.approvedOn ?? null };
  }
}
if (APPLY) for (const [k, f] of Object.entries(files)) writeFileSync(f, JSON.stringify(sets[k], null, 1) + '\n');
console.log(`${n} approved coordinate(s) ${APPLY ? 'applied' : 'waiting (dry run)'}; approved so far: ${approved.length}`);
