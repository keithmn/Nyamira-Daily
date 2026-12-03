import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run, checkFile } from './import-dictionary.mjs';
import { validateDictionary, dictionaryEntries, byLetter, letterOf, entryPath, correctionPath, LICENCE_LINE } from '../../src/lib/dictionary.js';

// Placeholder entries only (guz_word_aaa): never real or invented Ekegusii.
const entry = (n, over = {}) => ({
  id: `guz-lex-${String(n).padStart(6, '0')}`, slug: `guz-lex-${String(n).padStart(6, '0')}`,
  headword: { spelling: `guz word ${'abcdefghij'[n % 10].repeat(3)}`, as_written: `guz_word_${'abcdefghij'[n % 10].repeat(3)}` },
  meaning_en: `en_meaning_${n}`, meaning_sw: `sw_meaning_${n}`, part_of_speech: 'noun (a thing, person or idea)',
  forms: { singular: `guz_sg_${n}`, plural: `guz_pl_${n}` }, dialect: 'Rogoro',
  examples: [{ id: `guz-sen-${String(500000 + n).padStart(6, '0')}`, text: `guz_sentence_${n}`, translation_en: `en_sentence_${n}`, translation_sw: null, credit: 'Gusii Daily contributors' }],
  verification: { status: 'REVIEWED_BY_TWO_FLUENT_SPEAKERS', label: 'Reviewed by two fluent speakers' },
  spelling_status: 'to confirm', credit: 'Gusii Daily contributors', licence: LICENCE_LINE, ...over,
});
const doc = (entries, over = {}) => ({ version: 1, generatedAt: '2027-01-10T08:00:00+00:00', licence: LICENCE_LINE, entries, ...over });

function tmpFiles(content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-'));
  const src = path.join(dir, 'dictionary.json');
  const target = path.join(dir, 'site-dictionary.json');
  fs.writeFileSync(target, JSON.stringify({ version: 1, generatedAt: null, entries: [] }));
  if (content !== undefined) fs.writeFileSync(src, typeof content === 'string' ? content : JSON.stringify(content));
  return { src, target };
}

test('a good file passes and the empty committed shape passes', () => {
  assert.deepEqual(validateDictionary(doc([entry(1), entry(2, { forms: null, examples: [], dialect: null, part_of_speech: null, meaning_sw: null })])), []);
  assert.deepEqual(validateDictionary({ version: 1, generatedAt: null, entries: [] }), []);
  assert.deepEqual(dictionaryEntries(), []);                         // the committed file has no entries
});

test('unreviewed, personal or unknown fields are refused', () => {
  const bad = (over) => validateDictionary(doc([entry(1, over)]));
  assert.ok(bad({ status: 'on_hold' }).some((e) => e.includes('unknown field "status"')));
  assert.ok(bad({ contributor_id: 'GU-0001' }).some((e) => e.includes('unknown field')));
  assert.ok(bad({ credit: 'GU-0001' }).length > 0);
  assert.ok(bad({ meaning_en: 'call 0712 345 678' }).some((e) => e.includes('phone')));
  assert.ok(bad({ meaning_en: 'mail x@example.org' }).some((e) => e.includes('@')));
  assert.ok(bad({ verification: { status: 'ELDER_OR_ACADEMIC_VERIFIED', label: 'Reviewed by two fluent speakers' } }).length > 0);
  assert.ok(bad({ spelling_status: 'final' }).length > 0);
  assert.ok(bad({ licence: 'CC-BY' }).length > 0);
  assert.ok(bad({ slug: 'other' }).length > 0);
  assert.ok(bad({ dialect: 'not sure' }).length > 0);
  assert.ok(bad({ examples: [{ id: 'guz-sen-000001', text: 'guz_sentence', translation_en: null, translation_sw: null, credit: 'Gusii Daily contributors' }] }).length > 0);
  assert.ok(validateDictionary(doc([entry(1), entry(1)])).some((e) => e.includes('duplicate')));
  assert.ok(validateDictionary(doc([], { version: 2 })).length > 0);
  assert.ok(validateDictionary(doc([], { extra: true })).length > 0);
  assert.ok(validateDictionary([]).length > 0);
});

test('entries sort and group A to Z with paths and the correction link', () => {
  const list = dictionaryEntries(doc([entry(2), entry(1), entry(3, { headword: { spelling: "ng'x", as_written: "ng'x" } })]));
  assert.deepEqual(list.map((e) => e.id), ['guz-lex-000001', 'guz-lex-000002', 'guz-lex-000003']);
  assert.deepEqual(byLetter(list).map((g) => g.letter), ['G', 'N']);
  assert.equal(letterOf(entry(1, { headword: { spelling: '1x', as_written: '1x' } })), '#');
  assert.equal(entryPath(list[0]), '/gusii/language/dictionary/guz-lex-000001/');
  assert.equal(correctionPath(list[0]), '/about/corrections/?page=%2Fgusii%2Flanguage%2Fdictionary%2Fguz-lex-000001%2F#report');
  assert.throws(() => dictionaryEntries(doc([entry(1, { status: 'x' })])));
});

test('dry run by default changes nothing; --write replaces the site file', () => {
  const { src, target } = tmpFiles(doc([entry(1), entry(2)]));
  const before = fs.readFileSync(target, 'utf8');
  const dry = run([src], { target });
  assert.equal(dry.code, 0);
  assert.match(dry.lines.join('\n'), /2 entries, 2 example sentences/);
  assert.match(dry.lines.join('\n'), /dry run/);
  assert.equal(fs.readFileSync(target, 'utf8'), before);
  const done = run([src, '--write'], { target });
  assert.equal(done.code, 0);
  const written = JSON.parse(fs.readFileSync(target, 'utf8'));
  assert.equal(written.entries.length, 2);
  assert.deepEqual(validateDictionary(written), []);
  assert.ok(!done.lines.join('\n').includes('guz_word'));         // counts only, never a word
});

test('a bad file is refused whole and nothing is written', () => {
  for (const content of [doc([entry(1, { reviewer_id: 'GU-0002' })]), '{ not json', doc([entry(1, { meaning_en: '' })])]) {
    const { src, target } = tmpFiles(content);
    const before = fs.readFileSync(target, 'utf8');
    const res = run([src, '--write'], { target });
    assert.equal(res.code, 1);
    assert.match(res.lines[0], /REFUSED/);
    assert.equal(fs.readFileSync(target, 'utf8'), before);
  }
  assert.equal(run([], {}).code, 2);
  assert.equal(run(['x.json', '--force'], {}).code, 2);
  assert.equal(run([path.join(os.tmpdir(), 'no-such-dictionary.json')], {}).code, 1);
  assert.equal(checkFile(path.join(os.tmpdir(), 'no-such-dictionary.json')).errors.length, 1);
});
