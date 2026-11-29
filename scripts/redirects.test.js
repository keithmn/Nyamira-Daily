// Old addresses (decision #146): every address the site had before the clean-up (scripts/fixtures/old-addresses.txt,
// the 920 built pages of 29 Nov 2026) and every address in redirects.json must still reach a page, in one hop, with
// a permanent (301) rule on the host. The checks on built pages run when dist/ exists (npm run build first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exact, patterns, resolveOld, cloudflareRules } from './redirect-rules.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(root, 'dist');
const built = existsSync(join(DIST, 'sitemap-index.xml'));
const oldAddresses = readFileSync(join(root, 'scripts/fixtures/old-addresses.txt'), 'utf8').split('\n').filter(Boolean);
const pathOf = (u) => u.split(/[?#]/)[0];
const isRedirectPage = (f) => readFileSync(f, 'utf8').includes('http-equiv="refresh"');
const realPage = (p) => { const f = join(DIST, p, 'index.html'); return existsSync(f) && !isRedirectPage(f); };

test('no redirect points at another old address (one hop only)', () => {
  const chains = [];
  for (const [from, to] of Object.entries(exact)) if (resolveOld(pathOf(to)) !== null) chains.push(`${from} -> ${to}`);
  for (const p of patterns) if (p.kind !== 'file' && resolveOld(pathOf(p.to).replace(/\[\w+\]/g, 'x')) !== null) chains.push(`${p.from} -> ${p.to}`);
  assert.deepEqual(chains, []);
});

test('every old address is either unchanged or redirects', () => {
  assert.ok(oldAddresses.length > 900);
  const moved = oldAddresses.filter((p) => resolveOld(p) !== null);
  assert.ok(moved.length > 800, `only ${moved.length} of ${oldAddresses.length} old addresses redirect`);
  for (const [from] of Object.entries(exact)) assert.ok(from.startsWith('/') && from.endsWith('/'), from);
});

test('built: every old address ends on a built page in one hop', { skip: !built && 'no dist/ (run the build first)' }, () => {
  const bad = [];
  for (const p of [...oldAddresses, ...Object.keys(exact)]) {
    const to = resolveOld(p);
    if (to === null) { if (!realPage(p)) bad.push(`${p} is unchanged but not built`); continue; }
    if (!realPage(pathOf(to))) bad.push(`${p} -> ${to} is not a built page`);
    if (!existsSync(join(DIST, p, 'index.html'))) bad.push(`${p} has no redirect page in the build`);
  }
  assert.deepEqual(bad.slice(0, 20), []);
});

test('built: the search index and the sitemap list no old address', { skip: !built && 'no dist/ (run the build first)' }, () => {
  const stale = [];
  const idx = JSON.parse(readFileSync(join(DIST, 'search-index.json'), 'utf8'));
  for (const item of Array.isArray(idx) ? idx : idx.items ?? Object.values(idx)) {
    const href = item?.href ?? item?.url ?? item?.u;
    if (typeof href === 'string' && resolveOld(pathOf(href)) !== null) stale.push(href);
  }
  for (const m of readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8').matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)) if (resolveOld(m[1]) !== null) stale.push(m[1]);
  assert.deepEqual(stale.slice(0, 20), []);
});

// The Cloudflare file: first matching line wins; :name matches one path segment.
function cfResolve(lines, path) {
  for (const line of lines) {
    const [from, to] = line.split(' ');
    const a = from.split('/'), b = path.split('/');
    if (a.length !== b.length) continue;
    const vals = {};
    if (a.every((seg, i) => (seg.startsWith(':') ? b[i] !== '' && ((vals[seg.slice(1)] = b[i]), true) : seg === b[i]))) {
      return to.split('/').map((seg) => seg.replace(/:(\w+)/g, (_, k) => vals[k])).join('/');
    }
  }
  return null;
}

test('Cloudflare rules: permanent, within the host limits, and the same answer as the build', () => {
  const { lines, singles, dynamic } = cloudflareRules();
  assert.ok(singles <= 2000, `${singles} single rules (limit 2000)`);
  assert.ok(dynamic <= 100, `${dynamic} pattern rules (limit 100)`);
  assert.ok(lines.every((l) => l.endsWith(' 301')), 'every rule is a 301');
  const rules = lines.map((l) => l.slice(0, -4));
  const wrong = [];
  for (const p of [...oldAddresses, ...Object.keys(exact)]) {
    const want = resolveOld(p);
    const got = cfResolve(rules, p);
    if (want === null ? got !== null : got === null || got.toLowerCase() !== want.toLowerCase()) wrong.push(`${p}: build says ${want}, Cloudflare says ${got}`);
  }
  assert.deepEqual(wrong.slice(0, 20), []);
  assert.equal(cfResolve(rules, '/explainers/rss.xml'), '/stories/explainers/rss.xml');
});
