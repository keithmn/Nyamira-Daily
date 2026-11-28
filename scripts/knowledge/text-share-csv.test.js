import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toRows, toCsv, COLUMNS, CONSENT_VERSION, main } from './text-share-csv.mjs';
import { parseCsv } from '../fieldwork/build-forms.mjs';

// Made-up submissions; the Ekegusii field holds a placeholder, never real Ekegusii
const sub = (over = {}) => ({ _id: 1, _submission_time: '2027-01-05T10:22:00', kind: 'proverb', text_guz: '[guz placeholder]', meaning_en: 'A made-up meaning, with a comma', context: '', wants_credit: 'no', credit_name: 'Should be dropped', sensitivity_hint: 'public', consent_share: 'OK', privacy_ok: 'OK', ...over });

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
    sub({ _validation_status: { uid: 'validation_status_not_approved' } }), sub({ consent_share: '' }), sub({ kind: 'recipe' }), sub(),
  ]);
  assert.equal(rows.length, 1);
  assert.deepEqual(skipped, { contact: 2, not_approved: 1, no_consent: 1, bad: 1 });
});

test('the command refuses to write inside the repo', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-'));
  const input = path.join(tmp, 'in.json'); fs.writeFileSync(input, JSON.stringify([sub()]));
  assert.equal(await main(['--from-file', input, '--out', 'drafts/x.csv']), 2);
  assert.equal(await main(['--from-file', input, '--out', path.join(tmp, 'out.csv')]), 0);
  assert.match(fs.readFileSync(path.join(tmp, 'out.csv'), 'utf8'), /^submitted_at,channel,kind/);
});
