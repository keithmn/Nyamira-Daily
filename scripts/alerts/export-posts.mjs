// Writes ready-to-paste post text for APPROVED alerts: WhatsApp Channel, X and Facebook. It never posts anything.
// Output goes OUTSIDE the repo (default C:\Users\Master_007\GusiiData\alerts\outbox\, or ALERTS_OUTBOX, or --out).
// English only. The Kiswahili slot in each file is for a native speaker: never machine-translate it.
//
//   node scripts/alerts/export-posts.mjs [--out <folder>] [--file src/data/alerts.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALERTS_FILE, defaultOutbox, assertOutsideRepo, readJson, argOf } from './lib.mjs';
import { approvedAlerts, postTexts } from '../../src/lib/assembly-alerts.js';

export function exportPosts(alerts, outDir) {
  const dir = assertOutsideRepo(outDir, 'The outbox');
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  for (const a of approvedAlerts(alerts)) {
    const t = postTexts(a);
    for (const [channel, text] of Object.entries(t)) {
      const f = path.join(dir, `${a.id}.${channel === 'x' ? 'x' : channel}.txt`);
      fs.writeFileSync(f, text); written.push(f);
    }
  }
  return written;
}
export function main(args = process.argv.slice(2)) {
  const alerts = readJson(argOf('--file', args) ?? ALERTS_FILE, { alerts: [] }).alerts;
  const out = argOf('--out', args) ?? defaultOutbox();
  const written = exportPosts(alerts, out);
  console.log(written.length ? `Wrote ${written.length} file(s) to ${path.resolve(out)}. Paste them by hand; nothing was posted.` : 'No approved alerts, so nothing to export.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { try { main(); } catch (e) { console.error(e.message); process.exit(1); } }
