// Text contributions hand-off (decision #138, docs/TEXT_SHARING.md). Turns submissions of the Kobo form
// "Gusii Daily: share a word, proverb or story" (fieldwork/kobo/text-share/) into the shared CSV that the gusii-ai
// text intake reads (build brief, format 3):
//   submitted_at, channel, kind, text_guz, meaning_en, context, contributor_ref, wants_credit, credit_name,
//   consent_version, sensitivity_hint, consent_scopes
// (consent_scopes is optional for the intake; this form always writes it. Layered consent, docs/TEXT_SHARING.md.)
// No phone numbers or emails: a submission with what looks like one in any exported field is left out (it stays in
// Kobo for a reviewer) and counted. Submissions marked "Not approved" in Kobo are left out. The output holds
// community Ekegusii text, so it is never written inside this repository: pass --out with a path outside it
// (for example GUSII_DATA_ROOT/incoming/).
//
//   node scripts/knowledge/text-share-csv.mjs --out <file.csv>        # from Kobo (KOBO_TOKEN, KOBO_TEXT_SHARE)
//   node scripts/knowledge/text-share-csv.mjs --from-file <export.json> --out <file.csv>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const COLUMNS = ['submitted_at', 'channel', 'kind', 'text_guz', 'meaning_en', 'context', 'contributor_ref', 'wants_credit', 'credit_name', 'consent_version', 'sensitivity_hint', 'consent_scopes'];
// Bump when the consent wording in fieldwork/kobo/text-share/survey.csv (consent_keep_review, consent_scopes) changes.
// v1 (one yes/no, no training or licensing) is retired.
export const CONSENT_VERSION = 'kobo-text-share-v2';
// The scope keys the form can carry; the same keys gusii-ai reads (docs/TEXT_CONSENT.md there).
export const SCOPE_KEYS = ['keep_review', 'dictionary_publication', 'spellcheck', 'internal_training', 'research_licence', 'commercial_licence'];
// Kobo gives a select_multiple as space-separated values; keep_review comes from the required acknowledgement.
export const scopesFrom = (s) => ['keep_review', ...String(s.consent_scopes ?? '').split(/[\s;,]+/).filter((k) => k && k !== 'keep_review' && SCOPE_KEYS.includes(k))].filter((k, i, a) => a.indexOf(k) === i).join(';');
const KINDS = new Set(['word', 'proverb', 'name', 'story', 'song', 'saying', 'other']);
const SENS = new Set(['public', 'restricted', 'council', 'unsure']);
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /\+?\d(?:[\s.\-()]*\d){8,}/;
export const hasContact = (v) => EMAIL.test(String(v ?? '')) || PHONE.test(String(v ?? ''));
const NOT_APPROVED = 'validation_status_not_approved';
const agreed = (v) => v === 'OK' || v === 'yes' || v === true;

export function toRows(submissions) {
  const rows = []; const skipped = { contact: 0, not_approved: 0, no_consent: 0, bad: 0 };
  for (const s of submissions) {
    if (s?._validation_status?.uid === NOT_APPROVED) { skipped.not_approved++; continue; }
    if (!agreed(s.adult_18) || !agreed(s.consent_keep_review) || !agreed(s.privacy_ok)) { skipped.no_consent++; continue; }
    const wants = s.wants_credit === 'yes' ? 'yes' : 'no';
    const row = {
      submitted_at: s._submission_time || s.end || s.today || '', channel: 'kobo', kind: s.kind, text_guz: String(s.text_guz ?? '').trim(),
      meaning_en: String(s.meaning_en ?? '').trim(), context: String(s.context ?? '').trim(), contributor_ref: String(s.contributor_ref ?? '').trim(),
      wants_credit: wants, credit_name: wants === 'yes' ? String(s.credit_name ?? '').trim() : '', consent_version: CONSENT_VERSION,
      sensitivity_hint: SENS.has(s.sensitivity_hint) ? s.sensitivity_hint : 'unsure', consent_scopes: scopesFrom(s),
    };
    if (!KINDS.has(row.kind) || !row.text_guz) { skipped.bad++; continue; }
    if (COLUMNS.some((c) => c !== 'submitted_at' && hasContact(row[c]))) { skipped.contact++; continue; }
    rows.push(row);
  }
  return { rows, skipped };
}
const cell = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? `"${s.split('"').join('""')}"` : s; };
export const toCsv = (rows) => [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
export const insideRepo = (file) => { const rel = path.relative(root, path.resolve(file)); return !rel.startsWith('..') && !path.isAbsolute(rel); };

async function kobo(uid) {
  const server = process.env.KOBO_SERVER || 'https://kf.kobotoolbox.org';
  if (!uid || !process.env.KOBO_TOKEN) throw new Error('Set KOBO_TOKEN and KOBO_TEXT_SHARE (the form asset id), or use --from-file');
  const out = []; let url = `${server}/api/v2/assets/${uid}/data/?format=json&limit=1000`;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Token ${process.env.KOBO_TOKEN}` } });
    if (!res.ok) throw new Error(`Kobo ${uid}: HTTP ${res.status}`);
    const page = await res.json(); out.push(...page.results); url = page.next;
  }
  return out;
}

export async function main(argv = process.argv.slice(2)) {
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const out = opt('--out');
  if (!out) { console.error('Pass --out <file.csv> (outside this repository).'); return 2; }
  if (insideRepo(out)) { console.error('Refusing to write community Ekegusii text inside the website repository. Choose a path outside it.'); return 2; }
  const from = opt('--from-file');
  let subs;
  if (from) { const j = JSON.parse(fs.readFileSync(from, 'utf8')); subs = Array.isArray(j) ? j : j.results; }
  else subs = await kobo(process.env.KOBO_TEXT_SHARE);
  const { rows, skipped } = toRows(subs);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, toCsv(rows));
  console.log(`Wrote ${rows.length} rows to ${out}. Left out: ${skipped.contact} with contact details (still in Kobo for a reviewer), ${skipped.not_approved} not approved, ${skipped.no_consent} without the 18+ or keep-and-review confirmation, ${skipped.bad} incomplete.`);
  return 0;
}
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exitCode = await main();
