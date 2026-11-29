import assert from 'node:assert/strict';
import test from 'node:test';
import { validateContact } from './contact.js';

const ok = { topic: 'tip', message: 'The dispensary has been closed for two weeks.', consent: 'yes' };
test('a tip can be anonymous; consent and a real topic are required', () => {
  assert.equal(validateContact(ok).value.contact, null);
  assert.ok(validateContact({ ...ok, consent: '' }).error);
  assert.ok(validateContact({ ...ok, topic: 'spam' }).error);
  assert.ok(validateContact({ ...ok, message: 'short' }).error);
});
test('a reply address must look like a phone number or an email', () => {
  assert.ok(validateContact({ ...ok, contact: '0712 345 678' }).value);
  assert.ok(validateContact({ ...ok, contact: 'a@b.co' }).value);
  assert.ok(validateContact({ ...ok, contact: 'call me' }).error);
});

const lic = { topic: 'licence', message: 'The money CSV and the facilities API, monthly.', consent: 'yes', tier: 'A', organisation: 'Nyamira Radio', use: 'Fact-checking county budget claims on air.' };
test('a licence request needs a tier, an organisation and an intended use, and folds them into the message', () => {
  const v = validateContact(lic).value;
  assert.equal(v.topic, 'licence');
  assert.match(v.message, /Tier A/);
  assert.match(v.message, /Organisation: Nyamira Radio/);
  assert.match(v.message, /Intended use: Fact-checking/);
  assert.match(v.message, /The money CSV/);
  assert.equal(validateContact({ ...lic, tier: 'b' }).value.message.includes('Tier B'), true);
  assert.ok(validateContact({ ...lic, tier: 'C' }).error);
  assert.ok(validateContact({ ...lic, tier: '' }).error);
  assert.ok(validateContact({ ...lic, organisation: '' }).error);
  assert.ok(validateContact({ ...lic, use: 'short' }).error);
  assert.ok(validateContact({ ...lic, consent: '' }).error);
});
test('other topics ignore the licence fields and keep their message unchanged', () => {
  const v = validateContact({ ...ok, tier: 'A', organisation: 'X', use: 'Y' }).value;
  assert.equal(v.message, ok.message);
  assert.equal(v.topic, 'tip');
});
