#!/usr/bin/env node
// Loads the site's public civic data (src/data) into the civic database. Idempotent: rows are
// upserted by their stable ids, and rows from the same files that are no longer there are removed.
//   node scripts/db/load.mjs --dry-run         build and check every row, print counts, no connection
//   node scripts/db/load.mjs --production      write to the hosted database in DATABASE_URL
//   node scripts/db/load.mjs --check --production   compare database counts with the files, no writes
// The URL comes only from the DATABASE_URL environment variable, or a dotenv file outside the repo
// given with --env-file PATH (values are never printed). See docs/CIVIC_DB.md.
import { checkDatabaseUrl, connectPg, loadEnvFile, parseFlags, pickDatabaseUrl } from './lib/connection.mjs';
import { readSiteData, repoRoot, SKIPPED_FILES } from './lib/read-data.mjs';
import { buildRows, countRows } from './lib/map.mjs';
import { countTables, loadTables } from './lib/db.mjs';

const flags = parseFlags(process.argv.slice(2));

function printCounts(title, counts, other) {
  console.log(title);
  for (const [t, n] of Object.entries(counts)) {
    const extra = other ? `  (database: ${other[t]}${other[t] === n ? '' : '  MISMATCH'})` : '';
    console.log(`  ${t.padEnd(28)} ${String(n).padStart(6)}${extra}`);
  }
}

async function main() {
  const { tables, warnings } = buildRows(readSiteData());
  const counts = countRows(tables);
  for (const w of warnings) console.warn(`warning: ${w}`);
  console.log('Not loaded, by rule:');
  for (const [what, why] of SKIPPED_FILES) console.log(`  - ${what}: ${why}`);

  if (flags.has('--dry-run')) {
    printCounts('Rows built and checked (dry run, no connection):', counts);
    return;
  }

  const envFile = flags.value('--env-file');
  if (envFile) console.log(`Read ${loadEnvFile(envFile, { repoRoot }).join(', ') || 'no new variables'} from --env-file (values not shown).`);
  const { url, name } = pickDatabaseUrl(process.env, { unpooled: false });
  const info = checkDatabaseUrl(url, { production: flags.has('--production') });
  console.log(`Connecting to ${info.host}/${info.database} (from ${name})`);
  const db = await connectPg(url);
  try {
    if (flags.has('--check')) {
      const inDb = await countTables(db);
      printCounts('Rows in the files compared with the database:', counts, inDb);
      if (Object.keys(counts).some((t) => counts[t] !== inDb[t])) process.exitCode = 2;
      return;
    }
    const summary = await loadTables(db, tables);
    const inDb = await countTables(db);
    console.log('Loaded:');
    for (const [t, s] of Object.entries(summary)) console.log(`  ${t.padEnd(28)} ${String(s.upserted).padStart(6)} upserted, ${s.removed} removed, ${inDb[t]} in database`);
  } finally {
    await db.close();
  }
}

main().catch((e) => {
  console.error(`load: ${e.message}`);
  process.exit(1);
});
