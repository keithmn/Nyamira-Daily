#!/usr/bin/env node
// Episode data sheet for the video editor: data-sheet.csv, needs-source.csv, sources.md and checks.txt
// for one scope, written to a folder OUTSIDE the repo. See docs/EPISODE_SHEETS.md.
//   node scripts/db/episode-sheet.mjs --topic budget --ward township
//   node scripts/db/episode-sheet.mjs --topic ngcdf --constituency "Bonchari" --fy 2024/25
//   node scripts/db/episode-sheet.mjs --topic budget --county nyamira --fy 2025/26
//   node scripts/db/episode-sheet.mjs --topic budget-vs-ground --ward manga
//   node scripts/db/episode-sheet.mjs ... --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local   (read Neon)
// Options: --county kisii|nyamira, --constituency NAME|CODE, --ward SLUG, --fy YYYY/YY,
//   --topic budget|ngcdf|contracts|audit|facilities|roads|budget-vs-ground, --slug NAME, --out FOLDER.
// Without --production the rows come from the site's own JSON (src/data), so it works offline.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDatabaseUrl, connectPg, loadEnvFile, parseFlags, pickDatabaseUrl } from './lib/connection.mjs';
import { readSiteData, repoRoot } from './lib/read-data.mjs';
import { buildRows } from './lib/map.mjs';
import { readTables } from './lib/db.mjs';
import { buildEpisodeSheet, checkOutDir, checksText, NEEDS_SOURCE_COLUMNS, SHEET_COLUMNS, sourcesMarkdown, toCsv } from './lib/episode.mjs';

const argv = process.argv.slice(2);
const flags = parseFlags(argv);

export function defaultOutDir(slug, home = os.homedir()) {
  return path.join(home, 'GusiiData', 'episodes', slug);
}

/** Writes the four files; returns their paths. */
export function writeEpisodeFiles(result, outDir, { sourceMode = 'site JSON', generatedAt } = {}) {
  const dir = checkOutDir(outDir, repoRoot);
  fs.mkdirSync(dir, { recursive: true });
  const files = {
    sheet: path.join(dir, 'data-sheet.csv'),
    needsSource: path.join(dir, 'needs-source.csv'),
    sources: path.join(dir, 'sources.md'),
    checks: path.join(dir, 'checks.txt'),
  };
  fs.writeFileSync(files.sheet, toCsv(result.rows, SHEET_COLUMNS));
  fs.writeFileSync(files.needsSource, toCsv(result.needsSource, NEEDS_SOURCE_COLUMNS));
  fs.writeFileSync(files.sources, sourcesMarkdown(result));
  fs.writeFileSync(files.checks, checksText(result, { sourceMode, generatedAt }));
  return files;
}

async function loadTablesFor() {
  if (!flags.has('--production')) {
    const siteData = readSiteData();
    return { tables: JSON.parse(JSON.stringify(buildRows(siteData).tables)), siteData, sourceMode: 'the site JSON (src/data), no database' };
  }
  const envFile = flags.value('--env-file');
  if (envFile) console.log(`Read ${loadEnvFile(envFile, { repoRoot }).join(', ') || 'no new variables'} from --env-file (values not shown).`);
  const { url, name } = pickDatabaseUrl(process.env, { unpooled: false });
  const info = checkDatabaseUrl(url, { production: true });
  console.log(`Reading ${info.host}/${info.database} (from ${name}); nothing is written to the database.`);
  const db = await connectPg(url);
  try {
    const tables = await readTables(db);
    let siteData = null;
    try { siteData = readSiteData(); } catch { /* checks against the site files are skipped */ }
    return { tables, siteData, sourceMode: `the civic database (${info.host})` };
  } finally {
    await db.close();
  }
}

async function main() {
  const opts = {
    topic: flags.value('--topic') ?? 'budget', county: flags.value('--county'), constituency: flags.value('--constituency'),
    ward: flags.value('--ward'), fy: flags.value('--fy'), slug: flags.value('--slug') ?? undefined,
  };
  const { tables, siteData, sourceMode } = await loadTablesFor();
  const result = buildEpisodeSheet(tables, opts, { siteData });
  const outDir = flags.value('--out') ?? defaultOutDir(result.scope.slug);
  const files = writeEpisodeFiles(result, outDir, { sourceMode });
  const mismatches = result.checks.filter((c) => c.startsWith('MISMATCH')).length;
  console.log(`Episode sheet ${result.scope.slug}: ${result.rows.filter((r) => !r.id.startsWith('warning:')).length} rows, ${result.needsSource.length} need a source, ${result.sources.length} documents, ${mismatches} mismatch(es).`);
  for (const f of Object.values(files)) console.log(`  ${f}`);
  if (result.scope.twoCounty) console.log('  Two counties: listed separately, no totals (add --county for totals).');
  if (mismatches) process.exitCode = 3;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`episode-sheet: ${e.message}`);
    process.exit(1);
  });
}
