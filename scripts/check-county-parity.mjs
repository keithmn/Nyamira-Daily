// County-parity check (decision #162): outside county-specific paths, a page's title, h1 and meta description must not
// name Nyamira alone. A field that mentions Nyamira and not Kisii is a violation, unless the page's path is explicitly
// county-specific (it lives under /counties/nyamira/ or /counties/kisii/, is a per-place, per-ward or money-department
// page, or is listed in COUNTY_SPECIFIC below because its data exists for one county only).
// Existing violations are in scripts/county-parity-baseline.json; only NEW ones fail. Drive the baseline to zero.
//   node scripts/check-county-parity.mjs                  check src/pages (static title, h1 and description text)
//   node scripts/check-county-parity.mjs --dist           check every built page in dist/ (title, h1, meta description)
//   node scripts/check-county-parity.mjs --list           also print each page that is still a violation
//   node scripts/check-county-parity.mjs --update-baseline   rewrite the baseline for the chosen mode (only to LOWER it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = path.join(root, 'scripts/county-parity-baseline.json');

// Route prefixes whose pages are county-specific by path or by data. Keep this list short and honest.
const COUNTY_SPECIFIC = [
  '/counties/nyamira/', '/counties/kisii/', // the county trees (budget simulator, contracts, NG-CDF, tea and milk live here)
  '/counties/places/', '/counties/wards/', // per-place and per-ward pages (the /counties/wards/ index is still checked)
  '/counties/money/', // money-department family (the Kisii and Nyamira money pages; the index is still checked)
];
const CHECKED_INDEXES = new Set(['/counties/wards/', '/counties/money/']);

const mentionsNyamira = (t) => /nyamira/i.test(t || '');
const mentionsKisii = (t) => /kisii/i.test(t || '');
const exempt = (route) => COUNTY_SPECIFIC.some((p) => route.startsWith(p)) && !CHECKED_INDEXES.has(route);

function walk(dir, test) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, test));
    else if (test(e.name)) out.push(p);
  }
  return out;
}
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const stripTags = (s) => decode(s.replace(/<[^>]*>/g, ' '));

// Source mode: static text of title="" and description="" on <Base> and title="" on <PageHead>, plus literal <h1> text.
function sourceFields(raw) {
  const body = raw.replace(/^---[\s\S]*?\n---/, '');
  const fields = [];
  const attr = (tag, name, label) => {
    for (const m of body.matchAll(new RegExp(`<${tag}\\b[^>]*?\\b${name}=(?:"([^"]*)"|\\{\`([^\`]*)\`\\}|\\{'([^']*)'\\})`, 'g'))) {
      const text = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, ' ');
      fields.push({ field: label, text: decode(text) });
    }
  };
  attr('Base', 'title', 'title');
  attr('Base', 'description', 'description');
  attr('PageHead', 'title', 'h1');
  for (const m of body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)) fields.push({ field: 'h1', text: stripTags(m[1].replace(/\{[^}]*\}/g, ' ')) });
  return fields;
}
function routeOfSource(file) {
  let r = path.relative(path.join(root, 'src/pages'), file).split(path.sep).join('/').replace(/\.astro$/, '');
  r = r.replace(/(^|\/)index$/, '$1');
  return '/' + r + (r && !r.endsWith('/') ? '/' : '');
}

// Dist mode: <title>, first <h1> and meta description of each built page.
function distFields(html) {
  const t = html.match(/<title>([\s\S]*?)<\/title>/i);
  const h = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const d = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || html.match(/<meta\s+content="([^"]*)"\s+name="description"/i);
  return [
    ...(t ? [{ field: 'title', text: stripTags(t[1]) }] : []),
    ...(h ? [{ field: 'h1', text: stripTags(h[1]) }] : []),
    ...(d ? [{ field: 'description', text: decode(d[1]) }] : []),
  ];
}

const args = process.argv.slice(2);
const dist = args.includes('--dist');
const mode = dist ? 'dist' : 'source';
const items = []; // { route, fields }
if (dist) {
  const dir = path.join(root, 'dist');
  const files = walk(dir, (n) => n === 'index.html');
  if (!files.length) { console.log('check-county-parity: no dist/ found, nothing to scan (run the build first).'); process.exit(0); }
  for (const f of files) {
    let route = '/' + path.relative(dir, path.dirname(f)).split(path.sep).join('/');
    route = route === '/.' || route === '/' ? '/' : route + '/';
    const html = fs.readFileSync(f, 'utf8');
    if (/http-equiv="refresh"/i.test(html)) continue; // a redirect stub, not a page
    items.push({ route, fields: distFields(html) });
  }
} else {
  for (const f of walk(path.join(root, 'src/pages'), (n) => n.endsWith('.astro') && !n.startsWith('_'))) {
    if (/\[[^\]]+\]/.test(f)) continue; // dynamic routes are per-place, per-ward, per-department or content: checked in --dist
    items.push({ route: routeOfSource(f), fields: sourceFields(fs.readFileSync(f, 'utf8')) });
  }
}

const found = {}; // route -> [fields]
for (const { route, fields } of items) {
  if (exempt(route) || route === '/404/') continue;
  const bad = [...new Set(fields.filter((f) => mentionsNyamira(f.text) && !mentionsKisii(f.text)).map((f) => f.field))];
  if (bad.length) found[route] = bad.sort();
}
const total = Object.values(found).reduce((n, a) => n + a.length, 0);

const baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : {};
if (args.includes('--update-baseline')) {
  baseline[mode] = { total, pages: found };
  baseline._about = 'Pages whose title, h1 or meta description name Nyamira and not Kisii, outside county-specific paths (decision #162). The check fails only for a page or field NOT recorded here. Drive to zero; regenerate with --update-baseline after fixing (never to hide new ones).';
  fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 1) + '\n');
  console.log(`check-county-parity: baseline (${mode}) written: ${total} violations on ${Object.keys(found).length} pages.`);
  process.exit(0);
}
const base = baseline[mode]?.pages || {};
const fresh = [];
for (const [route, fieldsBad] of Object.entries(found)) for (const f of fieldsBad) if (!(base[route] || []).includes(f)) fresh.push({ route, field: f });
const was = baseline[mode]?.total ?? 0;
console.log(`check-county-parity (${mode}): ${total} violations on ${Object.keys(found).length} pages now; baseline ${was}${total < was ? ` (down ${was - total}: run --update-baseline to lock it in)` : ''}. Drive the baseline to zero.`);
if (args.includes('--list')) for (const [r, f] of Object.entries(found)) console.log(`  ${r}  [${f.join(', ')}]`);
if (fresh.length) {
  console.error(`\n${fresh.length} NEW county-parity violation(s): the title, h1 or description names Nyamira and not Kisii.`);
  for (const v of fresh) console.error(`  ${v.route}  [${v.field}]`);
  console.error("Name both counties, make the text county-neutral, or (only if the page holds one county's data) put it under /counties/nyamira/ or /counties/kisii/.");
  process.exit(1);
}
