import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const doc = JSON.parse(readFileSync(new URL('../../data-src/language/published/hyman-nyamwaro-2023.json', import.meta.url), 'utf8'));

test('every published record cites the paper with a page, a licence and no speaker data', () => {
  assert.equal(doc.source.licence, 'CC BY 4.0');
  for (const r of doc.records) {
    assert.equal(r.source, 'SRC-016', r.id);
    assert.ok(Number.isInteger(r.page) && r.page >= 503 && r.page <= 529, `${r.id} page ${r.page}`);
    assert.equal(typeof r.reviewed, 'boolean', r.id);
    assert.equal(r.speaker_data, undefined, `${r.id} must not carry speaker data`);
  }
});

test('every verb form has a non-empty Ekegusii string and an English gloss, copied from the paper', () => {
  for (const r of doc.records.filter((x) => x.kind === 'verb-form')) {
    assert.ok(r.ekegusii && r.gloss_en, r.id);
    assert.ok(!/[A-Z]/.test(r.ekegusii.replace(/ɛ|ɔ/g, '')), `${r.id} has an unexpected capital`);
  }
});

test('the tone patterns cover the paper\'s seven patterns (TP0, I to VI)', () => {
  const ids = doc.records.filter((x) => x.kind === 'tone-pattern').map((x) => x.id);
  assert.deepEqual(ids, ['TP0', 'TP I', 'TP II', 'TP III', 'TP IV', 'TP V', 'TP VI']);
});
