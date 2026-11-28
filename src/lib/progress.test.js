import assert from 'node:assert/strict';
import test from 'node:test';
import { validateProgress, explainScore, people, progress, FEWER } from './progress.js';

const good = () => ({
  schema: 1, updated: '2027-01-05', hours: { recorded: 12.5, reviewed: 10, released: 4 },
  speakers: FEWER, consents_active: 14, wards_reached: 6, text_items_reviewed: 120,
  balance: { dialect: { rogoro: 9, maate: FEWER, other: 0, unknown: 0 }, gender: { female: 7, male: 5, other: 0, unknown: FEWER } },
  scores: [{ model: 'asr-v1', task: 'asr', metric: 'WER', value: 0.41, test_set: 'fingerprint', date: '2027-06-01' }],
  milestones: [{ label: 'First 10 reviewed hours', target_hours: 10, done: true, date: '2027-01-04' }],
  practice_mode: false,
});

test('the committed sample is in practice mode with zeros, and valid', () => {
  assert.equal(progress.practice_mode, true);
  assert.equal(progress.hours.recorded, 0);
  assert.deepEqual(validateProgress(progress), []);
});

test('a full feed validates; counts of 1 or 2 people never pass', () => {
  assert.deepEqual(validateProgress(good()), []);
  assert.ok(validateProgress({ ...good(), speakers: 2 }).some((e) => /speakers/.test(e)));
  const b = good(); b.balance.gender.other = 1;
  assert.ok(validateProgress(b).some((e) => /balance.gender.other/.test(e)));
});

test('no private fields, no impossible hours, no recording in practice mode', () => {
  assert.ok(validateProgress({ ...good(), names: ['x'] }).some((e) => /unexpected field names/.test(e)));
  assert.ok(validateProgress({ ...good(), hours: { recorded: 1, reviewed: 2, released: 0 } }).some((e) => /reviewed is more/.test(e)));
  assert.ok(validateProgress({ ...good(), practice_mode: true }).some((e) => /practice_mode/.test(e)));
  const m = good(); m.milestones[0].date = null;
  assert.ok(validateProgress(m).some((e) => /needs its date/.test(e)));
});

test('error rates are explained in plain words', () => {
  assert.equal(explainScore({ metric: 'WER', value: 0.41 }), 'Of every 100 words, the machine got about 41 wrong.');
  assert.equal(people(FEWER), 'Fewer than 3');
  assert.equal(people(5), '5');
});
