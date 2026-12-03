// The public Ekegusii dictionary (docs/DICTIONARY_PAGES.md). src/data/dictionary.json is written only by
// scripts/knowledge/import-dictionary.mjs from the file `gusii-ai seed publish-dictionary` makes on the owner's laptop.
// Every entry there has passed the AI repo's gate: approved by a second fluent speaker, the contributor's consent to
// dictionary publication, no Knowledge Council material without approval, no personal data. This module checks the
// shape again, strictly, so a wrong or unreviewed file can never reach a page.
import dictionary from '../data/dictionary.json' with { type: 'json' };

export const FORMAT_VERSION = 1;
export const LICENCE_LINE = '© Underdawgs Rising Group; free to read, reuse by licence';
export const DEFAULT_CREDIT = 'Gusii Daily contributors';
export const VERIFICATION = {
  ELDER_OR_ACADEMIC_VERIFIED: 'Confirmed by a recognised elder or linguist',
  REVIEWED_BY_TWO_FLUENT_SPEAKERS: 'Reviewed by two fluent speakers',
};
export const SPELLING_STATUSES = ['to confirm', 'confirmed by linguists'];
export const PARTS_OF_SPEECH = [
  'noun (a thing, person or idea)', 'verb (an action)', 'describing word (adjective)', 'place or direction word', 'number',
];
export const DIALECTS = ['Rogoro', 'Maate'];

const ENTRY_KEYS = ['id', 'slug', 'headword', 'meaning_en', 'meaning_sw', 'part_of_speech', 'forms', 'dialect', 'examples',
  'verification', 'spelling_status', 'credit', 'licence'];
const EXAMPLE_KEYS = ['id', 'text', 'translation_en', 'translation_sw', 'credit'];
const TOP_KEYS = ['version', 'generatedAt', 'licence', 'entries'];
const ENTRY_ID = /^guz-lex-\d{6}$/;
const SENTENCE_ID = /^guz-sen-\d{6}$/;
// Personal data and internal ids must never be in a public string.
const PERSONAL = [
  [/@/, 'an "@" or email address'],
  [/(?:\+?254|\b0)[17]\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/, 'a phone number'],
  [/\+\d[\d\s-]{7,16}\d/, 'a phone number'],
  [/\bGU-[A-Z0-9]{4,6}\b/, 'a contributor code'],
  [/\bguz-con-\d+/, 'a consent id'],
];

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const strOrNull = (v) => v === null || isStr(v);

function screen(where, value, errors) {
  if (typeof value !== 'string') return;
  for (const [re, what] of PERSONAL) if (re.test(value)) errors.push(`${where}: holds ${what}`);
}

function unknownKeys(where, obj, allowed, errors) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) errors.push(`${where}: unknown field "${k}"`);
}

function checkCredit(where, credit, errors) {
  if (!isStr(credit)) errors.push(`${where}: credit is missing`);
  else if (credit.length > 80 || /\d/.test(credit)) errors.push(`${where}: credit must be a short display credit (no digits)`);
}

/** Every problem with a dictionary document, as plain sentences. An empty list means it may be published. */
export function validateDictionary(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['the file is not a JSON object'];
  unknownKeys('file', doc, TOP_KEYS, errors);
  if (doc.version !== FORMAT_VERSION) errors.push(`file: version must be ${FORMAT_VERSION}`);
  if (!(doc.generatedAt === null || (isStr(doc.generatedAt) && !Number.isNaN(Date.parse(doc.generatedAt))))) {
    errors.push('file: generatedAt must be a date and time, or null');
  }
  if (doc.licence !== undefined && doc.licence !== LICENCE_LINE) errors.push('file: licence line is not the agreed line');
  if (!Array.isArray(doc.entries)) return [...errors, 'file: entries must be a list'];
  const ids = new Set();
  doc.entries.forEach((e, i) => {
    const where = `entry ${i + 1}${e && isStr(e.id) ? ` (${e.id})` : ''}`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) { errors.push(`${where}: not an object`); return; }
    unknownKeys(where, e, ENTRY_KEYS, errors);
    if (!ENTRY_ID.test(e.id ?? '')) errors.push(`${where}: id must look like guz-lex-000001`);
    else if (ids.has(e.id)) errors.push(`${where}: duplicate id`);
    ids.add(e.id);
    if (e.slug !== e.id) errors.push(`${where}: slug must equal the id`);
    const h = e.headword;
    if (!h || typeof h !== 'object' || !isStr(h.spelling) || !isStr(h.as_written) || Object.keys(h).length !== 2) {
      errors.push(`${where}: headword needs spelling and as_written, and nothing else`);
    }
    if (!isStr(e.meaning_en)) errors.push(`${where}: meaning_en is missing`);
    if (!strOrNull(e.meaning_sw)) errors.push(`${where}: meaning_sw must be text or null`);
    if (!(e.part_of_speech === null || PARTS_OF_SPEECH.includes(e.part_of_speech))) errors.push(`${where}: unknown part_of_speech`);
    if (!(e.dialect === null || DIALECTS.includes(e.dialect))) errors.push(`${where}: dialect must be Rogoro, Maate or null`);
    if (e.forms !== null) {
      const f = e.forms;
      if (!f || typeof f !== 'object' || !strOrNull(f.singular) || !strOrNull(f.plural) || Object.keys(f).length !== 2 || (!f.singular && !f.plural)) {
        errors.push(`${where}: forms must be null or { singular, plural }`);
      }
    }
    if (!Array.isArray(e.examples)) errors.push(`${where}: examples must be a list`);
    else e.examples.forEach((x, j) => {
      const w = `${where} example ${j + 1}`;
      if (!x || typeof x !== 'object') { errors.push(`${w}: not an object`); return; }
      unknownKeys(w, x, EXAMPLE_KEYS, errors);
      if (!SENTENCE_ID.test(x.id ?? '')) errors.push(`${w}: id must look like guz-sen-000001`);
      if (!isStr(x.text)) errors.push(`${w}: text is missing`);
      if (!strOrNull(x.translation_en) || !strOrNull(x.translation_sw) || (!x.translation_en && !x.translation_sw)) {
        errors.push(`${w}: needs an English or Kiswahili translation`);
      }
      checkCredit(w, x.credit, errors);
      for (const k of EXAMPLE_KEYS) screen(`${w} ${k}`, x[k], errors);
    });
    const v = e.verification;
    if (!v || !(v.status in VERIFICATION) || v.label !== VERIFICATION[v.status] || Object.keys(v).length !== 2) {
      errors.push(`${where}: verification must be one of the two agreed levels`);
    }
    if (!SPELLING_STATUSES.includes(e.spelling_status)) errors.push(`${where}: spelling_status must be "to confirm" or "confirmed by linguists"`);
    checkCredit(where, e.credit, errors);
    if (e.licence !== LICENCE_LINE) errors.push(`${where}: licence line is not the agreed line`);
    for (const k of ['meaning_en', 'meaning_sw', 'dialect', 'credit']) screen(`${where} ${k}`, e[k], errors);
    if (h) for (const k of ['spelling', 'as_written']) screen(`${where} headword`, h[k], errors);
  });
  return errors;
}

/** The published entries, A to Z by spelling. Throws if the committed file fails the check (the tests catch it first). */
export function dictionaryEntries(doc = dictionary) {
  const errors = validateDictionary(doc);
  if (errors.length) throw new Error(`src/data/dictionary.json: ${errors[0]}`);
  return [...doc.entries].sort((a, b) => a.headword.spelling.localeCompare(b.headword.spelling, 'en') || a.id.localeCompare(b.id));
}

/** The first letter an entry files under (A to Z), or "#" for anything else. */
export function letterOf(entry) {
  const c = entry.headword.spelling.normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}

/** Entries grouped by letter, letters in order. */
export function byLetter(entries) {
  const groups = new Map();
  for (const e of entries) {
    const l = letterOf(e);
    if (!groups.has(l)) groups.set(l, []);
    groups.get(l).push(e);
  }
  return [...groups.entries()].sort(([a], [b]) => (a === '#') - (b === '#') || a.localeCompare(b)).map(([letter, items]) => ({ letter, items }));
}

export const entryPath = (e) => `/gusii/language/dictionary/${e.slug}/`;
export const correctionPath = (e) => `/about/corrections/?page=${encodeURIComponent(entryPath(e))}#report`;
