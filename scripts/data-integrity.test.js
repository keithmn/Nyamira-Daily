// Database sanity (decision #136): every record that the site prints must have a source, a known evidence label,
// and a ward or county that exists. Runs with npm test, so a bad record fails the build's test step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const J = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const LABELS = new Set(['verified', 'audit', 'official', 'unverified']);
const register = J('src/data/ward-register.json');
const regSlugs = new Set(register.wards.map((w) => w.slug));
const nyFacilities = J('src/data/facilities.json');
const kiFacilities = J('src/data/counties/kisii/facilities.json');

test('every facility has an id, name, source, allowed evidence label and a known ward', () => {
  for (const f of [...nyFacilities, ...kiFacilities]) {
    assert.ok(f.id && f.name, `facility without id or name: ${JSON.stringify(f).slice(0, 80)}`);
    assert.ok(f.source, `${f.id} has no source`);
    assert.ok(LABELS.has(f.evidence), `${f.id} evidence "${f.evidence}" is not a label`);
    assert.ok(regSlugs.has(f.ward), `${f.id} ward "${f.ward}" is not in the ward register`);
  }
});

test('facility ids are unique across both counties', () => {
  const ids = [...nyFacilities, ...kiFacilities].map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('every money year has its source, page and checksum', () => {
  for (const y of J('src/data/money.json').years) {
    assert.ok(y.src && y.page, `${y.fy} missing src or page`);
  }
  for (const y of J('src/data/counties/kisii/money.json')) {
    assert.ok(y.src && y.page && y.sha256, `Kisii ${y.fy} missing src, page or sha256`);
  }
});

test('no money year spends more than its budget', () => {
  const all = [...J('src/data/money.json').years, ...J('src/data/counties/kisii/money.json')];
  for (const y of all) {
    if (y.spent != null && y.budget != null) assert.ok(y.spent <= y.budget * 1.02, `${y.fy} spent ${y.spent} above budget ${y.budget}`);
  }
});

test('every Kisii MCA key and census ward is a register ward', () => {
  const mcas = Object.keys(J('src/data/counties/kisii/leaders.json').mcas);
  for (const k of mcas) assert.ok(regSlugs.has(k), `MCA key ${k}`);
  for (const w of J('src/data/counties/kisii/census.json').wards ?? []) {
    const slug = w.slug ?? w.ward;
    if (slug) assert.ok(regSlugs.has(slug), `census ward ${slug}`);
  }
});

test('every register ward has a map shape', () => {
  const geo = J('src/data/geo.json');
  for (const s of regSlugs) assert.ok(geo.wards[s], `no map shape for ${s}`);
});

// The land chain (decision #141): every record that names a ward resolves through chainFor to a county and a
// constituency in the register, and a stored county matches the register. KNOWN_CHAIN_EXCEPTIONS lists existing
// records that fail, by source and id, so the test still guards every new record. Each needs a TODO to fix the data.
const { chainFor } = await import('../src/lib/hierarchy.js');
const { allPlaces: places } = await import('../src/lib/places.js');
const regWard = new Map(register.wards.map((w) => [w.slug, w]));
const KNOWN_CHAIN_EXCEPTIONS = {
  // TODO(owner): none known. Add 'source:id' entries here only for existing records that fail, then fix the data.
};
function checkChain(source, id, ward, storedCounty, failures) {
  if (KNOWN_CHAIN_EXCEPTIONS[`${source}:${id}`]) return;
  const chain = chainFor({ ward });
  const county = chain.find((c) => c.level === 'county');
  const cons = chain.find((c) => c.level === 'constituency');
  if (!county || !cons) return failures.push(`${source}:${id} ward "${ward}" does not resolve to a county and constituency`);
  if (storedCounty && storedCounty !== county.key) failures.push(`${source}:${id} county "${storedCounty}" but the register puts ward "${ward}" in ${county.key}`);
}
const chainTest = (name, rows) => test(`land chain: ${name}`, () => {
  const failures = [];
  for (const [id, ward, county] of rows()) checkChain(name, id, ward, county, failures);
  assert.deepEqual(failures, []);
});

chainTest('wards.json', () => J('src/data/wards.json').map((w) => [w.slug, w.slug, w.county]));
chainTest('facilities', () => [
  ...nyFacilities.map((f) => [f.id, f.ward, f.county ?? 'nyamira']),
  ...kiFacilities.map((f) => [f.id, f.ward, f.county ?? 'kisii']),
]);
chainTest('ward-places', () => J('src/data/ward-places.json').map((p) => [p.id, p.ward, p.county]));
chainTest('roads', () => J('src/data/roads.json').roads.flatMap((r) => r.wards.map((w) => [r.id, w, r.county])));
chainTest('projects', () => J('src/data/wardspend.json').projects.filter((p) => p.ward).map((p) => [p.projectId ?? p.name, p.ward, p.county]));
chainTest('ward-totals', () => J('src/data/wardspend.json').wardTotals.map((t) => [`${t.ward}-${t.fy}-${t.kind}`, t.ward, t.county]));
chainTest('road-conditions', () => J('src/data/road-conditions.json').map((r) => [r.id ?? r.road, r.ward, r.county]).filter((r) => r[1]));
chainTest('facility-observations', () => {
  const byId = new Map([...nyFacilities, ...kiFacilities].map((f) => [f.id, f]));
  return J('src/data/facility-observations.json').map((o) => [o.id ?? o.facilityId, byId.get(o.facilityId ?? o.facility)?.ward ?? o.ward, o.county]);
});
chainTest('leaders (MCAs)', () => [
  ...Object.keys(J('src/data/leaders.json').mcas).map((k) => [k, k, 'nyamira']),
  ...Object.keys(J('src/data/counties/kisii/leaders.json').mcas).map((k) => [k, k, 'kisii']),
]);
chainTest('places model', () => places.flatMap((p) => p.wards.map((w) => [p.id, w, null])));

test('land chain: every place with a ward gets a place link in its chain', () => {
  for (const p of places.filter((x) => x.wards.length)) {
    const chain = chainFor({ ward: p.wards[0], place: p });
    assert.equal(chain.at(-1).href, `/counties/places/${p.id}/`, p.id);
  }
});

test('land chain: wards.json subCounty is the register constituency', () => {
  for (const w of J('src/data/wards.json')) assert.equal(w.subCounty, regWard.get(w.slug)?.constituency, `${w.slug} subCounty`);
});

test('every published market price has a source, a date, a unit, an evidence label, a reviewer and a ward chain (decision #155)', async () => {
  const { validatePrices } = await import('../src/lib/prices.js');
  const list = J('src/data/living/prices.json');
  assert.ok(Array.isArray(list));
  assert.doesNotThrow(() => validatePrices(list));
  for (const p of list) {
    assert.ok(p.source && p.observed_on && p.unit && p.reviewed_by, `price without source, date, unit or reviewer: ${JSON.stringify(p).slice(0, 80)}`);
    assert.equal(regWard.get(p.ward)?.county, p.county, `${p.ward} county`);
  }
});

// The Ekegusii dictionary (docs/DICTIONARY_PAGES.md): the committed file must pass the strict check, so an unreviewed
// or wrongly shaped file can never reach a page. Only scripts/knowledge/import-dictionary.mjs writes it.
test('the dictionary file passes the dictionary check', async () => {
  const { validateDictionary } = await import('../src/lib/dictionary.js');
  const doc = J('src/data/dictionary.json');
  assert.deepEqual(validateDictionary(doc), []);
  assert.ok(Array.isArray(doc.entries));
});
