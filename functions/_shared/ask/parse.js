// Deterministic intent parser for the internal civic assistant (docs/INTERNAL_CHAT.md).
// Turns a question into structured filters: county, constituency, ward, category, financial year, money stream,
// and a place or road for "budget beside the ground". Names are matched against the IEBC ward register
// (src/data/ward-register.json, copied into civic.generated.js). Below the match threshold nothing is guessed.
import { wardRegister, officeHolderNames } from '../civic.generated.js';
import { facilityRecords, roadData } from '../data.generated.js';

export const COUNTIES = Object.freeze(Object.keys(wardRegister.counties));
export const STREAMS = Object.freeze(['county', 'ngcdf', 'ngaaf', 'contracts', 'audit']);
export const INTENTS = Object.freeze(['places', 'budget', 'ngcdf', 'ngaaf', 'contracts', 'audit', 'budget_vs_ground', 'text']);
// Category keys and the place category each maps to as published (places_by_area.sql compares lower(category)).
export const CATEGORIES = Object.freeze({
  health: { place: 'Health', words: /\b(health|clinics?|dispensar(?:y|ies)|hospitals?|medical)\b/, text: /health|medical|hospital|dispensar|clinic/i },
  education: { place: 'Education', words: /\b(education|schools?|ecde|polytechnics?|vocational|bursar(?:y|ies))\b/, text: /educat|ecde|school|vocational|polytechnic|bursar/i },
  water: { place: 'Water', words: /\b(water|boreholes?|springs?|sanitation)\b/, text: /water|sanitation|borehole|spring/i },
  roads: { place: null, words: /\b(roads?|bridges?|culverts?|murram|grading)\b/, text: /road|bridge|culvert|transport|public works|infrastructure/i },
  markets: { place: 'Market', words: /\b(markets?|trade)\b/, text: /market|trade/i },
  agriculture: { place: 'Agriculture', words: /\b(agricultur\w*|farm(?:s|ing)?|livestock|tea|milk|dairy)\b/, text: /agric|livestock|fisher|dairy|tea/i },
  worship: { place: 'Worship', words: /\b(church(?:es)?|mosques?|worship)\b/, text: /worship|church|mosque/i },
  public_office: { place: 'Public office', words: /\b(public offices?|government offices?|chief'?s? (?:camp|office))\b/, text: /office/i },
  community_centre: { place: 'Community centre', words: /\b(community (?:centres?|centers?|halls?)|social halls?)\b/, text: /community|social hall/i },
});

const MATCH_THRESHOLD = 0.88; // similarity needed for a misspelt name; below this, no ward is chosen
const MARGIN = 0.04; // the best name must beat the runner-up by this much

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9'/ -]+/g, ' ')
    .replace(/[/-]/g, ' ')
    .replace(/'/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Character-bigram Dice similarity, 0..1.
export function similarity(a, b) {
  const x = normalize(a).replace(/ /g, '');
  const y = normalize(b).replace(/ /g, '');
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const grams = new Map();
  for (let i = 0; i < x.length - 1; i += 1) grams.set(x.slice(i, i + 2), (grams.get(x.slice(i, i + 2)) || 0) + 1);
  let hits = 0;
  for (let i = 0; i < y.length - 1; i += 1) {
    const g = y.slice(i, i + 2);
    const n = grams.get(g) || 0;
    if (n > 0) { hits += 1; grams.set(g, n - 1); }
  }
  return (2 * hits) / (x.length - 1 + y.length - 1);
}

// Gazetteer entries: every ward and constituency name, plus the boundary spelling where it differs.
const GAZETTEER = (() => {
  const out = [];
  for (const c of wardRegister.constituencies) {
    out.push({ kind: 'constituency', id: c.code, name: c.name, county: c.county, key: normalize(c.name) });
  }
  for (const w of wardRegister.wards) {
    const names = new Set([w.name, w.boundaryName].filter(Boolean));
    for (const n of names) out.push({ kind: 'ward', id: w.slug, name: w.name, county: w.county, constituency: w.constituencyCode, key: normalize(n) });
  }
  // Longest names first so "Bomachoge Borabu" wins over "Borabu" and "Kitutu Chache North" over "Kitutu Chache".
  return out.sort((a, b) => b.key.length - a.key.length);
})();

const wordsOf = (s) => (s ? s.split(' ') : []);

function findAll(haystackWords, needleWords) {
  const hits = [];
  outer: for (let i = 0; i + needleWords.length <= haystackWords.length; i += 1) {
    for (let j = 0; j < needleWords.length; j += 1) if (haystackWords[i + j] !== needleWords[j]) continue outer;
    hits.push(i);
  }
  return hits;
}

/**
 * Finds ward and constituency names in a question. Exact (normalised) names first, longest first, each word used once.
 * Then, for words left over, a misspelt name is accepted only when its similarity is at least MATCH_THRESHOLD and
 * clearly better than any other name. Returns { places: [{kind,id,name,county,constituency?,score}], rest: words[] }.
 */
export function matchAreas(question) {
  const words = wordsOf(normalize(question));
  const used = new Array(words.length).fill(false);
  const places = [];
  for (const entry of GAZETTEER) {
    const needle = wordsOf(entry.key);
    for (const at of findAll(words, needle)) {
      if (needle.some((_, j) => used[at + j])) continue;
      // "Township" alone is a Nyamira ward, but "Kisii township" is not; only accept bare one-word common names
      // when "ward" follows or no county name precedes them.
      if (entry.key === 'township' && words[at - 1] === 'kisii') continue;
      needle.forEach((_, j) => { used[at + j] = true; });
      if (!places.some((p) => p.kind === entry.kind && p.id === entry.id)) places.push({ ...entry, score: 1 });
    }
  }
  // Fuzzy pass over unused runs of one to three words next to the word "ward" or "constituency", or long words.
  const stop = new Set(['the', 'in', 'of', 'for', 'and', 'ward', 'wards', 'constituency', 'county', 'how', 'many', 'what', 'which', 'list', 'budget', 'on', 'at', 'to', 'is', 'are', 'was', 'with', 'kisii', 'nyamira']);
  for (let len = 3; len >= 1; len -= 1) {
    for (let i = 0; i + len <= words.length; i += 1) {
      const span = words.slice(i, i + len);
      if (span.some((_, j) => used[i + j]) || span.some((w) => stop.has(w) || /^\d/.test(w))) continue;
      const phrase = span.join(' ');
      if (phrase.replace(/ /g, '').length < 5) continue;
      const scored = GAZETTEER.filter((e) => wordsOf(e.key).length === len)
        .map((e) => ({ e, s: similarity(phrase, e.key) }))
        .sort((a, b) => b.s - a.s);
      if (!scored.length) continue;
      const [best, next] = scored;
      const rivals = scored.filter((x) => x.e.id !== best.e.id || x.e.kind !== best.e.kind);
      const runner = rivals[0]?.s ?? (next?.s ?? 0);
      if (best.s >= MATCH_THRESHOLD && best.s - runner >= MARGIN) {
        span.forEach((_, j) => { used[i + j] = true; });
        if (!places.some((p) => p.kind === best.e.kind && p.id === best.e.id)) places.push({ ...best.e, score: Number(best.s.toFixed(3)) });
      }
    }
  }
  return { places, rest: words.filter((_, i) => !used[i]) };
}

/** '2025/26', '2025/2026', '2025-26', 'FY 2025/26' all become '2025/26'. Returns null when none, or the years do not follow. */
export function parseFinancialYear(question) {
  const m = String(question || '').match(/\b(?:fy\s*)?(20\d{2})\s*[/-]\s*(20\d{2}|\d{2})\b/i);
  if (!m) return null;
  const start = Number(m[1]);
  const end = Number(m[2].length === 4 ? m[2] : `${m[1].slice(0, 2)}${m[2]}`);
  if (end !== start + 1) return null;
  return `${start}/${String(end).slice(2)}`;
}

export function isFinancialYear(value) {
  return typeof value === 'string' && /^20\d{2}\/\d{2}$/.test(value) && parseFinancialYear(value) === value;
}

const POLITICAL_ROLE = /\b(mca|mcas|mp|mps|senator|governor|deputy governor|woman rep(?:resentative)?|speaker|candidates?|aspirants?|politicians?|leaders?|office ?holders?|incumbent|party|parties|campaign)\b/;
const CHARACTERISE = /\b(best|worst|better|worse|rank|ranks|ranking|top|bottom|corrupt|corruption|honest|dishonest|performing|performance|perform|failed|failing|failure|useless|good|bad|great|terrible|vote for|should i vote|deserve|deserves|popular|thief|thieves|stole|steal|lazy|incompetent|competent|trust|blame|fault|responsible for)\b/;

const NAME_TOKENS = (() => {
  const placeWords = new Set(GAZETTEER.flatMap((e) => wordsOf(e.key)));
  const tokens = new Set();
  for (const name of officeHolderNames) {
    for (const t of wordsOf(normalize(name))) if (t.length >= 4 && !placeWords.has(t)) tokens.add(t);
  }
  return tokens;
})();

/** Political content: { aboutPeople, ranksOrCharacterises }. Office-holder names come from the published leaders files. */
export function politicalSignals(question) {
  const q = normalize(question);
  const namesPerson = wordsOf(q).some((w) => NAME_TOKENS.has(w));
  const aboutPeople = POLITICAL_ROLE.test(q) || namesPerson || /\bwho\b.*\b(win|won|winning|elected)\b/.test(q);
  return { aboutPeople, ranksOrCharacterises: aboutPeople && CHARACTERISE.test(q) };
}

const STREAM_WORDS = [
  ['audit', /\b(audit|audits|auditor|auditor general|audit findings?|audit quer(?:y|ies))\b/],
  ['contracts', /\b(contracts?|tenders?|awards?|awarded|contractors?|procurement)\b/],
  ['ngcdf', /\b(ng ?cdf|cdf|constituenc(?:y|ies) development fund)\b/],
  ['ngaaf', /\b(ngaaf|affirmative action)\b/],
  ['county', /\b(budget|budgets|budgeted|allocat\w*|spend|spent|spending|expenditure|estimates|programme based budget|pbb|county money)\b/],
];

const GROUND_WORDS = /\b(on the ground|ground|visited|visit|site|status|reality|what we found|photos?|observ\w*|beside|versus|vs)\b/;

// Places and roads from the published data, for "budget beside the ground" questions.
const SUBJECTS = (() => {
  const out = [];
  for (const f of facilityRecords) out.push({ kind: 'place', id: f.id, name: f.name, ward: f.ward, key: normalize(f.name) });
  for (const r of roadData.roads || []) out.push({ kind: 'road', id: r.id, name: r.name, ward: (r.wards || [])[0] || null, key: normalize(r.name) });
  return out.filter((s) => s.key.length >= 6).sort((a, b) => b.key.length - a.key.length);
})();

/** A place or road named in the question: an explicit id (NYM-F0003, NYM-R0001) or its exact published name. */
export function matchSubject(question) {
  const id = String(question || '').match(/\b([A-Z]{3}-[FR]\d{4})\b/);
  if (id) {
    const hit = SUBJECTS.find((s) => s.id === id[1]);
    if (hit) return { kind: hit.kind, id: hit.id, name: hit.name, ward: hit.ward };
    return { kind: id[1].includes('-R') ? 'road' : 'place', id: id[1], name: null, ward: null };
  }
  const q = ` ${normalize(question)} `;
  const hit = SUBJECTS.find((s) => q.includes(` ${s.key} `));
  return hit ? { kind: hit.kind, id: hit.id, name: hit.name, ward: hit.ward } : null;
}

const COUNTY_WORDS = { kisii: /\bkisii\b/, nyamira: /\bnyamira\b/ };

/**
 * Parses a question into filters. Every field is either a validated value or null, never a guess.
 * Returns { county, counties[], constituency, ward, category, financial_year, stream, intent, subject, political,
 *   wants_total, compares_counties, unmatched_area }.
 */
export function parseQuestion(question) {
  const q = normalize(question);
  const { places, rest } = matchAreas(question);
  const restText = ` ${rest.join(' ')} `;
  const ward = places.find((p) => p.kind === 'ward') || null;
  const constituency = places.find((p) => p.kind === 'constituency') || null;
  const named = COUNTIES.filter((c) => COUNTY_WORDS[c].test(restText));
  const derived = ward?.county || constituency?.county || null;
  const counties = [...new Set([...named, ...(derived ? [derived] : [])])];

  let category = null;
  for (const [key, c] of Object.entries(CATEGORIES)) if (c.words.test(q)) { category = key; break; }

  // The first stream in STREAM_WORDS order wins the intent (audit and contracts before the money they describe);
  // the money stream filter (db_stream) is NG-CDF or NGAAF when named, county when only budget words appear.
  const hits = STREAM_WORDS.filter(([, re]) => re.test(q)).map(([s]) => s);
  const stream = hits[0] || null;
  const dbStream = hits.includes('ngcdf') ? 'ngcdf' : hits.includes('ngaaf') ? 'ngaaf' : hits.includes('county') ? 'county' : null;

  const subject = matchSubject(question);
  const political = politicalSignals(question);
  let intent = null;
  if (subject && (GROUND_WORDS.test(q) || stream)) intent = 'budget_vs_ground';
  else if (stream) intent = stream === 'county' ? 'budget' : stream;
  else if (category && /\b(how many|number of|count|list|which|where|show|name)\b/.test(q)) intent = 'places';
  else if (category && (ward || constituency || counties.length)) intent = 'places';
  else if (/\b(notes?|says?|said|mention\w*|describ\w*|about|explain\w*)\b/.test(q)) intent = 'text';

  // A word next to "ward" that matched nothing: report it, never guess.
  const unmatched = q.match(/\b([a-z]+(?: [a-z]+)?) ward\b/);
  const unmatchedArea = !ward && unmatched && !['which', 'each', 'every', 'the', 'my', 'a', 'this', 'that', 'per'].includes(unmatched[1].split(' ').pop())
    ? unmatched[1].split(' ').pop() : null;

  return {
    county: counties.length === 1 ? counties[0] : null,
    counties,
    constituency: constituency ? constituency.id : (ward ? ward.constituency : null),
    ward: ward ? ward.id : null,
    category,
    financial_year: parseFinancialYear(question),
    stream,
    db_stream: dbStream,
    intent,
    subject,
    political,
    wants_total: /\b(total|totals|sum|altogether|combined|in all|overall|add up|added)\b/.test(q),
    compares_counties: counties.length > 1 || (named.length > 1) || /\b(both counties|the two counties|compare|comparison|more than|less than|which county)\b/.test(q),
    unmatched_area: unmatchedArea,
    matches: places.map((p) => ({ kind: p.kind, id: p.id, name: p.name, score: p.score })),
  };
}

export const register = wardRegister;
