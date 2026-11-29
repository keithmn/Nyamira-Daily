import assert from 'node:assert/strict';
import test from 'node:test';
import tree from '../data/people-tree.json' with { type: 'json' };
import { validate, levels, clanGroups, entriesAt, isShown, approvedContent, FORBIDDEN_KEYS } from './people-tree.js';

const clone = () => structuredClone(tree);

test('the shipped data is valid', () => assert.deepEqual(validate(), []));

test('five configurable levels, each with a source and a "to confirm" status', () => {
  assert.deepEqual(levels().map((l) => l.id), ['abagusii', 'clan-group', 'clan', 'lineage', 'family']);
  assert.ok(levels().every((l) => l.status === 'to confirm' && l.source && l.label));
  const d = clone();
  d.levels = d.levels.filter((l) => l.id !== 'lineage'); // a level can be dropped without code changes
  assert.deepEqual(validate(d), []);
});

test('the seven clan groups are listed alphabetically, each cited and to confirm', () => {
  const g = clanGroups();
  assert.deepEqual(g.map((e) => e.name), ['Bassi', 'Kitutu', 'Majoge', 'North Mugirango', 'Nyaribari', 'South Mugirango', 'Wanjare']);
  assert.ok(g.every((e) => e.citations.length && e.status === 'to confirm'));
  assert.deepEqual(entriesAt('clan-group', tree).map((e) => e.name), [...g.map((e) => e.name)].sort());
});

test('no content shows without approval, a reference and consent', () => {
  for (const e of tree.entries) assert.deepEqual(approvedContent(e), [], e.slug);
  const f = { council_status: 'approved', approved_ref: 'KC-1', consent: { status: 'given', ref: 'C-1' }, body: 'x' };
  assert.equal(isShown(f), true);
  assert.equal(isShown({ ...f, approved_ref: '' }), false);
  assert.equal(isShown({ ...f, consent: { status: 'none', ref: '' } }), false);
  assert.equal(isShown({ ...f, council_status: 'pending' }), false);
});

test('validation rejects unapproved content, approvals without a reference, and map or rank fields', () => {
  let d = clone();
  d.entries[0].content.history.body = 'text';
  assert.ok(validate(d).some((m) => m.includes('without approval')));
  d = clone();
  d.entries[0].content.totem.council_status = 'approved';
  assert.ok(validate(d).some((m) => m.includes('approved needs')));
  for (const k of ['lat', 'coordinates', 'ward', 'rank', 'population', 'territory']) {
    d = clone();
    d.entries[0][k] = 1;
    assert.ok(validate(d).some((m) => m.includes('forbidden')), k);
  }
  assert.ok(!FORBIDDEN_KEYS.test('history'));
});
