// Gap report (decision #140): what is missing or unverified, by place and dataset, in one generated file.
//   node scripts/check/gaps.mjs         writes data-src/gaps.json and prints a summary
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const J = (p) => JSON.parse(readFileSync(root + p, 'utf8'));
const facilities = [...J('src/data/facilities.json').map((f) => ({ ...f, county: 'nyamira' })), ...J('src/data/counties/kisii/facilities.json').map((f) => ({ ...f, county: 'kisii' }))];
const register = J('src/data/ward-register.json');
const money = J('src/data/money.json').years;
const kLeaders = J('src/data/counties/kisii/leaders.json');
const visitsDir = root + 'data-src/living/visits/';
const visited = new Set(existsSync(visitsDir) ? readdirSync(visitsDir).map((f) => f.replace(/\.json$/, '')) : []);

const report = {
  generated: new Date().toISOString().slice(0, 10),
  facilities: {
    total: facilities.length,
    withoutCoordinates: facilities.filter((f) => !f.coordinates).length,
    unverified: facilities.filter((f) => f.evidence !== 'verified').length,
    neverVisited: facilities.filter((f) => !visited.has(f.id.toLowerCase())).length,
    byCounty: Object.fromEntries(['nyamira', 'kisii'].map((c) => [c, facilities.filter((f) => f.county === c && !f.coordinates).length])),
  },
  wards: {
    total: register.wards.length,
    withoutMap: register.wards.filter((w) => !J('src/data/geo.json').wards[w.slug]).length,
    withoutMca: register.wards.filter((w) => w.county === 'kisii' && !kLeaders.mcas[w.slug]?.name).length,
  },
  money: {
    nyamiraLatestYear: money.at(-1).fy,
    kisiiLatestYear: J('src/data/counties/kisii/money.json').at(-1).fy,
  },
  visits: { places: visited.size },
  language: { reviewFiles: existsSync(root + 'data-src/language/review') ? readdirSync(root + 'data-src/language/review').length : 0 },
};
writeFileSync(root + 'data-src/gaps.json', JSON.stringify(report, null, 1) + '\n');
console.log(JSON.stringify(report, null, 1));
