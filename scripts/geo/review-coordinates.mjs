// Review candidate facility coordinates (decision #142). Lists each candidate with a map link and records the
// reviewer's decision in data-src/geo-candidates/facility-coordinates.json. Approving does not change the facility
// files: scripts/geo/apply-coordinates.mjs writes approved, in-ward candidates afterwards.
//   node scripts/geo/review-coordinates.mjs                       list candidates waiting for a decision
//   node scripts/geo/review-coordinates.mjs sheet                 write data-src/geo-candidates/review-sheet.md
//   node scripts/geo/review-coordinates.mjs approve <id> --as kn1 [--force]   (--force needed outside the ward)
//   node scripts/geo/review-coordinates.mjs reject <id> --as kn1 "<reason>"
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const FILE = root + 'data-src/geo-candidates/facility-coordinates.json';
const doc = JSON.parse(readFileSync(FILE, 'utf8'));
const args = process.argv.slice(2);
const by = args.includes('--as') ? args[args.indexOf('--as') + 1] : null;
const today = new Date().toISOString().slice(0, 10);

export const waiting = (records) => records.filter((r) => r.candidate && r.approved === undefined && r.rejected === undefined);
const osm = (r) => `https://www.openstreetmap.org/?mlat=${r.candidate.lat}&mlon=${r.candidate.lon}#map=17/${r.candidate.lat}/${r.candidate.lon}`;
const line = (r) => `${r.id}  ${r.name} (${r.ward}, ${r.county})  ${r.inWardBoundary ? 'inside ward' : 'OUTSIDE ward'}  ${osm(r)}`;

const [cmd, id] = args;
if (!cmd) {
  const w = waiting(doc.records);
  console.log(`${w.length} candidate(s) waiting:`);
  for (const r of w) console.log('  ' + line(r));
} else if (cmd === 'sheet') {
  const w = waiting(doc.records);
  const rows = w.map((r) => `| ${r.id} | ${r.name} | ${r.ward} | ${r.inWardBoundary ? 'inside' : '**outside**'} | ${r.candidate.displayName.replace(/\|/g, '/')} | [map](${osm(r)}) |`);
  const md = `# Coordinate review sheet (${today})\n\nCandidates from OpenStreetMap's geocoder. Open each map link and check the pin sits on the facility itself.\nApprove: \`node scripts/geo/review-coordinates.mjs approve <id> --as <your id>\` (add \`--force\` for one outside its ward).\nReject: \`node scripts/geo/review-coordinates.mjs reject <id> --as <your id> "<reason>"\`.\nThen: \`node scripts/geo/apply-coordinates.mjs\` (dry run) and \`--apply\`.\n\n| Id | Name | Ward | Ward boundary | Geocoder match | Map |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
  writeFileSync(root + 'data-src/geo-candidates/review-sheet.md', md);
  console.log(`review sheet: ${w.length} candidate(s) -> data-src/geo-candidates/review-sheet.md`);
} else if (cmd === 'approve' || cmd === 'reject') {
  if (!id || !by) throw new Error(`usage: ${cmd} <id> --as <reviewer id>`);
  const r = doc.records.find((x) => x.id === id);
  if (!r?.candidate) throw new Error(`${id} has no candidate`);
  if (cmd === 'approve') {
    if (!r.inWardBoundary && !args.includes('--force')) throw new Error(`${id} lies outside its ward; check it and pass --force to approve`);
    Object.assign(r, { approved: true, approvedBy: by, approvedOn: today, approvedOutsideWard: !r.inWardBoundary });
    delete r.rejected;
  } else {
    const reason = args.filter((a, i) => i > 1 && a !== '--as' && args[i - 1] !== '--as').join(' ');
    Object.assign(r, { rejected: true, rejectedBy: by, rejectedOn: today, rejectReason: reason || null });
    delete r.approved;
  }
  writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n');
  console.log(`${id} ${cmd === 'approve' ? 'approved' : 'rejected'} by ${by}`);
} else {
  throw new Error(`unknown command ${cmd}`);
}
