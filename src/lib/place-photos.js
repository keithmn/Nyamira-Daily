// Approved place photos for the site (decision #153). The rules are in place-photo-rules.js; an approved record that
// breaks them (or has not been through scripts/fieldwork/process-photos.mjs) stops the build.
import records from '../data/living/photos.json' with { type: 'json' };
import { validatePhotos, photoPath } from './place-photo-rules.js';
import { placeById } from './places.js';

export { photoPath };
const approved = validatePhotos(records).filter((p) => p.status === 'approved');
export const heroOf = (placeId) => approved.find((p) => p.place_id === placeId) ?? null;
export const photoPlaces = approved;
// Approved place photos for a ward's strip (the place sits in that ward), newest first, at most six.
export function photosInWard(slug, max = 6) {
  return approved.map((p) => ({ ...p, place: placeById.get(p.place_id) })).filter((p) => p.place?.wards.includes(slug))
    .sort((a, b) => b.taken_on.localeCompare(a.taken_on) || a.place_id.localeCompare(b.place_id)).slice(0, max);
}
