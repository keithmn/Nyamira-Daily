// Public-copy sweep (decision #143): wording that must never appear on a public page, component or the nav.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const roots = ['src/pages', 'src/components', 'src/layouts', 'src/nav.js', 'src/county.js', 'src/data/topics.js', 'src/data/funders.json'];
function files(p) {
  if (statSync(p).isFile()) return [p];
  return readdirSync(p).flatMap((f) => files(join(p, f)));
}
const all = roots.flatMap(files).filter((f) => /\.(astro|js|json)$/.test(f));
// Code comments are allowed to mention internal matters; strip them before checking.
const visible = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^---[\s\S]*?^---/m, (m) => m.replace(/^\s*\/\/.*$/gm, ''));
const banned = [
  [/non-?profit|\bNGOs?\b|charit(y|ies)|\bPBO\b|limited by guarantee|spin-?(off|out)/i, 'non-profit, NGO, charity, PBO or spin-out wording'],
  [/open[ -]data/i, '"open data"'],
  [/Gusii AI/i, '"Gusii AI"'],
  [/Rising Group Limited|Underdogs Rising/i, 'old legal name'],
];
for (const [re, label] of banned) {
  test(`no public mention of ${label}`, () => {
    const hits = all.filter((f) => re.test(visible(f).replace(/['"]open-data['"]/g, '')));
    assert.deepEqual(hits, []);
  });
}
test('the evidence label reads "Official claim"', () => {
  assert.match(readFileSync('packages/engine/src/components/EvidenceLabel.astro', 'utf8'), /official: 'Official claim'/);
});
