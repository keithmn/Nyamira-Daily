// The numbers behind each choropleth layer (decision #151), read from existing data files only. Nothing is typed in.
// choroplethFor(layerId, county) -> { layer, county, rows, result } where result is classify() from choropleth.js.
import register from '../data/ward-register.json' with { type: 'json' };
import spend from '../data/wardspend.json' with { type: 'json' };
import { classify } from './choropleth.js';
import { num } from './fmt.js';
import { layerById } from './map-layers.js';

export const BUDGET_FY = '2025/26';
const wardsOf = (county) => register.wards.filter((w) => w.county === county);
const totalVoters = (county) => wardsOf(county).reduce((n, w) => n + w.registeredVoters2022, 0);

// Per-ward budgeted development amounts, FY2025/26, ward-coded lines only (flagship and countywide lines are never
// shared out to wards). Only Nyamira has this data; Kisii's ward budgets are not yet collected.
const budgetByWard = new Map(spend.wardTotals.filter((t) => t.fy === BUDGET_FY && t.kind === 'budgeted').map((t) => [t.ward, t.amount]));

const builders = {
  'voters-share': (county) => {
    const total = totalVoters(county);
    return wardsOf(county).map((w) => ({
      slug: w.slug, name: w.name, constituency: w.constituency, county,
      raw: w.registeredVoters2022, denominator: total, value: (w.registeredVoters2022 / total) * 100,
    }));
  },
  'ward-budget-per-voter': (county) => wardsOf(county).map((w) => {
    const amount = county === 'nyamira' && budgetByWard.has(w.slug) ? budgetByWard.get(w.slug) : null;
    return {
      slug: w.slug, name: w.name, constituency: w.constituency, county,
      raw: amount, denominator: w.registeredVoters2022, voters: w.registeredVoters2022,
      value: amount == null ? null : amount / w.registeredVoters2022,
    };
  }),
};

export function choroplethFor(layerId, county) {
  const L = layerById[layerId];
  if (!L?.rate) throw new Error(`choropleth: layer "${layerId}" is not a choropleth layer`);
  if (!['kisii', 'nyamira'].includes(county)) throw new Error(`choropleth: unknown county "${county}"`);
  const rows = builders[L.rate.builder](county);
  const result = classify(rows, { k: L.rate.classes, decimals: L.rate.decimals, minDenominator: L.min_denominator });
  return { layer: L, county, rows, result };
}

/** Display text for a layer's value: "4.27%" or "KSh 1,046". */
export const formatValue = (layerId, v) => (v == null ? 'Not yet collected' : layerId === 'voters-share' ? `${v.toFixed(2)}%` : `KSh ${num(Math.round(v))}`);
