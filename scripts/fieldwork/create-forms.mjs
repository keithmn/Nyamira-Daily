// Create KoboToolbox forms directly from their definitions (decision #137), instead of uploading .xlsx files.
// The definition is the same rows build-forms.mjs writes into the spreadsheet, so the two cannot disagree.
//   node scripts/fieldwork/create-forms.mjs free-sentences                 # create a draft and check it
//   node scripts/fieldwork/create-forms.mjs free-sentences --deploy        # also deploy it
// A draft is created but not deployed by default. Each created id is written to .env.local as KOBO_<FORM>.
// Reads KOBO_TOKEN and KOBO_SERVER from .env.local; never prints the token.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildForm } from './build-forms.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const env = Object.fromEntries(
  readFileSync(root + '.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()];
  }),
);
const args = process.argv.slice(2);
const DEPLOY = args.includes('--deploy');
const forms = args.filter((a) => !a.startsWith('--'));
const server = env.KOBO_SERVER.replace(/\/$/, '');
const H = { Authorization: `Token ${env.KOBO_TOKEN}`, 'Content-Type': 'application/json', Accept: 'application/json' };

// Rows from build-forms (first row is the header) become objects with only the non-empty cells.
function toObjects(rows) {
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]).filter(([, v]) => v !== undefined && v !== '')));
}

function definition(form) {
  const { sheets } = buildForm(form);
  const survey = toObjects(sheets.survey);
  const choices = toObjects(sheets.choices);
  const [settingsHead, settingsRow] = sheets.settings;
  const settings = Object.fromEntries(settingsHead.map((h, i) => [h, settingsRow[i]]));
  return { survey, choices, settings, questions: survey.length, choiceCount: choices.length };
}

async function api(path, init = {}) {
  const res = await fetch(`${server}${path}`, { ...init, headers: { ...H, ...(init.headers || {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${path}: HTTP ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

for (const form of forms) {
  const def = definition(form);
  const key = `KOBO_${form.toUpperCase().replace(/-/g, '_')}`;
  if (env[key]) { console.log(`${form}: already created as ${env[key]}; skipped`); continue; }
  const title = def.settings.form_title;
  console.log(`${form}: ${def.questions} questions, ${def.choiceCount} choice rows, title "${title}"`);
  if (!existsSync(root + '.env.local')) throw new Error('.env.local missing');
  const created = await api('/api/v2/assets/', {
    method: 'POST',
    body: JSON.stringify({
      name: title,
      asset_type: 'survey',
      content: { survey: def.survey, choices: def.choices, settings: { form_title: title, form_id: def.settings.form_id, version: def.settings.version, default_language: 'English (en)' } },
    }),
  });
  const uid = created.uid;
  const back = await api(`/api/v2/assets/${uid}/`);
  const gotQ = back.content?.survey?.length ?? 0;
  const gotC = back.content?.choices?.length ?? 0;
  const ok = gotQ === def.survey.length && gotC === def.choices.length;
  console.log(`  created draft ${uid}; read back ${gotQ} questions, ${gotC} choices: ${ok ? 'matches the definition' : 'MISMATCH, not deployed'}`);
  if (!ok) continue;
  appendFileSync(root + '.env.local', `\n${key}=${uid}\n`);
  if (DEPLOY) {
    await api(`/api/v2/assets/${uid}/deployment/`, { method: 'POST', body: JSON.stringify({ active: true }) });
    console.log(`  deployed ${uid}`);
  } else {
    console.log('  not deployed. Run with --deploy to make it live.');
  }
}
