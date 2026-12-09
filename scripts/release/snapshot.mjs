// Versioned snapshot of the public open-data files (decision #140). Copies public/files and the data-src gap report
// into releases/<date>/ with a sha256 manifest, so a published number can always be cited by release.
//   node scripts/release/snapshot.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const date = new Date().toISOString().slice(0, 10);
const dest = `${root}releases/${date}/`;
mkdirSync(dest, { recursive: true });
const sources = existsSync(root + 'public/files') ? readdirSync(root + 'public/files').filter((f) => f.endsWith('.csv')).map((f) => root + 'public/files/' + f) : [];
if (existsSync(root + 'data-src/gaps.json')) sources.push(root + 'data-src/gaps.json');
const manifest = sources.map((src) => {
  const name = src.split('/').pop();
  copyFileSync(src, dest + name);
  return { file: name, sha256: createHash('sha256').update(readFileSync(src)).digest('hex') };
});
writeFileSync(dest + 'MANIFEST.json', JSON.stringify({ release: date, files: manifest }, null, 1) + '\n');
console.log(`release ${date}: ${manifest.length} files -> releases/${date}/`);
