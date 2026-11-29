// After a build: every internal link in dist/ must reach a built page (decision #146).
//   ND_PREVIEW_BUILD=1 npx astro build && npm run check:links
// A link to a page that does not exist fails the check. A link that still points at an OLD address (a redirect page,
// so the reader is bounced once) is reported as stale and also fails, unless --allow-stale is given.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(root, 'dist');
const allowStale = process.argv.includes('--allow-stale');

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const isRedirectPage = (html) => html.includes('http-equiv="refresh"') && html.length < 1200;

export function checkLinks() {
  if (!existsSync(DIST)) return { problems: ['No build found: run the build first'], stale: [], pages: 0 };
  const files = walk(DIST).filter((f) => f.endsWith('.html'));
  const redirectPages = new Set();
  const pageOf = (p) => {
    const dir = join(DIST, p);
    if (p.endsWith('/') && existsSync(join(dir, 'index.html'))) return join(dir, 'index.html');
    if (!p.endsWith('/') && existsSync(dir) && statSync(dir).isFile()) return dir;
    if (!p.endsWith('/') && existsSync(join(dir, 'index.html'))) return join(dir, 'index.html');
    return null;
  };
  const problems = new Set();
  const stale = new Map();
  let links = 0;
  for (const f of files) {
    const html = readFileSync(f, 'utf8');
    const where = f.replace(DIST, '').replace(/\\/g, '/').replace(/index\.html$/, '');
    if (isRedirectPage(html)) { redirectPages.add(where); continue; }
    for (const m of html.matchAll(/(?:href|src|action)="(\/[^"#?]*)/g)) {
      const p = decodeURI(m[1]);
      if (p.startsWith('//') || p.startsWith('/api/')) continue; // /api/ is served by Pages Functions, not built here
      links++;
      const target = pageOf(p);
      if (!target) { problems.add(`${where} links to ${p}, which is not built`); continue; }
      if (target.endsWith('.html') && isRedirectPage(readFileSync(target, 'utf8'))) {
        if (!stale.has(p)) stale.set(p, new Set());
        stale.get(p).add(where);
      }
    }
  }
  return { problems: [...problems], stale: [...stale].map(([p, from]) => `${p} (a redirect) is linked from ${from.size > (files.length - redirectPages.size) / 2 ? `${from.size} pages (site header, footer or menu)` : [...from].slice(0, 3).join(', ') + (from.size > 3 ? ` and ${from.size - 3} more` : '')}`), pages: files.length - redirectPages.size, links };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = checkLinks();
  console.log(`check-links: ${r.pages} pages, ${r.links} internal links checked.`);
  for (const p of r.problems) console.log(`BROKEN  ${p}`);
  for (const p of r.stale) console.log(`STALE   ${p}`);
  const fail = r.problems.length || (!allowStale && r.stale.length);
  console.log(fail ? `check-links: FAILED (${r.problems.length} broken, ${r.stale.length} stale)` : `check-links: ok${r.stale.length ? ` (${r.stale.length} stale links allowed)` : ''}`);
  process.exit(fail ? 1 : 0);
}
