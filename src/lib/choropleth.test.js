// Class breaks, rates and the honesty rules of the choropleth (decision #151; brief 7.4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classBreaks, classOf, classify, classLabel, MAX_CLASSES } from './choropleth.js';
import { choroplethFor, formatValue } from './choropleth-data.js';
import { heroModel } from './map-hero.js';
import register from '../data/ward-register.json' with { type: 'json' };

const rows = (vals, county = 'nyamira') => vals.map((value, i) => ({ slug: `w${i}`, county, value, denominator: 5000 }));

test('breaks split twenty distinct values into four equal-count classes', () => {
  const v = Array.from({ length: 20 }, (_, i) => i + 1);
  const b = classBreaks(v, 4, 1);
  assert.equal(b.length, 3);
  const r = classify(rows(v));
  assert.deepEqual(r.classes.map((c) => c.n), [5, 5, 5, 5]);
  assert.equal(r.classes[0].lo, 1); assert.equal(r.classes[3].hi, 20);
});

test('classes never exceed four, are strictly increasing, and none is empty', () => {
  for (const vals of [[1, 1, 1, 1, 2], [3, 3, 3], [1, 2], [5, 5.001, 5.002, 9, 9, 9, 9, 9], Array.from({ length: 45 }, (_, i) => (i * 7919) % 101)]) {
    const r = classify(rows(vals), { decimals: 2 });
    assert.ok(r.classes.length <= MAX_CLASSES);
    assert.deepEqual(r.breaks, [...r.breaks].sort((a, b) => a - b));
    assert.equal(new Set(r.breaks).size, r.breaks.length);
    for (const c of r.classes) assert.ok(c.n > 0, JSON.stringify(vals));
    assert.equal(r.classes.reduce((n, c) => n + c.n, 0), vals.length);
  }
});

test('a value on a break goes in the upper class', () => {
  assert.equal(classOf(4, [4, 8, 12]), 1);
  assert.equal(classOf(3.99, [4, 8, 12]), 0);
  assert.equal(classOf(99, [4, 8, 12]), 3);
});

test('one county per scale: rows from two counties throw', () => {
  assert.throws(() => classify([...rows([1, 2, 3], 'kisii'), ...rows([4, 5], 'nyamira')]), /one county per scale/);
});

test('empty and single-ward inputs make no fake scale', () => {
  const none = classify([]);
  assert.deepEqual(none.classes, []); assert.deepEqual(none.breaks, []);
  const one = classify(rows([7]));
  assert.equal(one.classes.length, 1); assert.equal(one.classes[0].n, 1);
});

test('a ward with no value is "not-collected", never zero and never the lowest class', () => {
  const r = classify(rows([null, undefined, 3, 4, 5, 6]));
  assert.equal(r.byWard.w0.state, 'not-collected'); assert.equal(r.byWard.w0.value, null);
  assert.equal(r.byWard.w1.state, 'not-collected');
  assert.equal(r.counts.notCollected, 2); assert.equal(r.counts.rated, 4);
  const allMissing = classify(rows([null, null]));
  assert.deepEqual(allMissing.classes, []); assert.equal(allMissing.counts.notCollected, 2);
});

test('a tiny ward is "too few to rate" and does not move the breaks', () => {
  const withTiny = [...rows([1, 2, 3, 4, 5, 6, 7, 8]), { slug: 'tiny', county: 'nyamira', value: 900, denominator: 40 }];
  const r = classify(withTiny, { minDenominator: 1000 });
  assert.equal(r.byWard.tiny.state, 'too-few');
  assert.equal(r.counts.tooFew, 1);
  assert.equal(r.classes[r.classes.length - 1].hi, 8, 'the outlier does not stretch the top class');
  assert.deepEqual(r.breaks, classify(rows([1, 2, 3, 4, 5, 6, 7, 8])).breaks);
  assert.equal(classify([{ slug: 'x', county: 'nyamira', value: 1, denominator: null }], { minDenominator: 10 }).byWard.x.state, 'too-few');
});

test('legend labels do not overlap: "to under" except the last class', () => {
  const r = classify(rows([1, 2, 3, 4, 5, 6, 7, 8]));
  const labels = r.classes.map((c, i) => classLabel(c, i === r.classes.length - 1));
  assert.match(labels[0], /to under/); assert.doesNotMatch(labels[labels.length - 1], /under/);
});

test('voters share is a rate: each county sums to 100 per cent, and the two counties are scaled apart', () => {
  for (const county of ['kisii', 'nyamira']) {
    const { rows: rs, result } = choroplethFor('voters-share', county);
    assert.equal(rs.length, register.wards.filter((w) => w.county === county).length);
    assert.ok(Math.abs(rs.reduce((n, r) => n + r.value, 0) - 100) < 1e-9);
    assert.equal(result.county, county);
    assert.equal(result.counts.rated, rs.length);
  }
  const k = choroplethFor('voters-share', 'kisii').result.breaks;
  const n = choroplethFor('voters-share', 'nyamira').result.breaks;
  assert.notDeepEqual(k, n);
});

test('ward budgets: Nyamira is KSh per registered voter; Kisii is wholly "not yet collected"', () => {
  const ny = choroplethFor('ward-budget-per-voter', 'nyamira');
  assert.equal(ny.result.counts.rated, 20);
  const m = ny.rows.find((r) => r.slug === 'bogichora');
  assert.equal(m.value, 23000000 / m.voters);
  assert.match(formatValue('ward-budget-per-voter', m.value), /^KSh [\d,]+$/);
  const ki = choroplethFor('ward-budget-per-voter', 'kisii');
  assert.equal(ki.result.counts.notCollected, 45);
  assert.equal(ki.result.classes.length, 0);
  assert.equal(formatValue('ward-budget-per-voter', null), 'Not yet collected');
});

test('the hero model carries the choropleth and refuses the two-county extent', () => {
  const m = heroModel({ extent: 'county', county: 'nyamira', layer: 'voters-share' });
  assert.equal(m.choro.classes.length, 4);
  assert.equal(m.choro.classes.reduce((n, c) => n + c.n, 0), 20);
  assert.ok(m.focus.every((w) => w.state === 'class' && w.cls >= 0 && w.cls <= 3));
  assert.match(m.alt, /Highest:/); assert.match(m.alt, /Lowest:/); assert.match(m.alt, /2022/);
  assert.ok(m.context.every((w) => w.state === undefined), 'the other county is faded, never shaded');
  assert.throws(() => heroModel({ extent: 'gusii', layer: 'voters-share' }), /does not support extent/);
  const k = heroModel({ extent: 'county', county: 'kisii', layer: 'ward-budget-per-voter' });
  assert.equal(k.choro.collected, false);
  assert.ok(k.focus.every((w) => w.state === 'not-collected' && w.value === null));
  assert.match(k.alt, /not yet collected/);
  assert.doesNotMatch(k.alt, /Highest:/);
});

test('place points carry one shape per type, and nothing is drawn twice', () => {
  const seen = new Set();
  for (const w of register.wards) {
    const m = heroModel({ extent: 'ward', ward: w.slug, layer: 'osm-places' });
    if (m.places.missing) continue;
    const keys = m.places.points.map((p) => `${p.name}|${Math.round(p.x)}|${Math.round(p.y)}`);
    assert.equal(new Set(keys).size, keys.length, `${w.slug}: a place is drawn twice`);
    for (const p of m.places.points) { assert.ok(p.shape); seen.add(p.shape); }
    assert.equal(m.places.counts.reduce((n, c) => n + c.n, 0), m.places.points.length);
  }
  assert.ok(seen.size >= 4, [...seen].join());
});
