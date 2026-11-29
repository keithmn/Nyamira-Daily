// Market prices over time (decision #155; brief 7.2, "prices over time"). Reads src/data/living/prices.json, which the
// living sync (scripts/living/sync.mjs) fills from reviewed Kobo "market-prices" submissions. Nothing is typed in here:
// no observations, no rows. A price record carries a market, an item, a unit, a quantity, a price, a date, a source
// and the county -> constituency -> ward chain (checked against the IEBC ward register).
import prices from '../data/living/prices.json' with { type: 'json' };
import register from '../data/ward-register.json' with { type: 'json' };
import geo from '../data/geo.json' with { type: 'json' };
import { placeById } from './places.js';
import { project } from './map-projection.js';

// Labels for the Kobo form's choices (fieldwork/kobo/market-prices/choices.csv; prices.test.js keeps them in step).
export const itemLabel = { maize: 'Maize (dry grain)', beans: 'Beans', milk: 'Milk (fresh)', avocado: 'Avocado', banana: 'Bananas (cooking)', sukuma: 'Sukuma wiki', tomato: 'Tomatoes', eggs: 'Eggs', potato: 'Irish potatoes', other: 'Other' };
export const unitLabel = { kg: 'kilogram', goro: 'goro goro tin', litre: 'litre', piece: 'piece', bunch: 'bunch', tray: 'tray (30)', heap: 'heap' };
export const EVIDENCE = ['verified', 'audit', 'official', 'unverified'];

const wardBySlug = new Map(register.wards.map((w) => [w.slug, w]));
const slugOf = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('-');

/** Throws on the first bad record, naming it. Used at build time and in the data-integrity test. */
export function validatePrices(list) {
  for (const [i, p] of list.entries()) {
    const at = `price record ${i}`;
    const ward = wardBySlug.get(p.ward);
    if (!ward) throw new Error(`${at}: ward "${p.ward}" is not in the ward register`);
    if (p.county !== ward.county) throw new Error(`${at}: ward ${ward.name} is in ${ward.county}, not "${p.county}"`);
    if (p.constituency !== slugOf(ward.constituency)) throw new Error(`${at}: ward ${ward.name} is in ${ward.constituency} constituency, not "${p.constituency}"`);
    if (!p.place && !p.name) throw new Error(`${at}: a market id (place) or a market name is required`);
    if (p.place && !placeById.has(String(p.place).toLowerCase())) throw new Error(`${at}: unknown market place ${p.place}`);
    if (!itemLabel[p.item]) throw new Error(`${at}: unknown item ${p.item}`);
    if (!unitLabel[p.unit]) throw new Error(`${at}: unknown unit ${p.unit}`);
    if (!(Number(p.quantity) > 0)) throw new Error(`${at}: quantity must be above 0`);
    if (!(Number(p.price_ksh) > 0)) throw new Error(`${at}: price_ksh must be above 0`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.observed_on ?? '')) throw new Error(`${at}: observed_on must be YYYY-MM-DD`);
    if (!p.source) throw new Error(`${at}: a source is required`);
    if (!EVIDENCE.includes(p.evidence)) throw new Error(`${at}: unknown evidence label`);
    if (!p.reviewed_by) throw new Error(`${at}: only reviewed records are published`);
  }
  return list;
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round1 = (v) => Math.round(v * 10) / 10;

/**
 * priceRows(list): one row per market, item and unit. The price is per one unit (price for the quantity divided by the
 * quantity). When several sellers are recorded on one day, the day's price is the middle one. `points` is oldest first.
 */
export function priceRows(list = prices) {
  const groups = new Map();
  for (const p of validatePrices(list)) {
    const marketKey = p.place ? String(p.place).toLowerCase() : `${p.ward}:${slugOf(p.name)}`;
    const k = `${marketKey}|${p.item}|${p.unit}`;
    if (!groups.has(k)) groups.set(k, { key: k, marketKey, market: p.place ? placeById.get(String(p.place).toLowerCase()).name : p.name, county: p.county, ward: p.ward, wardName: wardBySlug.get(p.ward).name, item: p.item, itemName: itemLabel[p.item], unit: p.unit, obs: [] });
    groups.get(k).obs.push(p);
  }
  return [...groups.values()].map((g) => {
    const days = [...new Set(g.obs.map((o) => o.observed_on))].sort();
    const points = days.map((d) => ({ date: d, price: round1(median(g.obs.filter((o) => o.observed_on === d).map((o) => o.price_ksh / o.quantity))) }));
    const last = days.at(-1);
    const latestObs = g.obs.filter((o) => o.observed_on === last);
    const kinds = [...new Set(latestObs.map((o) => o.evidence))];
    return { ...g, obs: undefined, points, latest: points.at(-1).price, date: last, evidence: kinds.length === 1 ? kinds[0] : 'unverified', source: latestObs[0].source, n: g.obs.length };
  }).sort((a, b) => a.market.localeCompare(b.market) || a.item.localeCompare(b.item));
}

/** Markets that have at least one observation, with a map position (the listed place point, else the ward centre). */
export function marketPoints(rows = priceRows()) {
  const byMarket = new Map();
  for (const r of rows) {
    if (!byMarket.has(r.marketKey)) {
      const place = placeById.get(r.marketKey);
      const c = place?.coordinates;
      const [x, y] = c ? project(c.lon, c.lat) : [Number(geo.wards[r.ward]?.cx), Number(geo.wards[r.ward]?.cy)];
      byMarket.set(r.marketKey, { key: r.marketKey, name: r.market, county: r.county, ward: r.ward, wardName: r.wardName, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), rows: [] });
    }
    byMarket.get(r.marketKey).rows.push(r);
  }
  return [...byMarket.values()];
}
