// Navigation checks (decision #145): the menu matches the domain registry, no address is listed twice,
// the header is four sections, and breadcrumbs use the menu's own names.
import assert from 'node:assert/strict';
import test from 'node:test';
import { navTree, sections, tabs, groupsOf, sectionFor, pageFor, stateFor, menuCrumbs } from './nav.js';
import { nav as registryNav, byId } from './lib/domains.js';

test('four sections in the registry order: Gusii, Counties, Stories, About', () => {
  assert.deepEqual(navTree.map((s) => s.label), ['Gusii', 'Counties', 'Stories', 'About']);
  assert.deepEqual(navTree.map((s) => s.id), registryNav.map((s) => s.id));
});

test('phone tab bar is Home, Gusii, Counties, Stories, About, with no action tab', () => {
  assert.deepEqual(tabs.map((t) => t.label), ['Home', 'Gusii', 'Counties', 'Stories', 'About']);
  assert.ok(tabs.every((t) => !t.action));
});

test('every nav group maps to exactly one domain in the registry, matching the registry description', () => {
  for (const s of navTree) {
    const r = registryNav.find((x) => x.id === s.id);
    assert.deepEqual(s.groups.map((g) => g.label), r.groups.map((g) => g.label), `${s.id}: group labels`);
    s.groups.forEach((g, i) => {
      assert.equal(typeof g.domain, 'string', `${g.label} has one domain`);
      assert.ok(byId[g.domain], `${g.label}: "${g.domain}" is in the registry`);
      assert.equal(g.domain, r.groups[i].domain, `${g.label}: domain matches the registry`);
      assert.deepEqual(g.pages.map((p) => p.label), r.groups[i].pages.map((p) => p.label), `${g.label}: page labels`);
      assert.ok(g.pages.every((p) => !p.planned || !p.href), `${g.label}: a planned page has no address yet`);
    });
  }
});

test('no address appears twice in the menu, and no label is used twice within a section', () => {
  const hrefs = navTree.flatMap((s) => [s.href, ...s.groups.flatMap((g) => g.pages.map((p) => p.href))]).filter(Boolean);
  // the About landing page is also its first entry: that one repeat is the landing page itself
  const seen = new Set();
  const dups = [];
  for (const h of hrefs) { if (seen.has(h)) dups.push(h); seen.add(h); }
  assert.deepEqual(dups, ['/about/']);
  for (const s of navTree) {
    const labels = s.groups.flatMap((g) => g.pages.map((p) => p.label));
    assert.equal(new Set(labels).size, labels.length, `${s.id}: repeated label`);
  }
});

test('Counties has six groups and none holds a single built page except Environment and climate (shown without a heading)', () => {
  const c = navTree.find((s) => s.id === 'counties');
  assert.deepEqual(c.groups.map((g) => g.label),
    ['The counties', 'Services and places', 'Government', 'Public money', 'Economy', 'Environment and climate']);
  const counties = sections.find((s) => s.id === 'counties');
  for (const g of groupsOf(counties)) {
    if (g.pages.length === 1) assert.equal(g.label, '', `${g.name}: a one-page group has no heading`);
    else assert.equal(g.label, g.name);
  }
});

test('Stories is a flat list', () => {
  const st = sections.find((s) => s.id === 'stories');
  assert.deepEqual(st.groups, ['Stories']);
  assert.ok(groupsOf(st).every((g) => g.label === ''));
});

test('only one page is marked current inside a section', () => {
  const path = '/counties/nyamira/money/2025-26/departments/5261/';
  const sec = sectionFor(path);
  assert.equal(sec.id, 'counties');
  const marked = sec.pages.filter((p) => stateFor(p, path));
  assert.deepEqual(marked.map((p) => p.label), ['Budget 2025/26']);
  assert.equal(pageFor(sec, '/counties/nyamira/').label, 'Nyamira County');
  assert.equal(stateFor(pageFor(sec, '/counties/nyamira/'), '/counties/nyamira/'), 'page');
});

test('breadcrumbs use section and group names from the menu', () => {
  assert.deepEqual(menuCrumbs('/counties/nyamira/money/revenue/').map((c) => c.label), ['Counties', 'Public money', 'Revenue']);
  assert.deepEqual(menuCrumbs('/counties/nyamira/economy/').map((c) => c.label), ['Counties', 'Economy', 'The economy']);
  assert.deepEqual(menuCrumbs('/stories/number-of-the-week/').map((c) => c.label), ['Stories', 'Number of the week']);
  assert.deepEqual(menuCrumbs('/about/licences/').map((c) => c.label), ['About', 'Trust', 'Data and licences']);
  assert.deepEqual(menuCrumbs('/', {}), []);
});
