// The place spine (decision #167): one record per place with its ward, county, coordinate status, visits and linked
// entries. Language and knowledge entries link to the same place id when they are added.
//   node scripts/places/spine.mjs         writes data-src/places/spine.json
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { allPlaces } from '../../src/lib/places.js';
import { placeLinks } from '../content/place-links.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const register = JSON.parse(readFileSync(root + 'src/data/ward-register.json', 'utf8'));
const county = Object.fromEntries(register.wards.map((w) => [w.slug, w.county]));
const visitsOf = (id) => {
  const f = `${root}data-src/living/visits/${id.toLowerCase()}.json`;
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).events.length : 0;
};
const links = placeLinks();
const spine = allPlaces.map((p) => ({
  id: p.id, name: p.name, kind: p.kind ?? null, ward: p.wards?.[0] ?? p.ward ?? null,
  county: county[p.wards?.[0] ?? p.ward] ?? null,
  hasCoordinates: Boolean(p.coordinates || p.lat),
  visits: visitsOf(p.id),
  linked: { language: links.filter((l) => l.placeId === p.id && l.kind === 'language').length, knowledge: links.filter((l) => l.placeId === p.id && l.kind === 'knowledge').length },
}));
mkdirSync(root + 'data-src/places', { recursive: true });
writeFileSync(root + 'data-src/places/spine.json', JSON.stringify({ note: 'One record per place. Linked counts fill as language and knowledge entries reference a place id.', count: spine.length, places: spine }, null, 1) + '\n');
console.log(`place spine: ${spine.length} places`);
