#!/usr/bin/env node
// Applies db/migrations/*.sql in order to the database in DATABASE_URL (see docs/CIVIC_DB.md).
//   node scripts/db/migrate.mjs --dry-run              list migrations, no connection
//   node scripts/db/migrate.mjs --production --env-file PATH   apply to the hosted database
//   (uses DATABASE_URL_UNPOOLED when set: DDL and CREATE EXTENSION need a direct connection)
//   node scripts/db/migrate.mjs --production --with-vector   also apply db/migrations-optional
import { checkDatabaseUrl, connectPg, loadEnvFile, parseFlags, pickDatabaseUrl } from './lib/connection.mjs';
import { listMigrations, migrate } from './lib/db.mjs';
import { repoRoot } from './lib/read-data.mjs';

const flags = parseFlags(process.argv.slice(2));
const withVector = flags.has('--with-vector');

async function main() {
  if (flags.has('--dry-run')) {
    for (const m of listMigrations({ withVector })) console.log(`${m.name}  ${m.sha256.slice(0, 12)}`);
    console.log('Dry run: no connection made.');
    return;
  }
  const envFile = flags.value('--env-file');
  if (envFile) console.log(`Read ${loadEnvFile(envFile, { repoRoot }).join(', ') || 'no new variables'} from --env-file (values not shown).`);
  const { url, name } = pickDatabaseUrl(process.env, { unpooled: true });
  const info = checkDatabaseUrl(url, { production: flags.has('--production') });
  console.log(`Connecting to ${info.host}/${info.database} (from ${name})`);
  const db = await connectPg(url);
  try {
    const applied = await migrate(db, { withVector, log: (m) => console.log(m) });
    console.log(applied.length ? `Applied ${applied.length} migration(s).` : 'Nothing to apply; the schema is up to date.');
  } finally {
    await db.close();
  }
}

main().catch((e) => {
  console.error(`migrate: ${e.message}`);
  process.exit(1);
});
