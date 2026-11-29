// Contact form rules (decision #122), shared by the worker and its tests.
export const TOPICS = ['general', 'tip', 'concern', 'correction', 'reply', 'partnership', 'careers', 'story', 'volunteer', 'licence'];
export const LICENCE_TIERS = ['A', 'B'];

// Returns { error } or { value } with trimmed, bounded fields. A reply address is optional: tips may be anonymous.
export function validateContact(fields) {
  const topic = TOPICS.includes(fields.topic) ? fields.topic : null;
  if (!topic) return { error: 'Choose what your message is about.' };
  const message = (fields.message || '').trim();
  if (message.length < 10) return { error: 'Please write at least 10 characters.' };
  if (message.length > 3000) return { error: 'The message is too long (3,000 characters at most).' };
  const name = (fields.name || '').trim();
  const contact = (fields.contact || '').trim();
  const ward = (fields.ward || '').trim();
  if (name.length > 120 || contact.length > 200 || ward.length > 60) return { error: 'One or more fields are too long.' };
  if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^\+?[0-9 ()-]{9,20}$/.test(contact)) {
    return { error: 'Enter a phone number or an email address we can reply to, or leave it empty.' };
  }
  // Licence requests (decision #143) carry a tier, an organisation and the intended use; the three are folded into the
  // stored message so the table and the other topics do not change.
  let stored = message;
  if (topic === 'licence') {
    const tier = (fields.tier || '').trim().toUpperCase();
    const organisation = (fields.organisation || '').trim();
    const use = (fields.use || '').trim();
    if (!LICENCE_TIERS.includes(tier)) return { error: 'Choose Tier A (public-interest, free) or Tier B (company, paid).' };
    if (organisation.length < 2 || organisation.length > 160) return { error: 'Enter the name of your organisation (2 to 160 characters).' };
    if (use.length < 10 || use.length > 1000) return { error: 'Describe your intended use in 10 to 1,000 characters.' };
    stored = `Licence request, Tier ${tier}
Organisation: ${organisation}
Intended use: ${use}
Data or files wanted: ${message}`;
  }
  if (fields.consent !== 'yes') return { error: 'Tick the box to agree to how we handle your message.' };
  return { value: { topic, message: stored, name: name || null, contact: contact || null, ward: ward || null } };
}
