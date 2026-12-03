// Copy a dictionary file made by `gusii-ai seed publish-dictionary` (AI repo, docs/DICTIONARY.md) into
// src/data/dictionary.json, after the strict check in src/lib/dictionary.js. Dry run by default.
//
//   node scripts/knowledge/import-dictionary.mjs PATH/dictionary.json            # check and report; change nothing
//   node scripts/knowledge/import-dictionary.mjs PATH/dictionary.json --write    # check, then replace src/data/dictionary.json
//
// It prints counts only, never a word. A file that fails the check is refused whole: nothing is written.
// Owner steps: docs/DICTIONARY_PAGES.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateDictionary } from '../../src/lib/dictionary.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const TARGET = path.join(root, 'src', 'data', 'dictionary.json');

/** Read and check a dictionary file. Returns { doc, errors }. */
export function checkFile(file) {
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch (err) {
    return { doc: null, errors: [`cannot read the file as JSON (${err.code ?? err.name})`] };
  }
  return { doc, errors: validateDictionary(doc) };
}

/** The import, as a function the tests can call. Returns { code, lines }. */
export function run(argv, { target = TARGET } = {}) {
  const args = argv.filter((a) => !a.startsWith('--'));
  const write = argv.includes('--write');
  const unknown = argv.filter((a) => a.startsWith('--') && a !== '--write');
  if (unknown.length || args.length !== 1) {
    return { code: 2, lines: ['usage: node scripts/knowledge/import-dictionary.mjs PATH/dictionary.json [--write]'] };
  }
  const src = path.resolve(args[0]);
  if (!fs.existsSync(src)) return { code: 1, lines: ['REFUSED: the file does not exist'] };
  if (path.resolve(src) === path.resolve(target)) return { code: 1, lines: ['REFUSED: give the file from publish-dictionary, not the site copy'] };
  const { doc, errors } = checkFile(src);
  if (errors.length) {
    return { code: 1, lines: [`REFUSED: ${errors.length} problem(s); nothing written`, ...errors.slice(0, 20).map((e) => `  ${e}`)] };
  }
  const entries = doc.entries.length;
  const examples = doc.entries.reduce((n, e) => n + e.examples.length, 0);
  const before = fs.existsSync(target) ? (JSON.parse(fs.readFileSync(target, 'utf8')).entries ?? []).length : 0;
  const lines = [`checked: ${entries} entries, ${examples} example sentences (the site has ${before} now)`];
  if (!write) return { code: 0, lines: [...lines, 'dry run: nothing written (add --write to replace src/data/dictionary.json)'] };
  const out = { version: doc.version, generatedAt: doc.generatedAt, ...(doc.licence ? { licence: doc.licence } : {}), entries: doc.entries };
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(out, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, target);
  return { code: 0, lines: [...lines, 'written: src/data/dictionary.json (run npm test, then commit and push)'] };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { code, lines } = run(process.argv.slice(2));
  for (const l of lines) (code ? console.error : console.log)(l);
  process.exit(code);
}
