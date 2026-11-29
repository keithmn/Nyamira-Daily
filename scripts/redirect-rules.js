// Old address -> new address (decision #146). One source of truth for the build, the Cloudflare rules and the tests.
//   redirects.json          single old addresses, one by one
//   redirect-patterns.json  families by pattern ([name] is one path segment)
// Every redirect is permanent (301) and one hop: no target is itself an old address.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
export const exact = JSON.parse(readFileSync(here('redirects.json'), 'utf8'));
export const patterns = JSON.parse(readFileSync(here('redirect-patterns.json'), 'utf8')).patterns;

const toRegex = (from) => new RegExp('^' + from.split(/\[(\w+)\]/).map((part, i) => (i % 2 ? `(?<${part}>[^/]+)` : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$');
const compiled = patterns.map((p) => ({ ...p, re: toRegex(p.from) }));

// The address an old one goes to, or null when it is not an old address. Single entries win over patterns.
export function resolveOld(path) {
  if (exact[path]) return exact[path];
  for (const p of compiled) {
    const m = path.match(p.re);
    if (m) return p.to.replace(/\[(\w+)\]/g, (_, k) => m.groups[k]);
  }
  return null;
}

// The redirects Astro builds as pages: every single entry, plus the families Astro can expand from the new page.
export function astroRedirects() {
  const out = { ...exact };
  for (const p of patterns) if (p.kind === 'family') out[p.from] = p.to.endsWith('/') ? p.to.slice(0, -1) : p.to; // Astro looks the page up without the slash
  return out;
}

const cfPath = (s) => s.replace(/\[(\w+)\]/g, ':$1');
const sameTarget = (a, b) => a.toLowerCase() === b.toLowerCase(); // the contracts search is not case-sensitive

// Cloudflare Pages `_redirects` (limits: 2,000 single + 100 pattern rules). Single entries that a pattern already
// gives the same answer for are left out; patterns with a `:name` come after the single entries.
export function cloudflareRules() {
  const lines = [];
  for (const [from, to] of Object.entries(exact)) {
    const hit = compiled.find((p) => p.kind !== 'file' && from.match(p.re));
    if (hit) {
      const m = from.match(hit.re);
      if (sameTarget(hit.to.replace(/\[(\w+)\]/g, (_, k) => m.groups[k]), to)) continue;
    }
    lines.push(`${from} ${to} 301`);
  }
  const single = patterns.filter((p) => !/\[/.test(p.from));
  const dynamic = patterns.filter((p) => /\[/.test(p.from));
  for (const p of single) lines.push(`${p.from} ${p.to} 301`);
  for (const p of dynamic) lines.push(`${cfPath(p.from)} ${cfPath(p.to)} 301`);
  return { lines, singles: lines.length - dynamic.length, dynamic: dynamic.length };
}
