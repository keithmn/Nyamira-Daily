// Submission counts for every Kobo form in .env.local (decision #140). Prints counts only; no submission content.
//   node scripts/monitor/kobo-counts.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const env = Object.fromEntries(readFileSync(root + '.env.local', 'utf8').split('\n').filter((l) => /^KOBO_[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
const server = env.KOBO_SERVER.replace(/\/$/, '');
for (const [key, uid] of Object.entries(env)) {
  if (key === 'KOBO_TOKEN' || key === 'KOBO_SERVER') continue;
  const res = await fetch(`${server}/api/v2/assets/${uid}/data/?format=json&limit=1`, { headers: { Authorization: `Token ${env.KOBO_TOKEN}` } });
  const count = res.ok ? (await res.json()).count : `error ${res.status}`;
  console.log(`${key.padEnd(24)} ${count}`);
}
