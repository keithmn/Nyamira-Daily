// Honest shaded maps (decision #151; brief 7.4; docs/MAP_HERO.md, "M2"). Pure functions: no data files here.
// The rules, in code:
// - the value of a ward is a RATE (share, per person), never a raw count that just follows population;
// - one county per scale: rows from two counties throw, so Kisii and Nyamira never share a scale;
// - 4 classes at most (the green-4 scale), quantile breaks rounded for display, breaks always in the legend;
// - a ward with no value is "not-collected" (hatch), never zero and never the lowest class;
// - a ward whose denominator is under the layer's minimum is "too-few" (hatch), never classed.

export const MAX_CLASSES = 4;

const round = (v, d) => Number(v.toFixed(d));

/**
 * Quantile breaks. values: finite numbers. Returns the inner thresholds (ascending, strictly increasing,
 * at most k-1). A value v belongs to class (number of breaks that are <= v). With fewer distinct values than
 * classes the result has fewer breaks, so there are fewer classes: never an empty class.
 */
export function classBreaks(values, k = MAX_CLASSES, decimals = 1) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length < 2 || k < 2) return [];
  const out = [];
  for (let i = 1; i < k; i++) {
    const pos = (i * v.length) / k; // boundary between the i-th and (i+1)-th group
    const lo = v[Math.max(0, Math.ceil(pos) - 1)];
    const hi = v[Math.min(v.length - 1, Math.ceil(pos))];
    const b = round((lo + hi) / 2, decimals);
    if (b > v[0] && b <= v[v.length - 1] && (!out.length || b > out[out.length - 1])) out.push(b);
  }
  // Drop a break that would leave a class with no ward.
  return out.filter((b, i) => v.some((x) => x >= b && (i === out.length - 1 || x < out[i + 1])) && v.some((x) => x < b));
}

export const classOf = (value, breaks) => breaks.filter((b) => b <= value).length;

/**
 * classify(rows, { k, decimals, minDenominator })
 * rows: [{ slug, county, value, denominator? }]. value null or undefined means not collected.
 * Returns { county, breaks, classes: [{ index, lo, hi, n, slugs }], byWard: { slug: { state, value, class? } }, counts }.
 */
export function classify(rows, { k = MAX_CLASSES, decimals = 1, minDenominator = null } = {}) {
  const counties = [...new Set(rows.map((r) => r.county))];
  if (counties.length > 1) throw new Error(`choropleth: one county per scale, got ${counties.join(' and ')}`);
  const byWard = {};
  const rated = [];
  for (const r of rows) {
    if (r.value == null || !Number.isFinite(r.value)) byWard[r.slug] = { state: 'not-collected', value: null };
    else if (minDenominator != null && (r.denominator == null || r.denominator < minDenominator)) byWard[r.slug] = { state: 'too-few', value: r.value };
    else { byWard[r.slug] = { state: 'class', value: r.value }; rated.push(r); }
  }
  const breaks = classBreaks(rated.map((r) => r.value), Math.min(k, MAX_CLASSES), decimals);
  const n = rated.length ? breaks.length + 1 : 0;
  const classes = Array.from({ length: n }, (_, index) => ({ index, lo: index === 0 ? null : breaks[index - 1], hi: index === n - 1 ? null : breaks[index], n: 0, slugs: [] }));
  for (const r of rated) {
    const c = classOf(r.value, breaks);
    byWard[r.slug].class = c;
    classes[c].n += 1;
    classes[c].slugs.push(r.slug);
  }
  // The lowest and highest classes report the real extremes, so the legend reads "2.1 to 3.4", not "under 3.4".
  if (classes.length) {
    const vals = rated.map((r) => r.value);
    classes[0].lo = round(Math.min(...vals), decimals);
    classes[n - 1].hi = round(Math.max(...vals), decimals);
  }
  const count = (s) => Object.values(byWard).filter((x) => x.state === s).length;
  return { county: counties[0] ?? null, breaks, classes, byWard, counts: { rated: rated.length, tooFew: count('too-few'), notCollected: count('not-collected') } };
}

/**
 * Legend text for a class. Every class but the last reads "lo to under hi", so no ward sits on two lines of the
 * legend; the last reads "lo to hi" (the highest ward). Lowest class starts at the lowest ward.
 */
export const classLabel = (c, last, fmt = String) => (last ? `${fmt(c.lo)} to ${fmt(c.hi)}` : `${fmt(c.lo)} to under ${fmt(c.hi)}`);
