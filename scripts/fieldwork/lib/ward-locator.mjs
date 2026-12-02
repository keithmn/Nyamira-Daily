// Which ward a GPS point is in, from the site's own ward outlines (src/data/geo.json, the same outlines the civic
// database loads; see db/README.md). The ward, constituency and county of a field record come from its GPS point,
// never from the ward the mapper picked or from free text.
//
// The outlines are simplified display outlines (about 30 m), so:
// - a point inside one outline is assigned to that ward;
// - a point outside every outline but within NEAR_M metres of one is assigned to the nearest ward and flagged
//   'near-boundary' for the editor;
// - a point further out is outside Kisii and Nyamira and the record is refused.
// A point inside a ward but within NEAR_M of another ward's outline is also flagged 'near-boundary'.
import { svgPathToWkt } from '../../db/lib/map.mjs';
import geo from '../../../src/data/geo.json' with { type: 'json' };
import register from '../../../src/data/ward-register.json' with { type: 'json' };

export const NEAR_M = 150;

/** MULTIPOLYGON WKT (one ring per polygon, as svgPathToWkt writes it) -> [[ [lon, lat], ... ], ...] */
export function wktRings(wkt) {
  if (!wkt) return [];
  return [...wkt.matchAll(/\(\(([^()]+)\)\)/g)].map((m) => m[1].split(',').map((p) => p.trim().split(/\s+/).map(Number)));
}

function insideRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Metres between a point and a segment, on a local flat approximation (fine at county scale near the equator).
function segmentMetres([px, py], [ax, ay], [bx, by]) {
  const kx = 111320 * Math.cos((py * Math.PI) / 180);
  const ky = 110574;
  const x = (px - ax) * kx; const y = (py - ay) * ky;
  const dx = (bx - ax) * kx; const dy = (by - ay) * ky;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, (x * dx + y * dy) / len)) : 0;
  return Math.hypot(x - t * dx, y - t * dy);
}

function edgeMetres(pt, rings) {
  let best = Infinity;
  for (const r of rings) for (let i = 1; i < r.length; i++) best = Math.min(best, segmentMetres(pt, r[i - 1], r[i]));
  return best;
}

/**
 * Builds a locator. `wards` is [{ slug, county, constituency, rings }]; by default every ward in the IEBC register
 * with its outline from geo.json (both counties).
 */
export function makeWardLocator(wards = registerWards()) {
  return function locate(lon, lat) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    const pt = [lon, lat];
    const hit = wards.find((w) => w.rings.some((r) => insideRing(pt, r)));
    const distances = wards.map((w) => ({ w, m: edgeMetres(pt, w.rings) })).sort((a, b) => a.m - b.m);
    if (hit) {
      const other = distances.find((d) => d.w !== hit);
      return { ...pick(hit), method: 'inside', nearBoundary: Boolean(other && other.m <= NEAR_M) };
    }
    const nearest = distances[0];
    if (nearest && nearest.m <= NEAR_M) return { ...pick(nearest.w), method: 'nearest', nearBoundary: true, distance_m: Math.round(nearest.m) };
    return null;
  };
}

const pick = (w) => ({ ward: w.slug, county: w.county, constituency: w.constituency });

export function registerWards() {
  return register.wards.map((w) => ({
    slug: w.slug, county: w.county, constituency: w.constituency,
    rings: wktRings(geo.wards[w.slug] ? svgPathToWkt(geo.wards[w.slug].d, geo.proj) : null),
  })).filter((w) => w.rings.length);
}
