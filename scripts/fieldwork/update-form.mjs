// Update an existing KoboToolbox form from its CSV source and redeploy it (decision #166).
// Refuses if the form already has submissions, so field data is never changed under a live form.
//   node scripts/fieldwork/update-form.mjs free-sentences            # check only
//   node scripts/fieldwork/update-form.mjs free-sentences --deploy   # update and redeploy
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildForm } from './build-forms.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const env = Object.fromEntries(readFileSync(root + '.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
const form = process.argv[2];
const DEPLOY = process.argv.includes('--deploy');
const key = `KOBO_${form.toUpperCase().replace(/-/g, '_')}`;
const uid = env[key];
if (!uid) throw new Error(`${key} not in .env.local`);
const server = env.KOBO_SERVER.replace(/\/$/, '');
const H = { Authorization: `Token ${env.KOBO_TOKEN}`, 'Content-Type': 'application/json', Accept: 'application/json' };
const api = async (p, init = {}) => {
  const res = await fetch(`${server}${p}`, { ...init, headers: { ...H, ...(init.headers || {}) } });
  const t = await res.text(); if (!res.ok) throw new Error(`${p}: HTTP ${res.status} ${t.slice(0, 200)}`); return t ? JSON.parse(t) : {};
};
const subs = await api(`/api/v2/assets/${uid}/data/?format=json&limit=1`);
if (subs.count > 0) throw new Error(`${form} has ${subs.count} submissions; refusing to change it`);
const { sheets } = buildForm(form);
const toObjects = (rows) => { const [h, ...b] = rows; return b.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]).filter(([, v]) => v !== undefined && v !== ''))); };
const survey = toObjects(sheets.survey), choices = toObjects(sheets.choices);
const [sh, sr] = sheets.settings; const settings = Object.fromEntries(sh.map((k, i) => [k, sr[i]]));
console.log(`${form}: ${survey.length} questions, ${choices.length} choice rows, submissions ${subs.count}`);
if (!DEPLOY) { console.log('check only. Run with --deploy to update and redeploy.'); process.exit(0); }
await api(`/api/v2/assets/${uid}/`, { method: 'PATCH', body: JSON.stringify({ content: { survey, choices, settings: { form_title: settings.form_title, form_id: settings.form_id, version: settings.version, default_language: 'English (en)' } } }) });
const back = await api(`/api/v2/assets/${uid}/`);
console.log(`read back ${back.content?.survey?.length} questions, ${back.content?.choices?.length} choices`);
const cur = await api(`/api/v2/assets/${uid}/`);
await api(`/api/v2/assets/${uid}/deployment/`, { method: 'PATCH', body: JSON.stringify({ active: true, version_id: cur.version_id }) });
console.log(`redeployed ${uid}`);
