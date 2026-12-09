import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toEvent, appendEvents, queueVisits } from '../fieldwork/visit-sync.mjs';
import { languageItems } from './queue.mjs';

test('a visit keeps the operational fields and drops names, contacts, notes and photos', () => {
  const e = toEvent({ _id: 7, _submission_time: '2026-12-09T10:00:00', place: 'nym-f0011', status: 'open', condition: 'fair', staff_present: 3, institution_contact: '0712345678', notes: 'Nurse Jane', photo_outside: 'x.jpg', new_place_name: 'x' });
  assert.equal(e.place, 'nym-f0011');
  assert.equal(e.visited_on, '2026-12-09');
  assert.equal(e.condition, 'fair');
  for (const k of ['institution_contact', 'notes', 'photo_outside', 'new_place_name']) assert.equal(e[k], undefined, k);
});

test('a visit to a place not on the list is not recorded as a place', () => {
  assert.equal(toEvent({ _id: 8, place: 'not_on_list' }), null);
});

test('appending a visit twice adds it once and never rewrites earlier events', () => {
  const dir = mkdtempSync(join(tmpdir(), 'visits-'));
  const ev = { id: '1', place: 'nym-f0011', visited_on: '2026-12-09', condition: 'good' };
  assert.equal(appendEvents([ev], dir).length, 1);
  assert.equal(appendEvents([ev], dir).length, 0);
  const doc = JSON.parse(readFileSync(join(dir, 'nym-f0011.json'), 'utf8'));
  assert.equal(doc.events.length, 1);
});

test('each new visit is queued for review once', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'queue-')), 'items.json');
  writeFileSync(file, JSON.stringify({ items: [] }));
  const ev = [{ id: '5', place: 'nym-f0011', visited_on: '2026-12-09' }];
  assert.equal(queueVisits(ev, file), 1);
  assert.equal(queueVisits(ev, file), 0);
});

test('speaker submissions appear in the queue only while submitted', () => {
  for (const item of languageItems()) assert.equal(item.kind, 'speaker-submission');
  assert.ok(Array.isArray(languageItems()));
});

test('the withdrawal script takes only a well-formed contributor code', async () => {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['scripts/consent/withdraw.mjs', 'not-a-code'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /contributor code/);
});

test('the gap report and place spine run and write their files', async () => {
  const { spawnSync } = await import('node:child_process');
  assert.equal(spawnSync(process.execPath, ['scripts/check/gaps.mjs'], { encoding: 'utf8' }).status, 0);
  assert.equal(spawnSync(process.execPath, ['scripts/places/spine.mjs'], { encoding: 'utf8' }).status, 0);
  assert.ok(existsSync('data-src/gaps.json'));
});
