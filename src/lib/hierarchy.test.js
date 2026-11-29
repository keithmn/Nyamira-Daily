import assert from 'node:assert/strict';
import test from 'node:test';
import { counties, constituencies, wards, wardBySlug, chainFor, crumbsFor, constituencyHref, constituencySlug, constituencyBySlug } from './hierarchy.js';

test('counties, constituencies and wards come from the register', () => {
  assert.deepEqual(counties().map((c) => c.key).sort(), ['kisii', 'nyamira']);
  assert.equal(constituencies('nyamira').length, 4);
  assert.equal(constituencies('kisii').length, 9);
  assert.equal(wards({ county: 'nyamira' }).length, 20);
  assert.equal(wards({ county: 'kisii' }).length, 45);
  assert.deepEqual(wards({ constituency: 'West Mugirango' }).map((w) => w.slug).sort(), ['bogichora', 'bonyamatuta', 'bosamaro', 'nyamaiya', 'township']);
  assert.equal(wardBySlug('bogichora').constituency, 'West Mugirango');
  assert.equal(wardBySlug('nowhere'), null);
});

test('chainFor gives county, constituency, ward and place, with real hrefs', () => {
  const chain = chainFor({ ward: 'bogichora', place: { id: 'NYM-F0001', name: 'Ensoko Primary School' } });
  assert.deepEqual(chain.map((c) => c.level), ['county', 'constituency', 'ward', 'place']);
  assert.deepEqual(chain.map((c) => c.href), ['/counties/nyamira/', '/counties/nyamira/west-mugirango/', '/counties/wards/bogichora/', '/counties/places/nym-f0001/']);
  assert.equal(chain[0].name, 'Nyamira County');
  assert.equal(chain[2].name, 'Bogichora Ward');
});

test('a Kisii ward resolves to Kisii and links its constituency page', () => {
  const chain = chainFor({ ward: 'masige-west' });
  assert.equal(chain[0].key, 'kisii');
  assert.equal(chain[1].name, 'Bobasi');
  assert.equal(chain[1].href, '/counties/kisii/bobasi/');
  assert.equal(constituencyHref('kisii', 'Kitutu Chache North'), '/counties/kisii/kitutu-chache-north/');
});

test('an unknown ward is flagged and never guessed', () => {
  const chain = chainFor({ ward: 'atlantis', place: { id: 'x-1', name: 'X' } });
  assert.deepEqual(chain.map((c) => c.level), ['ward', 'place']);
  assert.equal(chain[0].unknown, true);
  assert.equal(chain[0].href, null);
  assert.deepEqual(chainFor({}), []);
});

test('crumbsFor starts at Counties', () => {
  const c = crumbsFor({ ward: 'bogichora' });
  assert.deepEqual(c.map((x) => x.label), ['Counties', 'Nyamira County', 'West Mugirango', 'Bogichora Ward']);
});

test('every constituency has its own page address and a lookup by slug (decision #160)', () => {
  const all = constituencies();
  assert.equal(all.length, 13);
  assert.equal(new Set(all.map((c) => c.href)).size, 13, 'no two constituencies share an address');
  for (const c of all) {
    assert.match(c.href, /^\/counties\/(kisii|nyamira)\/[a-z-]+\/$/);
    assert.equal(constituencyBySlug(c.county, constituencySlug(c.name)).name, c.name);
  }
  assert.equal(constituencyBySlug('kisii', 'west-mugirango'), null, 'a constituency is only in its own county');
});
