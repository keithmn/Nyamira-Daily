// Land and nature rules (decision #154): Council gate, medicinal gate, no coordinates anywhere.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { KINDS, isCleared, medicinalCleared, card, cardsFor, validateEntry, FORBIDDEN_KEYS } from './nature.js';
import { isPublished } from './language-status.js';

const ok = () => ({
  nameEn: 'Example', nameGuz: 'to confirm', credit: 'Credit', consentPublish: true, consentRecord: 'CONSENT-2026-001', withdrawn: false,
  accessLevel: 'public', councilStatus: 'approved', approvedRef: 'KC-2026-001', benefitSharing: { status: 'agreed', ref: 'BS-2026-001' },
  conservation: 'unknown', sources: [], uses: [{ category: 'food', description: 'food text' }, { category: 'medicinal', description: 'medicinal text' }],
});
const entry = (over = {}) => ({ id: 'e1', data: { ...ok(), ...over } });

test('an entry shows only with Council approval, a reference, consent and settled benefit-sharing', () => {
  assert.equal(isCleared(ok()), true);
  assert.equal(isCleared({ ...ok(), councilStatus: 'pending' }), false);
  assert.equal(isCleared({ ...ok(), councilStatus: 'none' }), false);
  assert.equal(isCleared({ ...ok(), approvedRef: '' }), false);
  assert.equal(isCleared({ ...ok(), consentPublish: false }), false);
  assert.equal(isCleared({ ...ok(), consentRecord: '' }), false);
  assert.equal(isCleared({ ...ok(), withdrawn: true }), false);
  assert.equal(isCleared({ ...ok(), accessLevel: 'restricted' }), false);
  assert.equal(isCleared({ ...ok(), benefitSharing: { status: 'none' } }), false);
  assert.equal(isCleared({ ...ok(), benefitSharing: { status: 'agreed' } }), false);
  assert.equal(isCleared({ ...ok(), benefitSharing: { status: 'not-applicable' } }), true);
});

test('medicinal uses and treatments need their own Council reference', () => {
  const plant = card('plants', entry());
  assert.deepEqual(plant.notes.map((n) => n[0]), ['food']);
  assert.equal(medicinalCleared(ok()), false);
  const approved = card('plants', entry({ medicinalApprovedRef: 'KC-2026-002' }));
  assert.deepEqual(approved.notes.map((n) => n[0]), ['food', 'medicinal']);
  const vet = { veterinary: [{ condition: 'c', treatment: 't', plants: [] }], colourTerms: [] };
  assert.equal(card('livestock', entry(vet)).notes.length, 0);
  assert.equal(card('livestock', entry({ ...vet, medicinalApprovedRef: 'KC-2026-003' })).notes.length, 1);
  assert.equal(card('medicine', entry()), null, 'the medicine collection never renders');
});

test('kinds split farming into seeds and practices; uncleared entries never reach a page', () => {
  const crops = [entry({ kind: 'grain' }), { id: 'p', data: { ...ok(), kind: 'practice' } }, { id: 'x', data: { ...ok(), kind: 'grain', councilStatus: 'pending' } }];
  const seeds = KINDS.find((k) => k.slug === 'seeds-and-farming');
  const practices = KINDS.find((k) => k.slug === 'practices');
  assert.equal(cardsFor(seeds, { agriculture: crops }).length, 1);
  assert.equal(cardsFor(practices, { agriculture: crops }).length, 1);
  assert.deepEqual(KINDS.map((k) => k.slug), ['plants-and-trees', 'seeds-and-farming', 'animals', 'practices']);
});

test('cards carry no place, habitat or seed source', () => {
  const c = card('plants', entry({ habitat: ['riverbank'], seedSource: 'rare' }));
  assert.ok(!JSON.stringify(c).match(/riverbank|rare/));
});

test('validation rejects coordinates, location fields and approvals without a reference', () => {
  assert.deepEqual(validateEntry(ok()), []);
  for (const k of ['lat', 'lon', 'coordinates', 'location', 'gps', 'map']) assert.ok(validateEntry({ ...ok(), [k]: 1 }).some((m) => m.includes('forbidden')), k);
  assert.ok(validateEntry({ ...ok(), nameEn: 'at -0.6812, 34.7712' }).some((m) => m.includes('coordinate')));
  assert.ok(validateEntry(ok(), 'found at -0.68123,34.77123').some((m) => m.includes('coordinate')));
  assert.ok(validateEntry({ ...ok(), councilStatus: 'pending' }).some((m) => m.includes('without approval')));
  assert.ok(validateEntry({ ...ok(), approvedRef: '' }).some((m) => m.includes('approved needs')));
  assert.ok(!FORBIDDEN_KEYS.test('nameEn'));
});

test('the nature schemas define no coordinate or location field', () => {
  const src = fs.readFileSync('src/content.config.ts', 'utf8');
  const block = src.slice(src.indexOf('// 2.1 Ethnobotany'), src.indexOf('// 2.5 Songs')) + src.slice(src.indexOf('// 2.7 Ecology'), src.indexOf('// 2.8 Material'));
  assert.ok(!/^\s*(lat|lon|lng|latitude|longitude|coords?|coordinates?|location|gps|geo\w*)\??\s*:/im.test(block));
});

test('no entry file in the nature collections holds a coordinate or a location field', () => {
  for (const dir of ['plants', 'medicine', 'agriculture', 'livestock', 'ecology']) {
    const d = path.join('src/content', dir);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.md'))) {
      const text = fs.readFileSync(path.join(d, f), 'utf8');
      assert.ok(!/^\s*(lat|lon|lng|latitude|longitude|coords?|coordinates?|location|gps)\s*:/im.test(text), `${dir}/${f}: location field`);
      assert.ok(!/-?\d{1,2}\.\d{3,}\s*[,;]\s*-?\d{1,3}\.\d{3,}/.test(text), `${dir}/${f}: coordinate pair`);
    }
  }
});

test('a language entry shows only when published with a named linguist, consent and no withdrawal', () => {
  const l = { consentPublish: true, withdrawn: false, status: 'published', approvedBy: 'Linguist initials' };
  assert.equal(isPublished(l), true);
  for (const bad of [{ status: 'approved' }, { status: 'reviewed' }, { status: 'submitted' }, { approvedBy: '' }, { consentPublish: false }, { withdrawn: true }]) {
    assert.equal(isPublished({ ...l, ...bad }), false, JSON.stringify(bad));
  }
});
