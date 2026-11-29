// Geometry for the map hero (decision #147; docs/MAP_HERO.md). Pure functions over src/data/geo.json, so the
// hero is a static SVG drawn at build time: no tiles, no panning, no map library, no client script.
// MapHero.astro renders what heroModel() returns; src/lib/map-hero.test.js checks extents, sizes and text.
import geo from '../data/geo.json' with { type: 'json' };
import nb from '../data/neighbours.json' with { type: 'json' };
import register from '../data/ward-register.json' with { type: 'json' };
import { project } from './map-projection.js';
import { layerById } from './map-layers.js';
import { choroplethFor, formatValue } from './choropleth-data.js';
import { classLabel } from './choropleth.js';
import { places as placeModel } from './places.js';
import { scales } from './map-layers.js';
import { marketPoints, itemLabel } from './prices.js';

const regBySlug = new Map(register.wards.map((w) => [w.slug, w]));
const countyName = { kisii: 'Kisii County', nyamira: 'Nyamira County' };
const itemName = (k) => (itemLabel[k] ?? k).toLowerCase();
const NUM = /-?\d+(?:\.\d+)?/g;

const coords = (d) => {
  const n = (d.match(NUM) ?? []).map(Number);
  const out = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
};

const bboxOf = (pts) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
};
const union = (boxes) => bboxOf(boxes.flatMap((b) => [[b[0], b[1]], [b[2], b[3]]]));
const meets = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const centre = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

const wardPts = Object.fromEntries(Object.entries(geo.wards).map(([s, w]) => [s, coords(w.d)]));
const wardBox = Object.fromEntries(Object.entries(wardPts).map(([s, p]) => [s, bboxOf(p)]));

// Adjacency: two wards are neighbours when their boundaries share vertices (they come from one topology).
// A grid hash keeps this fast; TOL is in map units (about 50 m).
const TOL = 1.2;
const adjacency = (() => {
  const grid = new Map();
  const key = (x, y) => `${Math.floor(x / TOL)},${Math.floor(y / TOL)}`;
  for (const [s, pts] of Object.entries(wardPts)) {
    for (const [x, y] of pts) {
      const k = key(x, y);
      if (!grid.has(k)) grid.set(k, new Set());
      grid.get(k).add(s);
    }
  }
  const adj = Object.fromEntries(Object.keys(wardPts).map((s) => [s, new Map()]));
  for (const [s, pts] of Object.entries(wardPts)) {
    for (const [x, y] of pts) {
      const gx = Math.floor(x / TOL), gy = Math.floor(y / TOL);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const t of grid.get(`${gx + dx},${gy + dy}`) ?? []) if (t !== s) adj[s].set(t, (adj[s].get(t) ?? 0) + 1);
      }
    }
  }
  // Two shared vertices make a shared edge; one alone may be a corner touch.
  return Object.fromEntries(Object.entries(adj).map(([s, m]) => [s, [...m].filter(([, n]) => n >= 2).map(([t]) => t).sort()]));
})();

export const neighboursOf = (slug) => adjacency[slug] ?? [];

// Round every number in a path. Two-county and county maps need no decimals at hero size.
export const roundPath = (d, decimals) => d.replace(NUM, (m) => {
  const v = Number(m).toFixed(decimals);
  return decimals ? String(Number(v)) : v.replace(/^-0$/, '0');
});

const compass = (from, to) => {
  // SVG y grows downwards: north is -y.
  const ang = (Math.atan2(-(to[1] - from[1]), to[0] - from[0]) * 180) / Math.PI;
  const names = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  return names[((Math.round(ang / 45) % 8) + 8) % 8];
};

const listWords = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export const EXTENTS = ['gusii', 'county', 'constituency', 'ward', 'point'];

/**
 * heroModel({ extent, county, constituency, ward, point, layer })
 * extent: 'gusii' (both counties) | 'county' | 'constituency' | 'ward' | 'point'
 * point: { lon, lat, label } (with `ward` for the ward it sits in)
 * layer: 'ward-outline' (default) | 'osm-places' | a choropleth layer ('voters-share', 'ward-budget-per-voter'; county extent only)
 */
export function heroModel({ extent = 'gusii', county, constituency, ward, point, layer = 'ward-outline' } = {}) {
  if (!EXTENTS.includes(extent)) throw new Error(`MapHero: unknown extent "${extent}"`);
  const L = layerById[layer];
  if (!L) throw new Error(`MapHero: unknown layer "${layer}" (register it in src/lib/map-layers.js)`);
  if (!L.extent_levels.includes(extent)) throw new Error(`MapHero: layer "${layer}" does not support extent "${extent}"`);

  const all = register.wards.map((w) => w.slug).filter((s) => geo.wards[s]);
  let focus;
  let label;
  if (extent === 'gusii') { focus = all; label = 'the two Gusii counties, Kisii and Nyamira'; }
  else if (extent === 'county') {
    if (!countyName[county]) throw new Error(`MapHero: unknown county "${county}"`);
    focus = all.filter((s) => regBySlug.get(s).county === county); label = countyName[county];
  } else if (extent === 'constituency') {
    focus = all.filter((s) => regBySlug.get(s).county === county && regBySlug.get(s).constituency === constituency);
    if (!focus.length) throw new Error(`MapHero: unknown constituency "${constituency}" in "${county}"`);
    label = `${constituency} Constituency, ${countyName[county]}`;
  } else {
    if (!geo.wards[ward]) throw new Error(`MapHero: unknown ward "${ward}"`);
    focus = [ward];
    const r = regBySlug.get(ward);
    label = `${r.name} Ward, ${r.constituency} Constituency, ${countyName[r.county]}`;
  }
  const zoomed = extent === 'ward' || extent === 'point';
  // Market prices (decision #155): Ink dots for markets that have observations; a ward with none is hatched.
  const pm = layer === 'market-prices' ? (() => {
    const markers = marketPoints().filter((p) => extent === 'gusii' || p.county === county);
    return { markers, wards: new Set(markers.map((p) => p.ward)) };
  })() : null;
  const gap = Boolean(L.missing_state?.all) || Boolean(pm && pm.markers.length === 0); // no published measure: every ward is hatched
  const decimals = zoomed ? 1 : 0;
  const ch = L.rate ? choroplethFor(layer, county) : null;

  // View box: the focus area padded, then widened or heightened so the map is never a thin strip on a phone.
  const fb = union(focus.map((s) => wardBox[s]));
  let [x0, y0, x1, y1] = fb;
  const pad = Math.max(x1 - x0, y1 - y0) * (zoomed ? 0.12 : 0.04);
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const minRatio = 0.8, maxRatio = 1.5; // width / height
  let w = x1 - x0, h = y1 - y0;
  if (w / h < minRatio) { const nw = h * minRatio; x0 -= (nw - w) / 2; w = nw; }
  if (w / h > maxRatio) { const nh = w / maxRatio; y0 -= (nh - h) / 2; h = nh; }
  const view = [x0, y0, w, h].map((v) => Number(v.toFixed(1)));
  const vbox = [x0, y0, x0 + w, y0 + h];

  // Faded context: other wards that fall inside the frame (never all 65 on a ward page).
  const context = all.filter((s) => !focus.includes(s) && meets(wardBox[s], vbox));
  const adjacent = zoomed ? neighboursOf(ward) : [];

  // Neighbouring (non-Gusii) counties, faint, on the two-county and county maps only.
  const nbCounties = zoomed ? [] : Object.entries(nb.counties)
    .filter(([n, c]) => n !== 'Kisii' && n !== 'Nyamira' && meets(bboxOf(coords(c.d)), vbox))
    .map(([n, c]) => ({ name: n, d: roundPath(c.d, 0) }));

  // Groups whose outer edge is drawn heavier: counties on the two-county map, constituencies on a county map.
  const groupKey = extent === 'gusii' ? (s) => regBySlug.get(s).county : (s) => regBySlug.get(s).constituency;
  const groups = [];
  for (const s of focus) {
    const k = groupKey(s);
    let g = groups.find((x) => x.key === k);
    if (!g) { g = { key: k, wards: [] }; groups.push(g); }
    g.wards.push(s);
  }
  // Labels sit at the mean of the group's ward centres, which stays inside odd-shaped groups better than a box centre.
  const groupLabels = zoomed ? [] : groups.map((g) => {
    const mean = (k) => g.wards.reduce((n, s) => n + Number(geo.wards[s][k]), 0) / g.wards.length;
    const name = extent === 'gusii' ? countyName[g.key].replace(' County', '') : g.key;
    return { name, x: Number(mean('cx').toFixed(0)), y: Number(mean('cy').toFixed(0)), wards: g.wards.length };
  });

  const chWard = (s) => {
    const b = ch.result.byWard[s];
    return { state: b.state, cls: b.class ?? null, value: b.value, valueText: formatValue(layer, b.value) };
  };
  const ward_ = (s, role) => {
    const r = regBySlug.get(s);
    const gw = geo.wards[s];
    return {
      slug: s, name: r.name, constituency: r.constituency, county: r.county, role,
      d: roundPath(gw.d, decimals), cx: Number(gw.cx), cy: Number(gw.cy),
      href: `/counties/wards/${s}/`,
      ...(ch && role === 'focus' ? chWard(s) : {}),
      ...(pm && role === 'focus' ? { noData: !pm.wards.has(s) } : {}),
    };
  };

  // Places layer (OSM points) for a zoomed ward, or a whole county (decision #160). Duplicates (a point and a
  // building outline) are drawn once. Every point carries its ward, so a county table can count places per ward.
  let places = null;
  if (layer === 'osm-places') {
    const pts = [...new Map(focus.flatMap((s) => geo.wards[s].points.map((p) => ({ ...p, ward: s }))).map((p) => [`${p.cat}|${p.name}|${Math.round(p.x)}|${Math.round(p.y)}`, p])).values()];
    // The places model (src/lib/places.js) adds listed places with coordinates that OSM does not carry (water points,
    // offices, community centres), drawn as "other". A model place already on the map (same name or within 2 map
    // units of a point) is not drawn twice.
    const near = (x, y) => pts.some((p) => Math.hypot(p.x - x, p.y - y) < 2);
    const extra = placeModel.filter((p) => p.coordinates && p.wards.some((x) => focus.includes(x)) && !pts.some((o) => o.name === p.name)).map((p) => {
      const [x, y] = project(p.coordinates.lon, p.coordinates.lat);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), name: p.name, cat: 'place', ward: p.wards.find((w) => focus.includes(w)) };
    }).filter((p) => !near(p.x, p.y));
    const all_ = [...pts, ...extra];
    const counts2 = L.categories.map((c) => ({ ...c, shape: L.shapes[c.key], n: all_.filter((p) => p.cat === c.key).length })).filter((c) => c.n);
    places = { points: all_.map((p) => ({ x: p.x, y: p.y, name: p.name, cat: p.cat, ward: p.ward, shape: L.shapes[p.cat] ?? 'circle' })), counts: counts2, missing: all_.length === 0 };
  }

  let marker = null;
  if (extent === 'point' && point && Number.isFinite(point.lon) && Number.isFinite(point.lat)) {
    const [px, py] = project(point.lon, point.lat);
    marker = { x: Number(px.toFixed(1)), y: Number(py.toFixed(1)), label: point.label ?? 'This place' };
  }

  // Text alternative in words.
  let alt;
  if (extent === 'gusii') {
    const [k, n] = ['kisii', 'nyamira'].map((c) => union(focus.filter((s) => regBySlug.get(s).county === c).map((s) => wardBox[s])));
    const kc = register.constituencies.filter((c) => c.county === 'kisii').length;
    const nc = register.constituencies.filter((c) => c.county === 'nyamira').length;
    const kw = focus.filter((s) => regBySlug.get(s).county === 'kisii').length;
    alt = `Map of ${label}, showing all ${focus.length} wards. Kisii County has ${kw} wards in ${kc} constituencies; Nyamira County, to its ${compass(centre(k), centre(n))}, has ${focus.length - kw} wards in ${nc} constituencies. Each ward links to its page.`;
  } else if (extent === 'county' || extent === 'constituency') {
    const other = context.filter((s) => regBySlug.get(s).county !== county).length;
    const parts = extent === 'county' ? ` in ${groups.length} constituencies (${listWords(groups.map((g) => g.key))})` : '';
    alt = `Map of ${label}: its ${focus.length} wards${parts}, each linking to its page.${other ? ` The neighbouring Gusii county is shown faded.` : ''}`;
  } else {
    const names = adjacent.map((s) => regBySlug.get(s).name);
    alt = `Map of ${label}, zoomed in. ${names.length ? `Neighbouring wards, shown faded: ${listWords(names)}.` : ''}`;
    if (places) {
      alt += places.missing
        ? ' Places for this ward are not yet collected.'
        : ` ${places.points.length} named place${places.points.length === 1 ? ' from OpenStreetMap is' : 's from OpenStreetMap are'} marked: ${listWords(places.counts.map((c) => `${c.n} ${c.label.toLowerCase()}`))}. OpenStreetMap does not hold everything in the ward.`;
    }
    if (marker) alt += ` A marker shows ${marker.label}.`;
  }

  let choro = null;
  if (ch) {
    const R = ch.result;
    const fmt = (v) => formatValue(layer, v);
    const rows = ch.rows.filter((r) => R.byWard[r.slug].state === 'class').sort((a, b) => b.value - a.value);
    choro = {
      id: layer, county, title: L.title, measure: L.measure, unit: L.unit, steps: scales[L.scale_ref].steps,
      classes: R.classes.map((c, i) => ({ index: i, label: classLabel(c, i === R.classes.length - 1, fmt), n: c.n })),
      counts: R.counts, collected: R.counts.rated > 0,
      stateText: L.state_by_county?.[county] ?? 'collected',
    };
    const names = (xs) => listWords(xs.map((r) => `${r.name} (${fmt(r.value)})`));
    alt += ` ${L.measure}, ${countyName[county]}, ${L.year_or_date}. `;
    if (!rows.length) alt += `No ward figure is held yet, so every ward is hatched as not yet collected. No value is shown or implied.`;
    else {
      alt += `Shaded in ${R.classes.length} classes, darker for more; each ward is outlined. Highest: ${names(rows.slice(0, 3))}. Lowest: ${names(rows.slice(-3).reverse())}.`;
      if (R.counts.tooFew) alt += ` ${R.counts.tooFew} ward${R.counts.tooFew === 1 ? ' is' : 's are'} hatched as too few to rate.`;
      if (R.counts.notCollected) alt += ` ${R.counts.notCollected} ward${R.counts.notCollected === 1 ? ' is' : 's are'} hatched as not yet collected.`;
    }
  }

  if (pm) {
    if (!pm.markers.length) alt += ' Market prices: none has been collected yet, so every ward is hatched as not yet collected. No price is shown or implied.';
    else alt += ` Market prices: ${pm.markers.length} market${pm.markers.length === 1 ? ' has' : 's have'} recorded prices, marked with Ink dots: ${listWords(pm.markers.map((p) => `${p.name} (${p.wardName} Ward; ${itemName(p.rows[0].item)} ${p.rows[0].latest} shillings per ${p.rows[0].unit} on ${p.rows[0].date})`))}. Wards with no market price are hatched as not yet collected.`;
  }

  if (gap && !pm) alt += ` ${L.title}: no measure is published yet, so every ward is hatched as not yet collected. No value is shown or implied.`;

  return {
    extent, layer: L, gap, label, view, decimals,
    focus: focus.map((s) => ward_(s, extent === 'ward' || extent === 'point' ? 'this' : 'focus')),
    context: context.map((s) => {
      const c = { ...ward_(s, 'context'), adjacent: adjacent.includes(s) };
      if (!c.adjacent) return c;
      // Label a neighbour inside the frame: the mean of its vertices that fall in the inner part of the view.
      const inner = [x0 + w * 0.12, y0 + h * 0.05, x0 + w * 0.88, y0 + h * 0.95];
      const seen = wardPts[s].filter(([px, py]) => px >= inner[0] && px <= inner[2] && py >= inner[1] && py <= inner[3]);
      if (seen.length < 3) return { ...c, label: null };
      let lx = seen.reduce((n, p) => n + p[0], 0) / seen.length;
      let ly = seen.reduce((n, p) => n + p[1], 0) / seen.length;
      // Push the label off the shared edge, away from this ward's centre, then keep it inside the frame.
      const [fx, fy] = [Number(geo.wards[ward].cx), Number(geo.wards[ward].cy)];
      const len = Math.hypot(lx - fx, ly - fy) || 1;
      const push = Math.max(w, h) * 0.06;
      lx = Math.min(inner[2], Math.max(inner[0], lx + ((lx - fx) / len) * push));
      ly = Math.min(inner[3], Math.max(inner[1], ly + ((ly - fy) / len) * push));
      return { ...c, label: { x: Number(lx.toFixed(1)), y: Number(ly.toFixed(1)) } };
    }),
    groups: zoomed ? [] : groups,
    groupLabels,
    nbCounties,
    places,
    prices: pm,
    choro,
    marker,
    alt: alt.trim(),
    // Sizes in map units for labels, dots and the hatch, so they read the same at every zoom.
    unit: Math.max(w, h) / 100,
  };
}
