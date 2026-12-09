import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allPlaces } from '../../src/lib/places.js';
import { profileProblems } from '../../src/lib/place-profiles.js';

test('the place-profile file is valid against the place spine', () => {
  assert.deepEqual(profileProblems(undefined, new Set(allPlaces.map((p) => p.id))), []);
});

test('a profile item needs text, a source, a date and an evidence label; a person needs recorded consent', () => {
  const bad = {
    'nym-f0011': {
      history: [{ text: 'Opened as a dispensary.', source: '', date: '2026-12-09', evidence: 'unverified' }],
      people: [{ text: 'A nurse who has served here.', source: 'Interview', date: '2026-12-09', evidence: 'unverified' }],
      rumours: [{ text: 'x' }],
    },
  };
  const p = profileProblems(bad);
  assert.ok(p.some((m) => /history\[0\]: no source/.test(m)));
  assert.ok(p.some((m) => /people\[0\]: a person needs recorded consent/.test(m)));
  assert.ok(p.some((m) => /unknown section rumours/.test(m)));
});
