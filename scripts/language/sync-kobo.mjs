// Pull Ekegusii submissions from KoboToolbox into a review queue (decision #164). Nothing here publishes anything:
// the queue is data-src/language/review/<form>.json, and entries reach the site only after a fluent reviewer and a
// linguist approve them in the content collection (docs/LANGUAGE_ENTRIES.md).
//   node scripts/language/sync-kobo.mjs                 # every form with a KOBO_<FORM> id in .env.local
//   node scripts/language/sync-kobo.mjs --from-dir DIR  # from an exported JSON (one file per form)
// Kept from a submission: the contributor code, the dialect, the Ekegusii text and its meanings, the consent answers,
// and the Kobo id. Dropped: names, credit names, contact details and any free-text note beyond the form's own answers.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const env = Object.fromEntries(
  existsSync(root + '.env.local')
    ? readFileSync(root + '.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
        const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()];
      })
    : [],
);
const OUT = root + 'data-src/language/review/';
const FORMS = { free_sentences: 'free-sentences', translate_prompt: 'translate-prompt' };
const argDir = process.argv.indexOf('--from-dir') >= 0 ? process.argv[process.argv.indexOf('--from-dir') + 1] : null;

// Field names are kept only when they hold the speaker's Ekegusii, meanings, dialect, consent or the contributor code.
const KEEP = /^(_id|_uuid|_submission_time|contributor_code|dialect|topic|part|batch|consent_confirm|own_words_ok|real_person|consent_version|bank_version|key_|prompt_id_|domain_|can_|text_guz|alt_text_guz|borrowed_words|translation_en|translation_sw|register_|confidence_|prompt_en_|prompt_sw_)/;
const DROP = /(name|phone|email|credit|contact|photo|audio|gps|location|note)/i;

function clean(row) {
  return Object.fromEntries(Object.entries(row).filter(([k, v]) => KEEP.test(k) && !DROP.test(k.replace(/^(text_guz|alt_text_guz|borrowed_words|translation_en|translation_sw)/, '')) && v !== '' && v != null));
}

async function fromKobo(uid) {
  const server = env.KOBO_SERVER.replace(/\/$/, '');
  const rows = [];
  let url = `${server}/api/v2/assets/${uid}/data/?format=json&limit=300`;
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Token ${env.KOBO_TOKEN}` } });
    if (!res.ok) throw new Error(`Kobo ${uid}: HTTP ${res.status}`);
    const j = await res.json();
    rows.push(...j.results);
    url = j.next;
  }
  return rows;
}

function fromDir(dir) {
  return readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
}

mkdirSync(OUT, { recursive: true });
for (const [key, form] of Object.entries(FORMS)) {
  let rows;
  if (argDir) {
    rows = fromDir(argDir).filter((r) => r.__form === form || r.form === form);
  } else {
    const uid = env[`KOBO_${key.toUpperCase()}`];
    if (!uid) { console.log(`${form}: no KOBO_${key.toUpperCase()} id yet; skipped`); continue; }
    rows = await fromKobo(uid);
  }
  const submissions = rows.map((r) => ({ kobo_id: String(r._id ?? r._uuid ?? ''), submitted: r._submission_time ?? null, ...clean(r), status: 'submitted' }));
  writeFileSync(`${OUT}${form}.json`, JSON.stringify({
    note: 'Review queue. Nothing here is published. A fluent reviewer and a linguist approve each entry before it reaches the site.',
    form,
    count: submissions.length,
    submissions,
  }, null, 1) + '\n');
  console.log(`${form}: ${submissions.length} submissions queued for review`);
}
