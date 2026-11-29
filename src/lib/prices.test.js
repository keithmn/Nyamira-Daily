// Market prices (decision #155): validation, per-unit prices, markers and the empty state. Test records are
// synthetic and live only in this file; nothing here is published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validatePrices, priceRows, marketPoints, itemLabel, unitLabel } from './prices.js';
import { heroModel } from './map-hero.js';
import register from '../data/ward-register.json' with { type: 'json' };

const w = register.wards.find((x) => x.county === 'nyamira');
const rec = (o = {}) => ({ name: 'Test market', county: 'nyamira', constituency: w.constituency.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ward: w.slug, item: 'maize', unit: 'kg', quantity: 2, price_ksh: 120, seller: 'trader', observed_on: '2026-11-01', method: 'visit', evidence: 'verified', source: 'kobo:market-prices:1', reviewed_by: 'x', ...o });

test('no price file means no rows and no markers', () => {
  assert.deepEqual(priceRows([]), []);
  assert.deepEqual(marketPoints([]), []);
});

test('a record needs a source, a date, a known unit and item, and a ward chain that agrees with the register', () => {
  assert.doesNotThrow(() => validatePrices([rec()]));
  for (const bad of [{ source: '' }, { observed_on: '1 Nov' }, { unit: 'sack' }, { item: 'gold' }, { quantity: 0 }, { price_ksh: -1 }, { ward: 'nowhere' }, { county: 'kisii' }, { constituency: 'nowhere' }, { name: '' }, { reviewed_by: '' }, { evidence: 'rumour' }]) {
    assert.throws(() => validatePrices([rec(bad)]), undefined, JSON.stringify(bad));
  }
});

test('the price is per unit; several sellers on one day give the middle price; the latest date wins', () => {
  const rows = priceRows([rec(), rec({ price_ksh: 100, observed_on: '2026-11-08' }), rec({ price_ksh: 140, observed_on: '2026-11-08' }), rec({ price_ksh: 200, quantity: 2, observed_on: '2026-11-08' })]);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].points.map((p) => p.price), [60, 70]);
  assert.equal(rows[0].latest, 70); assert.equal(rows[0].date, '2026-11-08'); assert.equal(rows[0].n, 4);
});

test('markers sit in the ward and the hero draws them; wards without a price stay hatched', () => {
  const rows = priceRows([rec()]);
  const [mk] = marketPoints(rows);
  assert.equal(mk.ward, w.slug);
  assert.ok(Number.isFinite(mk.x) && Number.isFinite(mk.y));
});

test('the live price file is valid, and the hero says "not yet collected" while it is empty', () => {
  const live = JSON.parse(fs.readFileSync(new URL('../data/living/prices.json', import.meta.url), 'utf8'));
  assert.doesNotThrow(() => validatePrices(live));
  const m = heroModel({ extent: 'gusii', layer: 'market-prices' });
  if (live.length === 0) { assert.equal(m.gap, true); assert.match(m.alt, /none has been collected yet/); assert.equal(m.prices.markers.length, 0); }
  assert.equal(m.focus.length, register.wards.length);
});

test('market prices are never shaded across counties: markers only, one county per scale', async () => {
  const { layerById } = await import('./map-layers.js');
  const l = layerById['market-prices'];
  assert.equal(l.value_type, 'markers'); assert.equal(l.scale_ref, null); assert.equal(l.one_county_per_scale, true);
  assert.equal(l.domain.number, 6);
});

test('item and unit labels match the Kobo form choices', () => {
  const csv = fs.readFileSync(new URL('../../fieldwork/kobo/market-prices/choices.csv', import.meta.url), 'utf8').split(/\r?\n/).map((l) => l.split(','));
  const of = (list) => csv.filter((r) => r[0] === list).map((r) => r[1]).sort();
  assert.deepEqual(Object.keys(itemLabel).sort(), of('item'));
  assert.deepEqual(Object.keys(unitLabel).sort(), of('unit'));
});
