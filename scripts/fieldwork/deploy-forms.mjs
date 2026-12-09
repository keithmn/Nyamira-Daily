// Upload built XLSForms to KoboToolbox as new assets and deploy them (decision #164).
// Dry run by default: lists what would be created. Pass --deploy to create and deploy.
//   node scripts/fieldwork/deploy-forms.mjs free-sentences translate-prompt text-share
//   node scripts/fieldwork/deploy-forms.mjs free-sentences --deploy
// Reads KOBO_TOKEN and KOBO_SERVER from .env.local. Never prints the token. Each form creates a NEW asset; the
// form UIDs are recorded in .env.local under KOBO_<FORM> so later runs can update the same asset.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const env = Object.fromEntries(
  readFileSync(root + '.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()];
  }),
);
const args = process.argv.slice(2);
const DEPLOY = args.includes('--deploy');
const forms = args.filter((a) => !a.startsWith('--'));
if (!forms.length) { console.error('usage: node scripts/fieldwork/deploy-forms.mjs <form> [...] [--deploy]'); process.exit(1); }

const TITLES = {
  'free-sentences': 'Gusii Daily: free sentences in Ekegusii',
  'translate-prompt': 'Gusii Daily: translate a prompt into Ekegusii',
  'text-share': 'Gusii Daily: share a text in Ekegusii',
};
const H = { Authorization: `Token ${env.KOBO_TOKEN}` };
const server = env.KOBO_SERVER.replace(/\/$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function upload(form) {
  const path = `${root}fieldwork/kobo/${form}.xlsx`;
  if (!existsSync(path)) throw new Error(`${path} missing: run node scripts/fieldwork/build-forms.mjs --only ${form}`);
  const body = new FormData();
  body.append('xls_file', new Blob([readFileSync(path)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${form}.xlsx`);
  body.append('name', TITLES[form]);
  const res = await fetch(`${server}/api/v2/imports/`, { method: 'POST', headers: H, body });
  if (!res.ok) throw new Error(`import ${form}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  let job = await res.json();
  for (let i = 0; i < 60 && job.status !== 'complete' && job.status !== 'error'; i++) {
    await sleep(2000);
    job = await (await fetch(`${server}/api/v2/imports/${job.uid}/`, { headers: H })).json();
  }
  if (job.status !== 'complete') throw new Error(`import ${form} ended with ${job.status}: ${JSON.stringify(job.messages ?? job.error ?? '').slice(0, 300)}`);
  return job.messages?.created?.[0]?.uid ?? job.created_asset_uid ?? job.asset_uid ?? null;
}

async function deployAsset(uid) {
  const res = await fetch(`${server}/api/v2/assets/${uid}/deployment/`, {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({ active: true }),
  });
  if (!res.ok) throw new Error(`deploy ${uid}: HTTP ${res.status}`);
  return res.json();
}

for (const form of forms) {
  if (!TITLES[form]) { console.error(`unknown form ${form}`); continue; }
  const key = `KOBO_${form.toUpperCase().replace(/-/g, '_')}`;
  if (env[key]) { console.log(`${form}: already deployed as ${env[key]}, skipped`); continue; }
  if (!DEPLOY) { console.log(`would upload and deploy ${form} as "${TITLES[form]}"`); continue; }
  const uid = await upload(form);
  if (!uid) throw new Error(`${form}: Kobo did not return an asset id`);
  await deployAsset(uid);
  appendFileSync(root + '.env.local', `\n${key}=${uid}\n`);
  console.log(`${form}: deployed as ${uid}; recorded in .env.local as ${key}`);
}
