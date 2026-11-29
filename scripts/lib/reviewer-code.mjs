import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Reviewer codes (decision #159).
// The Kobo approver's username must not reach a committed file. It becomes a code: `rv-` and 8 hex characters of
// SHA-256(REVIEWER_SALT + ":" + username), or a code from a mapping file kept outside the repository (REVIEWER_MAP, a
// path to JSON like {"kobo-username": "rv-ana"}; the map wins over the hash). With neither set the sync stops rather than
// write a username. An approval with no name on it is recorded as `kobo-approved`.
const CODE = /^[a-z0-9][a-z0-9-]{1,23}$/;
let mapCache = { path: null, map: null };
function reviewerMap(file) {
  if (mapCache.path === file) return mapCache.map;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const map = new Map(Object.entries(raw).map(([k, v]) => [String(k).trim().toLowerCase(), v]));
  for (const [k, v] of map) {
    if (!CODE.test(String(v)) || String(v).toLowerCase() === k) throw new Error(`REVIEWER_MAP: the code for "${k}" must be a pseudonymous code (letters, digits, hyphens), not the username`);
  }
  mapCache = { path: file, map }; return map;
}
export function reviewerCode(username, env = process.env) {
  const name = String(username ?? '').trim().toLowerCase();
  if (!name) return 'kobo-approved';
  if (env.REVIEWER_MAP) {
    const code = reviewerMap(path.resolve(env.REVIEWER_MAP)).get(name);
    if (code) return String(code);
    if (!env.REVIEWER_SALT) throw new Error('REVIEWER_MAP has no code for an approver in these submissions; add one (or set REVIEWER_SALT). The sync never writes a username.');
  }
  if (!env.REVIEWER_SALT) throw new Error('Set REVIEWER_SALT (a secret string) or REVIEWER_MAP (a JSON file outside the repo) so the Kobo approver is stored as a code, never as a username. See fieldwork/KOBO_SETUP.md.');
  return 'rv-' + crypto.createHash('sha256').update(`${env.REVIEWER_SALT}:${name}`).digest('hex').slice(0, 8);
}
