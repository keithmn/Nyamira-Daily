// Connection rules for the civic database. The URL comes only from the environment
// (DATABASE_URL, or DATABASE_URL_UNPOOLED for migrations), or from a dotenv file OUTSIDE the repo
// named with --env-file. Never from a file in the repo or a command-line argument, and values are
// never printed.
import fs from 'node:fs';
import path from 'node:path';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0', 'host.docker.internal']);

export function isLocalHost(host) {
  const h = String(host || '').toLowerCase();
  return LOCAL_HOSTS.has(h) || h.startsWith('127.') || h.endsWith('.localhost');
}

/**
 * Validates a database URL against the --production flag. Throws with a plain message when:
 * - the URL is missing or not a postgres URL;
 * - --production is set but the URL points to this machine (a mismatch: production is Neon);
 * - --production is not set but the URL points to a remote host (pass --production on purpose);
 * - a remote URL does not ask for TLS (sslmode=require, verify-ca or verify-full).
 * Messages name the host at most, never the user or password.
 */
export function checkDatabaseUrl(url, { production = false } = {}) {
  if (!url || !String(url).trim()) {
    throw new Error('DATABASE_URL is not set. Set it as an environment variable, or pass --env-file with a file outside the repo (see docs/CIVIC_DB.md).');
  }
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(u.protocol)) throw new Error('DATABASE_URL must start with postgres:// or postgresql://');
  const local = isLocalHost(u.hostname);
  if (production && local) throw new Error(`--production was given but DATABASE_URL points to this machine (${u.hostname}). Refusing: production is the hosted database.`);
  if (!production && !local) throw new Error(`DATABASE_URL points to a hosted database (${u.hostname}). Add --production if you mean to write there.`);
  const sslmode = u.searchParams.get('sslmode');
  if (!local && !['require', 'verify-ca', 'verify-full'].includes(sslmode)) {
    throw new Error('A hosted DATABASE_URL must include sslmode=require (Neon connection strings include it).');
  }
  return { host: u.hostname, database: u.pathname.replace(/^\//, ''), local };
}

/**
 * node-postgres 8 already treats sslmode=require as verify-full (certificate and host name checked)
 * and prints a warning saying so. Spell out verify-full so the behaviour is explicit and the
 * warning goes away. Neon's certificates are publicly trusted, so verify-full works there.
 */
export function withVerifyFull(url) {
  const u = new URL(url);
  if (u.searchParams.get('sslmode') === 'require') u.searchParams.set('sslmode', 'verify-full');
  return u.toString();
}

/** Wraps a node-postgres client in the small interface the loader uses: query(text, params) and exec(sql). */
export async function connectPg(url) {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: withVerifyFull(url), application_name: 'gusii-daily-civic-loader' });
  await client.connect();
  return {
    query: (text, params) => client.query(text, params),
    exec: (sql) => client.query(sql),
    close: () => client.end(),
  };
}

/** Same interface over a PGlite instance (tests). */
export function wrapPglite(db) {
  return {
    query: (text, params) => db.query(text, params),
    exec: (sql) => db.exec(sql),
    close: () => db.close(),
  };
}

export function parseFlags(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const value = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null;
  };
  return { has: (f) => flags.has(f), value };
}

export const URL_KEYS = ['DATABASE_URL', 'DATABASE_URL_UNPOOLED'];

/**
 * Reads DATABASE_URL and DATABASE_URL_UNPOOLED from a dotenv file into env (other keys are ignored).
 * Variables already set in the environment win. Refuses a file inside the repo. Returns the names
 * it set, never the values.
 */
export function loadEnvFile(file, { env = process.env, repoRoot } = {}) {
  const abs = path.resolve(file);
  if (repoRoot) {
    const rel = path.relative(path.resolve(repoRoot), abs);
    if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('--env-file must be outside the repo; keep connection strings out of Git.');
  }
  if (!fs.existsSync(abs)) throw new Error('--env-file: file not found.');
  const set = [];
  for (const raw of fs.readFileSync(abs, 'utf8').split(/\r?\n/)) {
    const m = raw.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || !URL_KEYS.includes(m[1])) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (env[m[1]] === undefined || env[m[1]] === '') {
      env[m[1]] = v;
      set.push(m[1]);
    }
  }
  return set;
}

/** Picks the URL for a task: migrations prefer the unpooled (direct) URL; loads and exports use DATABASE_URL. */
export function pickDatabaseUrl(env = process.env, { unpooled = false } = {}) {
  if (unpooled && env.DATABASE_URL_UNPOOLED) return { url: env.DATABASE_URL_UNPOOLED, name: 'DATABASE_URL_UNPOOLED' };
  return { url: env.DATABASE_URL, name: 'DATABASE_URL' };
}
