#!/usr/bin/env node
/**
 * Offline secrets scan: high-signal patterns only, Node built-ins only, never prints a secret.
 * A hit prints the file, line number and pattern NAME. The matched text is never printed.
 *
 *   node scripts/check-secrets.mjs                 # every tracked file (default)
 *   node scripts/check-secrets.mjs --staged        # staged files only (pre-commit)
 *   node scripts/check-secrets.mjs FILE ...        # the named files
 *   node scripts/check-secrets.mjs --history       # added lines in `git log -p`, counts and locations only
 *   node scripts/check-secrets.mjs --history --seconds 300
 *
 * Documented placeholders go in scripts/secrets-allowlist.txt. Exit 0 clean, 1 on any hit.
 * Mirrors scripts/check_secrets.py in the Gusii AI repository.
 */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWLIST = resolve(ROOT, 'scripts', 'secrets-allowlist.txt');
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const HISTORY_SECONDS = 120;

// [name, regex, group holding the secret value (0 = whole match)]
export const PATTERNS = [
  ['postgres-url-with-password', /postgres(?:ql)?:\/\/[^\s:/@'"<>]+:([^\s@'"<>]+)@/, 1],
  ['secret-assignment', /\b[A-Z0-9_]*(?:API_?KEY|TOKEN|SECRET|PASSWORD)[A-Z0-9_]*["']?\s*[:=]\s*["']?([A-Za-z0-9_\-+/=.]{20,})(?![A-Za-z0-9_\-+/=.(])["']?/i, 1],
  ['private-key-header', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/, 0],
  ['aws-access-key-id', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, 0],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/, 0],
  ['google-oauth-secret', /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/, 0],
  ['cloudflare-token', /\bcfut_[A-Za-z0-9]{36,}\b|cloudflare[\w .-]{0,20}(?:token|key)\W{0,4}[:=]\s*["']?[A-Za-z0-9_-]{37,40}\b/i, 0],
  ['neon-api-key', /\bnapi_[a-z0-9]{40,}\b/, 0],
  ['kaggle-token', /\bKGAT_[0-9a-f]{32}\b|"key"\s*:\s*"[0-9a-f]{32}"/, 0],
  ['resend-api-key', /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}\b|\bre_[A-Za-z0-9]{32,}\b/, 0],
  ['huggingface-token', /\bhf_[A-Za-z0-9]{34,}\b/, 0],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{50,}\b/, 0],
  ['slack-token', /\bxox[abprs]-[A-Za-z0-9-]{20,}\b/, 0],
];

// Values that are obviously placeholders, references or examples rather than secrets.
const PLACEHOLDER = /example|placeholder|changeme|change-me|your[-_ ]|xxxx|dummy|fake|redacted|<|>|\$\{|\$[A-Z_]|\.\.\.|…|^password$|^secret$|^token$|^process\.|^import\.meta|^env\.|^secrets\.|^\*+$|\.invalid\b|^test|^demo/i;
const ENV_SAFE_SUFFIXES = ['.example', '.sample', '.template'];

export function loadAllowlist(path = ALLOWLIST, readText = (p) => readFileSync(p, 'utf8')) {
  const globs = [];
  const subs = [];
  let text = '';
  try { text = readText(path); } catch { return { globs, subs }; }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const kind = line.slice(0, i).trim();
    const value = line.slice(i + 1).trim();
    if (!value) continue;
    if (kind === 'path') globs.push(value);
    else if (kind === 'line') subs.push(value);
  }
  return { globs, subs };
}

function globToRegExp(glob) {
  const esc = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*');
  return new RegExp(`^${esc}$`);
}
export const pathAllowed = (path, globs) => globs.some((g) => globToRegExp(g).test(path.replace(/\\/g, '/')));

export function filenameProblem(path) {
  const name = basename(path.replace(/\\/g, '/')).toLowerCase();
  if (name === 'kaggle.json') return 'tracked-kaggle-json';
  if ((name.startsWith('.env') || name.startsWith('.dev.vars')) && !ENV_SAFE_SUFFIXES.some((s) => name.endsWith(s))) return 'tracked-env-file';
  return null;
}

/** Pattern names that hit one line (names only, never the text). */
export function scanLine(line, subs = []) {
  if (subs.some((s) => line.includes(s))) return [];
  const hits = [];
  for (const [name, rx, group] of PATTERNS) {
    const m = rx.exec(line);
    if (!m) continue;
    const value = m[group] ?? '';
    if (group && PLACEHOLDER.test(value)) continue;
    if (name === 'postgres-url-with-password' && value.length < 6) continue; // toy passwords such as u:p in tests
    if (name === 'secret-assignment' && !(/\d/.test(value) && /[A-Za-z]/.test(value))) continue;
    hits.push(name);
  }
  return hits;
}

export function scanText(text, subs = []) {
  const out = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (line.length > 4000) return; // minified bundles and data blobs
    for (const name of scanLine(line, subs)) out.push([i + 1, name]);
  });
  return out;
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 });
const nulList = (buf) => buf.toString('utf8').split('\0').filter(Boolean);
export const trackedFiles = () => nulList(git('ls-files', '-z'));
export const stagedFiles = () => nulList(git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'));

/** One message per hit: `path:line: pattern-name`. */
export function checkPaths(paths, read, allow = loadAllowlist()) {
  const messages = [];
  for (const path of paths) {
    if (pathAllowed(path, allow.globs)) continue;
    const problem = filenameProblem(path);
    if (problem) messages.push(`${path}: ${problem}`);
    let data;
    try { data = read(path); } catch { continue; }
    if (data.length > MAX_FILE_BYTES || data.subarray(0, 8192).includes(0)) continue;
    for (const [no, name] of scanText(data.toString('utf8'), allow.subs)) messages.push(`${path}:${no}: ${name}`);
  }
  return messages;
}

/** Added lines in `git log -p --all`: counts and locations only. */
export function scanHistory(seconds = HISTORY_SECONDS, allow = loadAllowlist()) {
  return new Promise((done) => {
    const counts = new Map();
    const where = [];
    const seen = new Set();
    let commit = '', path = '', commits = 0, finished = true, buf = '';
    const bump = (name, key) => {
      counts.set(name, (counts.get(name) ?? 0) + 1);
      if (!seen.has(key)) { seen.add(key); where.push(key); }
    };
    const proc = spawn('git', ['log', '-p', '-U0', '--all', '--no-color', '--no-ext-diff', '--format=@@commit %h'], { cwd: ROOT });
    const timer = setTimeout(() => { finished = false; proc.kill(); }, seconds * 1000);
    const handle = (line) => {
      if (line.startsWith('@@commit ')) { commit = line.split(' ')[1]; commits++; }
      else if (line.startsWith('+++ ')) {
        path = line.startsWith('+++ b/') ? line.slice(6) : '';
        const problem = path && !pathAllowed(path, allow.globs) ? filenameProblem(path) : null;
        if (problem) bump(problem, `${commit} ${path} ${problem}`);
      } else if (line.startsWith('+') && path && !pathAllowed(path, allow.globs) && line.length < 4000) {
        for (const name of scanLine(line.slice(1), allow.subs)) bump(name, `${commit} ${path} ${name}`);
      }
    };
    proc.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const l of lines) handle(l.replace(/\r$/, ''));
    });
    proc.on('close', () => { clearTimeout(timer); if (buf) handle(buf); done({ counts, where, finished, commits }); });
  });
}

async function main(args) {
  if (args.includes('--history')) {
    const i = args.indexOf('--seconds');
    const seconds = i >= 0 ? Number(args[i + 1]) : HISTORY_SECONDS;
    const { counts, where, finished, commits } = await scanHistory(seconds);
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    console.log(`check-secrets --history: ${commits} commits scanned, ${finished ? 'complete' : `STOPPED at the ${seconds}s time limit`}`);
    console.log(`hits: ${total} (${where.length} distinct commit/file/pattern locations)`);
    for (const [name, n] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`  ${name}: ${n}`);
    for (const w of where.slice(0, 200)) console.log(`  at ${w}`);
    return total ? 1 : 0;
  }
  const files = args.filter((a) => !a.startsWith('--'));
  const messages = files.length
    ? checkPaths(files, (p) => readFileSync(p))
    : checkPaths(args.includes('--staged') ? stagedFiles() : trackedFiles(), (p) => readFileSync(resolve(ROOT, p)));
  if (messages.length) {
    console.error('check-secrets: possible secrets (values are never printed):');
    for (const m of messages) console.error(`  ${m}`);
    console.error('Remove the secret and rotate it. Documented placeholders go in scripts/secrets-allowlist.txt.');
    return 1;
  }
  console.log('check-secrets: no secrets found');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
