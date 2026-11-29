// The people tree (decision #152; brief section 5.3). Levels and entries come from src/data/people-tree.json.
// Levels are configurable. Entries never carry a place, a size or a rank, and nothing about an entry shows
// until the Knowledge Council has approved it. See docs/PEOPLE_TREE.md.
import tree from '../data/people-tree.json' with { type: 'json' };

export const CONTENT_FIELDS = ['history', 'traits', 'totem', 'tales'];
export const COUNCIL_STATUSES = ['none', 'pending', 'approved'];
// Field names that would map, size or rank an entry. They may never appear.
export const FORBIDDEN_KEYS = /^(lat|lng|lon|long|latitude|longitude|coords?|coordinates?|geo\w*|map\w*|location|territory|ridge|ward|rank\w*|population|size|count|founded|older|largest)$/i;

export const levels = () => tree.levels;
export const levelById = (id) => tree.levels.find((l) => l.id === id);
export const sourceTerms = () => tree.source_terms;

// Neutral order: alphabetical by name, never by size, age or importance.
export const byName = (a, b) => a.name.localeCompare(b.name, 'en');
export const entriesAt = (levelId, data = tree) => data.entries.filter((e) => e.level === levelId).sort(byName);
export const clanGroups = () => entriesAt('clan-group');
export const entryBySlug = (slug) => tree.entries.find((e) => e.slug === slug);

// A content field is shown only when approved, with an approval reference, recorded consent and some text.
export function isShown(field) {
  return !!field && field.council_status === 'approved' && !!field.approved_ref
    && field.consent?.status === 'given' && !!field.consent?.ref && !!String(field.body ?? '').trim();
}
export const approvedContent = (entry) => CONTENT_FIELDS.filter((k) => isShown(entry.content?.[k])).map((k) => ({ field: k, ...entry.content[k] }));

function keysOf(o, out = []) {
  if (Array.isArray(o)) o.forEach((x) => keysOf(x, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { out.push(k); keysOf(v, out); }
  return out;
}

// Returns a list of problems; empty means the data is sound.
export function validate(data = tree) {
  const bad = [];
  const ids = data.levels.map((l) => l.id);
  if (new Set(ids).size !== ids.length) bad.push('duplicate level id');
  for (const l of data.levels) if (!l.id || !l.label || !l.source || !l.status) bad.push(`level ${l.id}: needs id, label, source, status`);
  const slugs = new Set();
  for (const e of data.entries) {
    if (slugs.has(e.slug)) bad.push(`duplicate slug ${e.slug}`);
    slugs.add(e.slug);
    if (!ids.includes(e.level)) bad.push(`${e.slug}: unknown level ${e.level}`);
    if (!e.name || !e.citations?.length) bad.push(`${e.slug}: needs a name and a citation`);
    if (!e.status) bad.push(`${e.slug}: needs a status`);
    if (e.parent) {
      const p = data.entries.find((x) => x.slug === e.parent);
      if (!p || ids.indexOf(p.level) >= ids.indexOf(e.level)) bad.push(`${e.slug}: parent must sit at an earlier level`);
    }
    for (const k of CONTENT_FIELDS) {
      const f = e.content?.[k];
      if (!f) { bad.push(`${e.slug}: missing content field ${k}`); continue; }
      if (!COUNCIL_STATUSES.includes(f.council_status)) bad.push(`${e.slug}.${k}: bad council_status`);
      if (f.council_status !== 'approved' && (f.body || f.approved_ref)) bad.push(`${e.slug}.${k}: content or reference without approval`);
      if (f.council_status === 'approved' && (!f.approved_ref || f.consent?.status !== 'given' || !f.consent?.ref)) bad.push(`${e.slug}.${k}: approved needs approved_ref and consent`);
    }
  }
  for (const k of keysOf(data)) if (FORBIDDEN_KEYS.test(k)) bad.push(`forbidden field name: ${k}`);
  return bad;
}
