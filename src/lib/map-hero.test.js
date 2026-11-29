// Map hero geometry: extents, neighbours, text alternatives and the size budget (decision #147).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { heroModel, neighboursOf, roundPath } from './map-hero.js';
import register from '../data/ward-register.json' with { type: 'json' };

test('the two-county hero shows all 65 wards, both counties as groups', () => {
  const m = heroModel({ extent: 'gusii' });
  assert.equal(m.focus.length, register.wards.length);
  assert.deepEqual(m.groups.map((g) => g.key).sort(), ['kisii', 'nyamira']);
  assert.match(m.alt, /65 wards/);
});

test('a county hero zooms to that county and fades the other one', () => {
  for (const county of ['kisii', 'nyamira']) {
    const m = heroModel({ extent: 'county', county });
    assert.equal(m.focus.length, register.wards.filter((w) => w.county === county).length);
    assert.ok(m.focus.every((w) => w.county === county));
    assert.ok(m.context.length > 0 && m.context.every((w) => w.county !== county));
  }
});

test('a ward hero ships that ward and nearby wards only, never all 65', () => {
  for (const w of register.wards) {
    const m = heroModel({ extent: 'ward', ward: w.slug, layer: 'osm-places' });
    assert.equal(m.focus.length, 1);
    assert.ok(m.focus.length + m.context.length < 30, `${w.slug}: ${m.context.length} context wards`);
    for (const n of neighboursOf(w.slug)) assert.ok(m.context.some((c) => c.slug === n && c.adjacent), `${w.slug} misses neighbour ${n}`);
  }
});

test('every ward has at least one neighbour, and neighbours are symmetric', () => {
  for (const w of register.wards) {
    const n = neighboursOf(w.slug);
    assert.ok(n.length > 0, w.slug);
    for (const t of n) assert.ok(neighboursOf(t).includes(w.slug), `${w.slug} <-> ${t}`);
  }
});

test('a ward with no mapped places is "not yet collected", never zero', () => {
  const empty = register.wards.find((w) => heroModel({ extent: 'ward', ward: w.slug, layer: 'osm-places' }).places.missing);
  if (!empty) return;
  const m = heroModel({ extent: 'ward', ward: empty.slug, layer: 'osm-places' });
  assert.match(m.alt, /not yet collected/);
  assert.doesNotMatch(m.alt, /\b0 named/);
});

test('constituency and point extents work', () => {
  const c = heroModel({ extent: 'constituency', county: 'nyamira', constituency: 'Borabu' });
  assert.ok(c.focus.length > 0 && c.focus.every((w) => w.constituency === 'Borabu'));
  const p = heroModel({ extent: 'point', ward: 'township', point: { lon: 34.93571, lat: -0.56659, label: 'Nyamira town' } });
  assert.ok(p.marker && p.alt.includes('Nyamira town'));
});

test('unknown extents, wards and layers fail loudly', () => {
  assert.throws(() => heroModel({ extent: 'planet' }));
  assert.throws(() => heroModel({ extent: 'ward', ward: 'nowhere' }));
  assert.throws(() => heroModel({ extent: 'gusii', layer: 'osm-places' }));
  assert.throws(() => heroModel({ extent: 'gusii', layer: 'budget' }));
});

test('roundPath keeps the shape and drops decimals', () => {
  assert.equal(roundPath('M356.5 803.04L443.46 949.9Z', 0), 'M357 803L443 950Z');
  assert.equal(roundPath('M356.54 803.0L1 2Z', 1), 'M356.5 803L1 2Z');
});

// Geometry is most of a hero's bytes; the whole hero must stay under 30 KB gzipped (brief 7.6).
test('hero geometry stays well under the 30 KB gzipped budget', () => {
  const cases = [{ extent: 'gusii' }, { extent: 'county', county: 'kisii' }, { extent: 'county', county: 'nyamira' },
    ...register.wards.map((w) => ({ extent: 'ward', ward: w.slug, layer: 'osm-places' }))];
  for (const a of cases) {
    const m = heroModel(a);
    const svg = [...m.focus, ...m.context].map((w) => `<path id="mh-${w.slug}" d="${w.d}"/><use href="#mh-${w.slug}"/><use href="#mh-${w.slug}"/><a href="${w.href}"><use href="#mh-${w.slug}"/></a>`).join('')
      + m.nbCounties.map((c) => `<path d="${c.d}"/>`).join('')
      + (m.places?.points ?? []).map((p) => `<circle cx="${p.x}" cy="${p.y}" r="4"><title>${p.name}</title></circle>`).join('');
    assert.ok(gzipSync(svg).length < 20000, `${JSON.stringify(a)}: ${gzipSync(svg).length} bytes`);
  }
});

test('places by type works for a whole county and every point carries its ward (decision #160)', () => {
  for (const county of ['nyamira', 'kisii']) {
    const m = heroModel({ extent: 'county', county, layer: 'osm-places' });
    assert.ok(m.places.points.length > 0);
    const slugs = new Set(m.focus.map((w) => w.slug));
    assert.ok(m.places.points.every((p) => slugs.has(p.ward)), 'points belong to wards of this county only');
  }
});
