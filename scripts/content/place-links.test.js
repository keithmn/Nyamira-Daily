import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allPlaces } from '../../src/lib/places.js';
import { placeLinks, entriesIn, NATURE } from './place-links.js';

const ids = new Set(allPlaces.map((p) => p.id));

test('every placeId on a content entry names a place in the place spine', () => {
  for (const e of placeLinks()) assert.ok(ids.has(e.placeId), `${e.dir}/${e.file}: unknown place ${e.placeId}`);
});

test('nature-gated entries never carry a place link (plants and seeds are never mapped)', () => {
  for (const dir of NATURE) for (const e of entriesIn(dir)) assert.equal(e.placeId, null, `${dir}/${e.file}`);
});
