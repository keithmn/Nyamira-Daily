// Land and nature knowledge (domain 3; decision #154; docs/NATURE_ENTRIES.md). Pure functions, no Astro imports,
// so the tests can run them. The rules mirror the people tree (src/lib/people-tree.js):
//  - An entry shows only when the Knowledge Council approved it (councilStatus 'approved' with an approvedRef),
//    consent to publish is recorded (consentPublish, consentRecord), benefit-sharing is settled, and it is not withdrawn.
//  - Medicinal uses, treatments and preparations show only with their own Council reference (medicinalApprovedRef).
//    The `medicine` collection has no page: nothing from it renders anywhere on the site.
//  - Plants, seeds and animals are never mapped. No entry carries a coordinate or a location, and none is shown.
//  - Entries are listed by name, never by clan (the people tree and domain 3 stay apart).

export const KINDS = [
  { slug: 'plants-and-trees', label: 'Plants and trees', collections: ['plants'], what: 'plants and trees' },
  { slug: 'seeds-and-farming', label: 'Seeds and farming', collections: ['agriculture'], keep: (d) => !['practice', 'tool'].includes(d.kind), what: 'indigenous crops and seeds' },
  { slug: 'animals', label: 'Animals', collections: ['ecology', 'livestock'], what: 'wild animals, birds and insects, and indigenous livestock' },
  { slug: 'practices', label: 'Practices', collections: ['agriculture'], keep: (d) => ['practice', 'tool'].includes(d.kind), what: 'farming and husbandry practices and tools' },
];
export const kindBySlug = (slug) => KINDS.find((k) => k.slug === slug);

// Field names that would locate a plant or a seed. They may never appear in an entry.
export const FORBIDDEN_KEYS = /^(lat|lng|lon|long|latitude|longitude|coords?|coordinates?|geo\w*|map\w*|location|gps|plot|farm|where\w*|findAt|grid\w*)$/i;
// A pair of decimal numbers written like a map point, in any text.
export const COORDINATE_TEXT = /-?\d{1,2}\.\d{3,}\s*[,;]\s*-?\d{1,3}\.\d{3,}/;

const has = (s) => !!String(s ?? '').trim();

// Cleared to show: Council approval with a reference, consent, benefit-sharing settled, not withdrawn, public.
export function isCleared(data) {
  const b = data?.benefitSharing ?? {};
  return !!data && data.councilStatus === 'approved' && has(data.approvedRef)
    && data.consentPublish === true && has(data.consentRecord) && !data.withdrawn
    && (data.accessLevel ?? 'public') === 'public'
    && ((b.status === 'agreed' && has(b.ref)) || b.status === 'not-applicable');
}
// Medicinal content needs its own Council reference on top of the entry's approval.
export const medicinalCleared = (data) => isCleared(data) && has(data.medicinalApprovedRef);

const label = (s) => String(s ?? '').replace(/-/g, ' ');
const fact = (k, v) => (has(v) ? [[k, String(v)]] : []);
const status = (d) => (d.conservation && d.conservation !== 'unknown' ? fact('Conservation', label(d.conservation)) : []);

// What a page may show for an approved entry, per collection. Habitat, seed source and any place text are left out on purpose.
export function card(collection, entry) {
  const d = entry.data;
  const med = medicinalCleared(d);
  const base = { id: entry.id, titleGuz: d.nameGuz ?? '', scientific: d.nameScientific, credit: d.credit, approvedRef: d.approvedRef, sources: d.sources ?? [], title: d.nameEn };
  if (collection === 'plants') {
    return { ...base, facts: [...fact('Family', d.family), ...status(d)],
      notes: (d.uses ?? []).filter((u) => u.category !== 'medicinal' || med).map((u) => [label(u.category), u.description]) };
  }
  if (collection === 'agriculture') {
    return { ...base,
      facts: [...fact('Kind', label(d.kind)), ...fact('Growing season', d.growingSeason), ...fact('Soil', d.soilPreference), ...fact('Storage', d.storage), ...fact('Role in culture', d.culturalRole)],
      notes: (d.varieties ?? []).map((v) => [v.nameGuz, v.description]) };
  }
  if (collection === 'ecology') {
    return { ...base,
      facts: [...fact('Kind', label(d.kind)), ...fact('Behaviour', d.behaviour), ...fact('Meaning in culture', d.culturalMeaning), ...status(d)],
      notes: (d.proverbs ?? []).map((p) => ['Proverb', p]) };
  }
  if (collection === 'livestock') {
    return { ...base,
      facts: [...fact('Kind', label(d.animalType)), ...fact('Characteristics', d.characteristics), ...fact('Husbandry', d.husbandry), ...fact('Role in culture', d.culturalRole), ...status(d)],
      notes: [...(d.colourTerms ?? []).map((c) => [c.termGuz, c.description]), ...(med ? (d.veterinary ?? []).map((v) => [`Folk treatment: ${v.condition}`, v.treatment]) : [])] };
  }
  return null; // medicine and anything else: never rendered
}

const byTitle = (a, b) => a.title.localeCompare(b.title, 'en');

// Cleared cards for one kind. `byCollection` maps a collection name to its entries.
export function cardsFor(kind, byCollection) {
  return kind.collections
    .flatMap((c) => (byCollection[c] ?? []).filter((e) => isCleared(e.data) && (kind.keep?.(e.data) ?? true)).map((e) => card(c, e)))
    .filter(Boolean).sort(byTitle);
}

function keysOf(o, out = []) {
  if (Array.isArray(o)) o.forEach((x) => keysOf(x, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { out.push(k); keysOf(v, out); }
  return out;
}
function textsOf(o, out = []) {
  if (typeof o === 'string') out.push(o);
  else if (Array.isArray(o)) o.forEach((x) => textsOf(x, out));
  else if (o && typeof o === 'object') Object.values(o).forEach((v) => textsOf(v, out));
  return out;
}

// Problems in one entry's data (or its body text); empty means sound.
export function validateEntry(data, body = '') {
  const bad = [];
  for (const k of keysOf(data)) if (FORBIDDEN_KEYS.test(k)) bad.push(`forbidden field name: ${k}`);
  for (const t of [...textsOf(data), body]) if (COORDINATE_TEXT.test(t)) bad.push('text holds a coordinate pair');
  if (data.councilStatus !== 'approved' && has(data.approvedRef)) bad.push('approvedRef without approval');
  if (data.councilStatus === 'approved' && !has(data.approvedRef)) bad.push('approved needs approvedRef');
  if (has(data.medicinalApprovedRef) && data.councilStatus !== 'approved') bad.push('medicinalApprovedRef without approval');
  return bad;
}
