// Copy check (decision #144): scans user copy for banned or drifting terms from src/data/vocabulary.json.
// Default: source (src/pages, components, layouts, content, nav.js, config.js). --dist: built HTML in dist/.
// Existing violations are recorded in scripts/vocabulary-baseline.json; only NEW violations fail.
//   node scripts/check-vocabulary.mjs                  check source against the baseline
//   node scripts/check-vocabulary.mjs --dist           check dist/ against the dist baseline
//   node scripts/check-vocabulary.mjs --update-baseline   rewrite the baseline (only to LOWER it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vocab = JSON.parse(fs.readFileSync(path.join(root, 'src/data/vocabulary.json'), 'utf8'));
const baselinePath = path.join(root, 'scripts/vocabulary-baseline.json');
const rules = vocab.checks.map((c) => ({ ...c, re: new RegExp(c.pattern, c.flags + 'g') }));

function walk(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, exts));
    else if (exts.some((x) => e.name.endsWith(x)) && !/\.test\.(js|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

// Keep readable copy: drop code, scripts, styles, comments and tag syntax; keep alt/title/aria-label/placeholder text.
function copyText(file, raw) {
  let s = raw;
  if (file.endsWith('.astro')) s = s.replace(/^---[\s\S]*?\n---/, '');
  if (file.endsWith('.html') || file.endsWith('.astro')) {
    s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ').replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ');
    s = s.replace(/<[^>]*>/g, (tag) => [...tag.matchAll(/\b(?:alt|title|aria-label|placeholder)="([^"]*)"/g)].map((m) => ' ' + m[1] + ' ').join('') + ' ');
  } else if (file.endsWith('.js')) {
    s = s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
  }
  return s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ');
}

function scan(files) {
  const found = {}; // file -> { ruleId: count }
  const samples = {};
  for (const f of files) {
    const rel = path.relative(root, f).split(path.sep).join('/');
    const text = copyText(f, fs.readFileSync(f, 'utf8'));
    for (const r of rules) {
      r.re.lastIndex = 0;
      const ms = [...text.matchAll(r.re)];
      if (!ms.length) continue;
      (found[rel] ||= {})[r.id] = ms.length;
      (samples[`${rel}|${r.id}`] = ms.slice(0, 2).map((m) => text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).trim()));
    }
  }
  return { found, samples };
}

const total = (found) => Object.values(found).reduce((n, o) => n + Object.values(o).reduce((a, b) => a + b, 0), 0);

const args = process.argv.slice(2);
const dist = args.includes('--dist');
const mode = dist ? 'dist' : 'source';
let files;
if (dist) {
  files = walk(path.join(root, 'dist'), ['.html']);
  if (!files.length) { console.log('check-vocabulary: no dist/ found, nothing to scan (run the build first).'); process.exit(0); }
} else {
  files = [
    ...walk(path.join(root, 'src/pages'), ['.astro']), ...walk(path.join(root, 'src/components'), ['.astro']),
    ...walk(path.join(root, 'src/layouts'), ['.astro']), ...walk(path.join(root, 'src/content'), ['.md', '.mdx']),
    path.join(root, 'src/nav.js'), path.join(root, 'src/config.js'),
  ].filter((f) => fs.existsSync(f));
}

const { found, samples } = scan(files);
const baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : {};

if (args.includes('--update-baseline')) {
  baseline[mode] = { total: total(found), files: found };
  baseline._about = 'Vocabulary violations that existed when the check was added (decision #144). The check fails only when a file has MORE of a rule than recorded here. Drive to zero; regenerate with --update-baseline after fixing (never to hide new ones).';
  fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 1) + '\n');
  console.log(`check-vocabulary: baseline (${mode}) written: ${total(found)} violations in ${Object.keys(found).length} files.`);
  process.exit(0);
}

if (dist && !baseline.dist) {
  // The built pages repeat shared nav and footer copy on every page, so dist is reported, not gated: fix the source and watch these fall.
  const perRule = {};
  for (const byRule of Object.values(found)) for (const [id, n] of Object.entries(byRule)) perRule[id] = (perRule[id] || 0) + n;
  console.log(`check-vocabulary (dist): ${total(found)} occurrences in ${Object.keys(found).length} built pages (not gated).`);
  console.log(Object.entries(perRule).map(([id, n]) => `  ${id}: ${n}`).join('\n'));
  process.exit(0);
}
const base = baseline[mode]?.files || {};
const fresh = [];
for (const [file, byRule] of Object.entries(found)) {
  for (const [id, n] of Object.entries(byRule)) {
    const allowed = base[file]?.[id] || 0;
    if (n > allowed) fresh.push({ file, id, n, allowed, sample: samples[`${file}|${id}`] });
  }
}
const now = total(found);
const was = baseline[mode]?.total ?? 0;
console.log(`check-vocabulary (${mode}): ${now} violations now; baseline ${was}${now < was ? ` (down ${was - now}: run --update-baseline to lock it in)` : ''}. Drive the baseline to zero.`);
if (fresh.length) {
  console.error(`\n${fresh.length} NEW vocabulary violation(s):`);
  for (const v of fresh) {
    const rule = vocab.checks.find((c) => c.id === v.id);
    console.error(`  ${v.file}  [${v.id}] ${v.n} found, ${v.allowed} allowed: ${rule.message}`);
    for (const s of v.sample || []) console.error(`      ...${s}...`);
  }
  process.exit(1);
}
