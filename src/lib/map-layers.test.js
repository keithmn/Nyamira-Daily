// M0 contrast test and layer registry schema (decision #147; brief 7.4 and 7.7; docs/MAP_HERO.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colours, scales, layers, layerById, missingState, attribution, geometrySources, contrast, luminance } from './map-layers.js';

const brandV5 = new Set(['#1FD07A', '#0E8F50', '#8EEBBE', '#E2F8EC', '#111111', '#F4F0EA', '#F7F2ED']);

test('every map colour is a brand v5 colour', () => {
  for (const c of Object.values(colours)) assert.ok(brandV5.has(c.toUpperCase()), c);
  for (const s of Object.values(scales)) for (const c of s.steps) assert.ok(brandV5.has(c.toUpperCase()), c);
});

test('green-4 is ordered light to dark, so it reads in greyscale', () => {
  const L = scales['green-4'].steps.map(luminance);
  for (let i = 1; i < L.length; i++) assert.ok(L[i] < L[i - 1], `step ${i + 1} must be darker than step ${i}`);
});

test('every step has at least 3:1 against its Ink outline, so each class boundary is visible', () => {
  for (const c of scales['green-4'].steps) assert.ok(contrast(c, scales['green-4'].outline) >= 3, c);
});

test('light steps fail 3:1 on Cream and Seed tint, which is why every ward carries the Ink outline', () => {
  const [s1, s2, s3, s4] = scales['green-4'].steps;
  for (const bg of [colours.cream, colours.seedTint]) {
    assert.ok(contrast(s1, bg) < 1.1 && contrast(s2, bg) < 1.5 && contrast(s3, bg) < 2);
    assert.ok(contrast(s4, bg) >= 3, 'the top step (Green Deep) stands on its own');
  }
  assert.equal(scales['green-4'].outline, colours.ink);
  assert.ok(scales['green-4'].outlineWidthPx >= 1);
});

test('the gap hatch is Ink on Cream (well over 3:1) and is not a class colour', () => {
  assert.ok(contrast(missingState.hatch.line, missingState.hatch.background) > 15);
  assert.ok(!scales['green-4'].steps.includes(missingState.hatch.background));
  assert.equal(missingState.text, 'Not yet collected');
});

const fields = ['id', 'title', 'domain', 'extent_levels', 'geometry_source', 'data_file', 'unit', 'denominator', 'value_type',
  'year_or_date', 'source_title', 'source_url', 'source_sha256', 'evidence_label', 'licence_of_data', 'classes', 'scale_ref',
  'min_denominator', 'missing_state', 'one_county_per_scale', 'alt_text_template', 'table_columns', 'review_route',
  'checked_by', 'checked_on', 'next_update', 'protected'];

test('every registry layer carries the brief 7.7 fields and a known attribution', () => {
  assert.ok(layers.length >= 1);
  for (const l of layers) {
    for (const f of fields) assert.ok(f in l, `${l.id} lacks ${f}`);
    assert.equal(l.protected, false, 'protected knowledge is never a registry layer');
    assert.ok(['official', 'unverified', 'estimate', 'statement'].includes(l.evidence_label) || typeof l.evidence_label === 'string');
    assert.ok(geometrySources[l.geometry_source.id], `${l.id}: unknown geometry source`);
    for (const k of l.attribution) assert.ok(attribution[k], `${l.id}: unknown attribution ${k}`);
    assert.equal(layerById[l.id], l);
  }
});

test('registry: outline, places, the three environment layers not yet collected, and the two M2 choropleths', () => {
  assert.deepEqual(layers.map((l) => l.id).sort(), ['landslide-prone-wards', 'market-prices', 'osm-places', 'rainfall-vs-normal', 'river-levels', 'voters-share', 'ward-budget-per-voter', 'ward-outline']);
  for (const l of layers.filter((x) => x.domain.number === 7)) {
    assert.equal(l.state, 'not yet collected'); assert.equal(l.value_type, 'not-collected'); assert.equal(l.missing_state.text, 'Not yet collected');
    assert.ok(l.measure && l.unit && l.source_title && l.evidence_label);
  }
});

test('attribution: CC BY only where the geoBoundaries metadata says so; OSM kept separate', () => {
  assert.equal(geometrySources['gb-ken-adm3'].licence, 'CC BY 4.0');
  assert.match(attribution.boundaries, /CC BY 4\.0/);
  assert.doesNotMatch(attribution.counties, /CC BY/);
  assert.match(attribution.osm, /OpenStreetMap contributors, ODbL/);
  assert.doesNotMatch(attribution.boundaries, /OpenStreetMap/);
});

test('M2 choropleth layers are rates on one county at a time, with a source, an evidence label and the green-4 scale', () => {
  for (const id of ['voters-share', 'ward-budget-per-voter']) {
    const l = layerById[id];
    assert.equal(l.value_type, 'rate');
    assert.ok(l.denominator && l.unit && l.measure && l.source_url && l.year_or_date);
    assert.deepEqual(l.extent_levels, ['county'], 'never the two-county extent: one county per scale');
    assert.equal(l.one_county_per_scale, true);
    assert.equal(l.scale_ref, 'green-4');
    assert.ok(l.classes >= 4 && l.classes <= scales[l.scale_ref].steps.length);
    assert.equal(l.missing_state.text, 'Not yet collected');
  }
  assert.equal(layerById['voters-share'].evidence_label, 'official');
  assert.equal(layerById['ward-budget-per-voter'].state_by_county.kisii, 'not yet collected');
});

test('place shapes: every category has its own shape, and no two share one', () => {
  const l = layerById['osm-places'];
  assert.deepEqual(Object.keys(l.shapes).sort(), l.categories.map((c) => c.key).sort());
  assert.equal(new Set(Object.values(l.shapes)).size, l.categories.length);
});
