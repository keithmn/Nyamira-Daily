import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toRows, toCsv, COLUMNS, CONSENT_VERSION, main } from './text-share-csv.mjs';
import { parseCsv } from '../fieldwork/build-forms.mjs';

// Made-up submissions; the Ekegusii field holds a placeholder, never real Ekegusii
const sub = (over = {}) => ({ _id: 1, _submission_time: '2027-01-05T10:22:00', kind: 'proverb', text_guz: '[guz placeholder]', meaning_en: 'A made-up meaning, with a comma', context: '', wants_credit: 'no', credit_name: 'Should be dropped', sensitivity_hint: 'public', adult_18: 'OK', consent_keep_review: 'OK', consent_scopes: '', privacy_ok: 'OK', ...over });

test('rows follow format 3 exactly, with the credit name only when wanted', () => {
  const { rows } = toRows([sub(), sub({ wants_credit: 'yes', credit_name: 'A. Example' })]);
  assert.deepEqual(Object.keys(rows[0]), COLUMNS);
  assert.equal(rows[0].channel, 'kobo');
  assert.equal(rows[0].credit_name, '');
  assert.equal(rows[1].credit_name, 'A. Example');
  assert.equal(rows[0].consent_version, CONSENT_VERSION);
  const back = parseCsv(toCsv(rows));
  assert.deepEqual(back[0], COLUMNS);
  assert.equal(back[1][4], 'A made-up meaning, with a comma');
});

test('the sheet tab template has the same columns', () => {
  const [head] = parseCsv(fs.readFileSync('fieldwork/sheets/text-contributions.csv', 'utf8'));
  assert.deepEqual(head, COLUMNS);
});

test('contact details, refusals and incomplete rows are left out', () => {
  const { rows, skipped } = toRows([
    sub({ context: 'call me on 0712 345 678' }), sub({ meaning_en: 'mail x@example.org' }),
    sub({ _validation_status: { uid: 'validation_status_not_approved' } }), sub({ consent_keep_review: '' }), sub({ adult_18: '' }), sub({ kind: 'recipe' }), sub(),
  ]);
  assert.equal(rows.length, 1);
  assert.deepEqual(skipped, { contact: 2, not_approved: 1, no_consent: 2, bad: 1 });
});

test('the command refuses to write inside the repo', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-'));
  const input = path.join(tmp, 'in.json'); fs.writeFileSync(input, JSON.stringify([sub()]));
  assert.equal(await main(['--from-file', input, '--out', 'drafts/x.csv']), 2);
  assert.equal(await main(['--from-file', input, '--out', path.join(tmp, 'out.csv')]), 0);
  assert.match(fs.readFileSync(path.join(tmp, 'out.csv'), 'utf8'), /^submitted_at,channel,kind/);
});

test('the multiple choice becomes semicolon-separated scope keys, keep_review always first, nothing broader', () => {
  const { rows } = toRows([
    sub(), sub({ consent_scopes: 'dictionary_publication internal_training' }),
    sub({ consent_scopes: 'spellcheck zz_unknown research_licence commercial_licence keep_review' }),
  ]);
  assert.equal(CONSENT_VERSION, 'kobo-text-share-v2');
  assert.equal(rows[0].consent_scopes, 'keep_review');                 // nothing ticked: only keeping and review
  assert.equal(rows[1].consent_scopes, 'keep_review;dictionary_publication;internal_training');
  assert.equal(rows[2].consent_scopes, 'keep_review;spellcheck;research_licence;commercial_licence');
  assert.equal(parseCsv(toCsv(rows))[0].at(-1), 'consent_scopes');
});

test('the form has the scope choices, none pre-selected, and the adults and keep-review questions', () => {
  const survey = parseCsv(fs.readFileSync('fieldwork/kobo/text-share/survey.csv', 'utf8'));
  const choices = parseCsv(fs.readFileSync('fieldwork/kobo/text-share/choices.csv', 'utf8'));
  const names = survey.map((r) => r[1]);
  for (const n of ['adult_18', 'consent_keep_review', 'consent_scopes', 'consent_draft_note', 'consent_withdraw', 'consent_council']) assert.ok(names.includes(n), n);
  assert.ok(!names.includes('consent_share'));
  const keys = choices.filter((r) => r[0] === 'scopes').map((r) => r[1]);
  assert.deepEqual(keys, ['dictionary_publication', 'spellcheck', 'internal_training', 'research_licence', 'commercial_licence']);
  assert.ok(!survey[0].includes('default'));
  assert.ok(survey.find((r) => r[1] === 'consent_scopes')[0] === 'select_multiple scopes');
});
