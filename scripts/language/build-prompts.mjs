// Turn the English word bank into the prompts.csv the translate-prompt form reads (decision #164).
// Batches of 30 prompts, three parts of 10 (the form's batch and part numbers). Swahili is left blank until a
// Kenyan Swahili editor fills it: the form then shows the English alone, never a machine translation.
//   node scripts/language/build-prompts.mjs            writes data-src/language/prompts.csv
// Upload that file to the translate-prompt project as prompts.csv (docs/KOBO_V3.md).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const lines = readFileSync(root + 'data-src/language/english-bank.csv', 'utf8').trim().split('\n').slice(1);
const seen = new Set();
const items = [];
for (const line of lines) {
  const i = line.indexOf(',');
  const domain = line.slice(0, i).trim();
  const english = line.slice(i + 1).trim();
  if (!english) continue;
  const key = english.toLowerCase();
  if (seen.has(key)) continue; // one prompt per English word
  seen.add(key);
  items.push({ domain, english });
}

const version = new Date().toISOString().slice(0, 10).split('-').join('') + '01';
const head = 'key,prompt_id,batch,part,seq,prompt_en,prompt_sw,domain,bank_version';
const out = items.map((it, n) => {
  const batch = Math.floor(n / 30) + 1;
  const within = n % 30;
  const part = Math.floor(within / 10) + 1;
  const seq = (within % 10) + 1;
  const key = `${batch}-${(part - 1) * 10 + seq}`;
  const id = `guz-prm-${String(n + 1).padStart(6, '0')}`;
  const csv = (s) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return [key, id, batch, part, seq, csv(it.english), '', csv(it.domain), version].join(',');
});
writeFileSync(root + 'data-src/language/prompts.csv', head + '\n' + out.join('\n') + '\n');
const batches = Math.ceil(items.length / 30);
console.log(`${items.length} prompts in ${batches} batches of up to 30 (bank ${version}); Swahili blank`);
