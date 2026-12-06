// Shared by the alert scripts: where the owner's files live (outside the repo) and the reviewer-code check.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ALERTS_FILE = path.join(repoRoot, 'src', 'data', 'alerts.json');
export const DEFAULT_DATA_DIR = process.env.ALERTS_DATA_DIR || 'C:\\Users\\Master_007\\GusiiData\\alerts';
export const defaultApprovalsFile = () => path.join(DEFAULT_DATA_DIR, 'approvals.json');
export const defaultOutbox = () => process.env.ALERTS_OUTBOX || path.join(DEFAULT_DATA_DIR, 'outbox');

export const insideRepo = (p, root = repoRoot) => {
  const rel = path.relative(path.resolve(root), path.resolve(p));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};
export function assertOutsideRepo(p, what = 'This file', root = repoRoot) {
  if (insideRepo(p, root)) throw new Error(`${what} must be outside the repository (got ${p}). Keep reviewer decisions and post text in the owner's data folder.`);
  return path.resolve(p);
}
// Editor codes are short pseudonymous codes (for example ed-ana), never a person's name or contact detail.
export const EDITOR_CODE = /^[a-z][a-z0-9-]{1,23}$/;
export function checkEditor(code) {
  if (!EDITOR_CODE.test(String(code ?? '')) || ['generator', 'none'].includes(code)) throw new Error('--editor must be an editor code: lower case letters, digits and hyphens, for example ed-ana.');
  return code;
}
// Self-approval: the editor who drafted (hand-edited) an alert may not approve it, unless the founder works alone (--solo-founder, logged).
export function selfApproval(alert, editor, soloFounder) {
  return alert.drafted_by === editor && !soloFounder;
}
export const readJson = (p, fallback) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback);
export function writeJson(p, data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, `${JSON.stringify(data, null, 2)}\n`); }
export const argOf = (name, args) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
