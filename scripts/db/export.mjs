#!/usr/bin/env node
// Writes the site's JSON shapes back out of the civic database, so the static site can later be
// built from it. Places are read through the public_place view (location precision enforced).
// Output goes to dist-db-export/ (ignored by Git) with the same paths as src/data; compare, then
// copy across by hand. It never writes into src/data.
//   node scripts/db/export.mjs --production [--out dist-db-export]
//   node scripts/db/export.mjs --from-files   rebuild from src/data without a database (a check of the mapping)
import fs from 'node:fs';
import path from 'node:path';
import { checkDatabaseUrl, connectPg, loadEnvFile, parseFlags, pickDatabaseUrl } from './lib/connection.mjs';
import { readJson, readSiteData, repoRoot } from './lib/read-data.mjs';
import { buildRows } from './lib/map.mjs';
import { readTables } from './lib/db.mjs';
import { exportShapes } from './lib/shapes.mjs';

const flags = parseFlags(process.argv.slice(2));

function writeExports(exports, outDir, root = repoRoot) {
  const written = [];
  for (const e of exports) {
    let value = e.value;
    if (e.part) value = { ...readJson(e.file, root), [e.part]: e.value };
    const dest = path.join(outDir, e.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, `${JSON.stringify(value, null, 2)}\n`);
    written.push({ file: dest, rows: e.value.length });
  }
  return written;
}

async function main() {
  const outDir = path.resolve(repoRoot, flags.value('--out') ?? 'dist-db-export');
  if (outDir === path.join(repoRoot, 'src', 'data') || outDir.startsWith(path.join(repoRoot, 'src') + path.sep)) {
    throw new Error('Refusing to write into src/. Export to a separate folder and compare first.');
  }
  let tables;
  if (flags.has('--from-files')) {
    tables = JSON.parse(JSON.stringify(buildRows(readSiteData()).tables));
  } else {
    const envFile = flags.value('--env-file');
    if (envFile) console.log(`Read ${loadEnvFile(envFile, { repoRoot }).join(', ') || 'no new variables'} from --env-file (values not shown).`);
    const { url, name } = pickDatabaseUrl(process.env, { unpooled: false });
    const info = checkDatabaseUrl(url, { production: flags.has('--production') });
    console.log(`Connecting to ${info.host}/${info.database} (from ${name})`);
    const db = await connectPg(url);
    try {
      tables = await readTables(db);
    } finally {
      await db.close();
    }
  }
  for (const w of writeExports(exportShapes(tables), outDir)) console.log(`  ${path.relative(repoRoot, w.file)}  ${w.rows} rows`);
}

main().catch((e) => {
  console.error(`export: ${e.message}`);
  process.exit(1);
});
