// Place profiles (decision #169): reviewed sections about a place, read from src/data/place-profiles.json.
import data from '../data/place-profiles.json' with { type: 'json' };

export const SECTIONS = [
  { key: 'history', title: 'History' },
  { key: 'people', title: 'People' },
  { key: 'demography', title: 'Who lives around it' },
  { key: 'economy', title: 'Economy' },
  { key: 'social', title: 'Social life' },
];
export const LABELS = new Set(['verified', 'audit', 'official', 'unverified']);

// Problems with the profile data, as messages; an empty list means the file is valid.
export function profileProblems(profiles = data.profiles, placeIds = null) {
  const out = [];
  for (const [id, profile] of Object.entries(profiles)) {
    if (placeIds && !placeIds.has(id)) out.push(`${id}: not a place id`);
    for (const [key, items] of Object.entries(profile)) {
      if (!SECTIONS.some((s) => s.key === key)) { out.push(`${id}: unknown section ${key}`); continue; }
      for (const [i, it] of (items ?? []).entries()) {
        const at = `${id}.${key}[${i}]`;
        if (!it.text) out.push(`${at}: no text`);
        if (!it.source) out.push(`${at}: no source`);
        if (!it.date) out.push(`${at}: no date`);
        if (!LABELS.has(it.evidence)) out.push(`${at}: evidence ${it.evidence} is not a label`);
        if (key === 'people' && it.consent !== true) out.push(`${at}: a person needs recorded consent`);
      }
    }
  }
  return out;
}

export function profileFor(id) {
  const p = data.profiles[id] ?? {};
  return SECTIONS.map((s) => ({ ...s, items: p[s.key] ?? [] }));
}
