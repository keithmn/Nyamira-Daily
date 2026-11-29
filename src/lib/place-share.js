// Share image of a place with an approved photo (decision #160): public/brand/share/place-<id>.png, drawn by
// scripts/build-place-cards.mjs. A place page uses it as og:image only when the file exists; otherwise the default.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { wardBySlug } from './hierarchy.js';
import { counties } from '../county.js';

export const placeSharePath = (id) => `/brand/share/place-${String(id).toLowerCase()}.png`;

// Where a place sits, from the ward register: { ward: 'Bogichora', county: 'Nyamira County' }, or nulls.
export function placeWhere(place) {
  const w = wardBySlug(place?.wards?.[0]);
  const c = w ? counties.find((x) => x.slug === w.county) : null;
  return { ward: w ? `${w.name} Ward` : null, county: c ? c.countyName : null };
}

// Props for <Base>: { image, imageAlt } when the card exists, {} when not.
export function placeShare(place) {
  const path = placeSharePath(place.id);
  if (!existsSync(join(process.cwd(), 'public', path))) return {};
  const { ward, county } = placeWhere(place);
  return { image: path, imageAlt: `${place.name}${ward ? `, ${ward}` : ''}${county ? `, ${county}` : ''}: photo of the place` };
}
