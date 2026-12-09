#!/usr/bin/env node
/**
 * Cloudflare Pages size guard. Run after a build:
 *
 *   node scripts/check-dist-size.mjs [DIR]        # default DIR is dist
 *   (--warn-files N and --fail-files N lower the thresholds; used by the tests)
 *
 * Cloudflare Pages allows at most 20,000 files per deployment and 25 MiB per file. This counts files and bytes
 * in the build output, warns at 18,000 files, fails at 19,500 files or when any single file is over 24 MiB, and
 * reports the biggest directories and how many files are redirect stubs (Astro's tiny meta-refresh pages, each
 * one a file that counts against the 20,000 limit).
 */
import { readdirSync, statSync, openSync, readSync, closeSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITS = {
  maxFiles: 20000, // Cloudflare Pages hard limit
  warnFiles: 18000,
  failFiles: 19500,
  maxFileBytes: 25 * 1024 * 1024, // Cloudflare Pages hard limit
  failFileBytes: 24 * 1024 * 1024,
};
const STUB_MAX_BYTES = 2048;

function isRedirectStub(path, size) {
  if (size > STUB_MAX_BYTES || !path.endsWith('.html')) return false;
  const fd = openSync(path, 'r');
  try {
    const buf = Buffer.alloc(size);
    readSync(fd, buf, 0, size, 0);
    return /http-equiv=["']?refresh/i.test(buf.toString('utf8'));
  } finally { closeSync(fd); }
}

/** Walk a folder and gather the numbers. Pure of side effects apart from reading. */
export function measure(root) {
  const files = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else if (e.isFile()) files.push({ path: p, size: statSync(p).size });
    }
  }
  const dirCounts = new Map();
  let bytes = 0, stubs = 0;
  const big = [];
  for (const f of files) {
    bytes += f.size;
    const rel = relative(root, f.path).replace(/\\/g, '/');
    const parts = rel.split('/');
    const top = parts.length > 1 ? parts[0] : '(root)';
    const d = dirCounts.get(top) ?? { files: 0, bytes: 0, stubs: 0 };
    d.files++; d.bytes += f.size;
    if (isRedirectStub(f.path, f.size)) { stubs++; d.stubs++; }
    dirCounts.set(top, d);
    if (f.size > LIMITS.failFileBytes) big.push({ rel, size: f.size });
  }
  const biggestFile = files.reduce((m, f) => (f.size > m.size ? f : m), { size: 0, path: '' });
  return {
    files: files.length, bytes, stubs, big,
    biggestFile: { rel: biggestFile.path ? relative(root, biggestFile.path).replace(/\\/g, '/') : '', size: biggestFile.size },
    dirs: [...dirCounts].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.files - a.files),
  };
}

/** Turn numbers into a verdict: { level: 'ok' | 'warn' | 'fail', messages }. */
export function judge(m, limits = LIMITS) {
  const messages = [];
  let level = 'ok';
  if (m.files >= limits.failFiles) { level = 'fail'; messages.push(`FAIL: ${m.files} files is at or over ${limits.failFiles} (Cloudflare Pages allows ${limits.maxFiles})`); }
  else if (m.files >= limits.warnFiles) { level = 'warn'; messages.push(`WARN: ${m.files} files is at or over ${limits.warnFiles} (Cloudflare Pages allows ${limits.maxFiles}; the check fails at ${limits.failFiles})`); }
  for (const b of m.big) { level = 'fail'; messages.push(`FAIL: ${b.rel} is ${(b.size / 1048576).toFixed(1)} MiB, over ${limits.failFileBytes / 1048576} MiB (Cloudflare Pages allows ${limits.maxFileBytes / 1048576})`); }
  return { level, messages };
}

export function report(m, root) {
  const mib = (n) => (n / 1048576).toFixed(1);
  const lines = [
    `check-dist-size: ${root}`,
    `  files: ${m.files} of ${LIMITS.maxFiles} allowed (warn ${LIMITS.warnFiles}, fail ${LIMITS.failFiles})`,
    `  total size: ${mib(m.bytes)} MiB`,
    `  biggest file: ${m.biggestFile.rel || '(none)'} (${mib(m.biggestFile.size)} MiB; limit ${LIMITS.maxFileBytes / 1048576} MiB, fail over ${LIMITS.failFileBytes / 1048576} MiB)`,
    `  redirect stubs: ${m.stubs} (${m.files ? ((m.stubs / m.files) * 100).toFixed(1) : '0.0'}% of files)`,
    '  biggest directories by file count:',
  ];
  for (const d of m.dirs.slice(0, 8)) lines.push(`    ${d.name}: ${d.files} files, ${mib(d.bytes)} MiB, ${d.stubs} redirect stubs`);
  return lines.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'dist'));
  if (!existsSync(root)) {
    console.error(`check-dist-size: ${root} does not exist. Build first (npm run build).`);
    process.exit(1);
  }
  const m = measure(root);
  console.log(report(m, root));
  const flag = (n) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : undefined; };
  const { level, messages } = judge(m, { ...LIMITS, warnFiles: flag('--warn-files') ?? LIMITS.warnFiles, failFiles: flag('--fail-files') ?? LIMITS.failFiles });
  for (const msg of messages) (level === 'fail' ? console.error : console.warn)(msg);
  process.exitCode = level === 'fail' ? 1 : 0;
}
