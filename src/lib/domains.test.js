import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { domains, layers, byId, domainFor, domainOfCollection, domainOfDataFile, collectionDomains, dataFileDomains, pagePrefixes, nav } from './domains.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function walk(dir, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}

test('seven domains and four layers, each with route and data control', () => {
  assert.equal(domains.length, 7);
  assert.deepEqual(layers.map((l) => l.id), ['stories', 'contribute', 'trust', 'calendar']);
  for (const d of [...domains, ...layers]) {
    assert.ok(d.label && d.kicker && d.review && d.dataControl, d.id);
  }
});

test('every content collection has a domain', () => {
  const src = fs.readFileSync(path.join(root, 'src/content.config.ts'), 'utf8');
  const names = [...src.matchAll(/loader:\s*md\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(names.length >= 15, 'found collections');
  const missing = names.filter((n) => !byId[domainOfCollection(n)]);
  assert.deepEqual(missing, [], `collections with no domain in src/lib/domains.js: ${missing}`);
  assert.equal(domainOfCollection('oralHistory'), 'people-culture');
  assert.equal(domainOfCollection('alerts'), 'environment');
  for (const k of Object.keys(collectionDomains)) assert.ok(names.includes(k), `registry names unknown collection ${k}`);
});

test('every data file has a domain', () => {
  const files = walk(path.join(root, 'src/data')).filter((f) => !/\.test\.(js|mjs)$/.test(f) && /\.(json|js|mjs)$/.test(f));
  assert.ok(files.length > 30);
  const missing = files.filter((f) => !byId[domainOfDataFile(f)]);
  assert.deepEqual(missing, [], `data files with no domain in src/lib/domains.js: ${missing}`);
  assert.equal(domainOfDataFile('ngcdf.json'), 'money');
  assert.equal(domainOfDataFile('living/prices.json'), 'economy');
  assert.equal(domainOfDataFile('counties/kisii/money.json'), 'governance');
  for (const k of Object.keys(dataFileDomains)) {
    const hit = files.some((f) => f.replace(/\.(json|js|mjs)$/, '') === k || f.startsWith(k + '/'));
    assert.ok(hit, `registry names unknown data file ${k}`);
  }
});

test('every page path has a domain or layer', () => {
  const files = walk(path.join(root, 'src/pages'));
  const missing = files.filter((f) => !byId[domainFor('/' + f)]);
  assert.deepEqual(missing, [], `pages with no domain in src/lib/domains.js: ${missing}`);
  const dirs = new Set(files.filter((f) => f.includes('/')).map((f) => f.split('/')[0]));
  const strays = [...dirs].filter((d) => !byId[domainFor('/' + d + '/')]);
  assert.deepEqual(strays, []);
  for (const k of Object.keys(pagePrefixes)) assert.ok(byId[pagePrefixes[k]], k);
});

test('domainFor follows the longest prefix and the brief', () => {
  assert.equal(domainFor('/'), 'site');
  assert.equal(domainFor('/counties/nyamira/money/2025-26/departments/health/'), 'money');
  assert.equal(domainFor('/counties/nyamira/economy/farming/'), 'economy');
  assert.equal(domainFor('/counties/nyamira/economy/'), 'economy');
  assert.equal(domainFor('/gusii/language/words/'), 'language');
  assert.equal(domainFor('/alerts/abc/'), 'environment');
  assert.equal(domainFor('/counties/places/nym-f0001/'), 'governance');
  assert.equal(domainFor('/unknown/'), null);
  assert.equal(domainFor('/moneyx/'), null);
});

test('nav description only uses registered domains and mapped paths', () => {
  for (const s of nav) for (const g of s.groups) {
    assert.ok(byId[g.domain], `${s.id}/${g.label}`);
    for (const p of g.pages) {
      if (!p.path) { assert.ok(p.planned, `${p.label} needs a path or planned`); continue; }
      assert.equal(domainFor(p.path), p.domain || g.domain, `${p.path} should sit in ${p.domain || g.domain}`);
    }
  }
});
