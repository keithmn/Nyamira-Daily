// Applies an editor approvals file (from review-alerts.mjs) to src/data/alerts.json. Dry run unless --write.
//
//   node scripts/alerts/import-alerts.mjs <approvals.json> [--write] [--file src/data/alerts.json]
//
// Accepted alerts become status approved with approved_by set to the editor code; rejected ones become rejected.
// A decision applies only if the alert is still a draft and its text is unchanged since the editor read it
// (the content check must match). No self-approval unless the decision is marked solo_founder.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALERTS_FILE, checkEditor, selfApproval, readJson, writeJson, argOf } from './lib.mjs';
import { contentHash, validateAlerts, sortAlerts } from '../../src/lib/assembly-alerts.js';

export function applyApprovals(alerts, approvals, now = new Date()) {
  const at = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const byId = new Map(alerts.map((a) => [a.id, a]));
  const applied = []; const skipped = [];
  for (const d of approvals.decisions ?? []) {
    const a = byId.get(d.id);
    if (!a) { skipped.push({ id: d.id, reason: 'no such alert' }); continue; }
    try { checkEditor(d.editor); } catch (e) { skipped.push({ id: d.id, reason: e.message }); continue; }
    if (a.status !== 'draft') { skipped.push({ id: d.id, reason: `already ${a.status}` }); continue; }
    if (d.content_hash !== contentHash(a)) { skipped.push({ id: d.id, reason: 'the text changed after the editor read it; review it again' }); continue; }
    if (d.decision === 'accept') {
      if (selfApproval(a, d.editor, d.solo_founder)) { skipped.push({ id: d.id, reason: 'self-approval is not allowed' }); continue; }
      byId.set(d.id, { ...a, status: 'approved', approved_by: d.editor, approved_at: at });
      applied.push({ id: d.id, decision: 'approved', editor: d.editor, solo_founder: Boolean(d.solo_founder) });
    } else if (d.decision === 'reject') {
      byId.set(d.id, { ...a, status: 'rejected', approved_by: 'none' });
      applied.push({ id: d.id, decision: 'rejected', editor: d.editor });
    } else skipped.push({ id: d.id, reason: `unknown decision ${d.decision}` });
  }
  const merged = sortAlerts([...byId.values()]);
  const errors = validateAlerts(merged);
  if (errors.length) throw new Error('The result would be invalid:\n' + errors.slice(0, 10).join('\n'));
  return { merged, applied, skipped };
}

export function main(args = process.argv.slice(2)) {
  const approvalsPath = args.find((a) => !a.startsWith('--') && a !== argOf('--file', args));
  if (!approvalsPath) throw new Error('Usage: node scripts/alerts/import-alerts.mjs <approvals.json> [--write]');
  const file = argOf('--file', args) ?? ALERTS_FILE;
  const data = readJson(file, null);
  if (!data) throw new Error(`${file} not found. Run build-alerts.mjs first.`);
  const { merged, applied, skipped } = applyApprovals(data.alerts, readJson(approvalsPath, { decisions: [] }));
  for (const a of applied) console.log(`${args.includes('--write') ? 'Applied' : 'Would apply'} ${a.id}: ${a.decision} by ${a.editor}${a.solo_founder ? ' (solo founder, logged)' : ''}`);
  for (const s of skipped) console.log(`Skipped ${s.id}: ${s.reason}`);
  if (!applied.length) console.log('Nothing to apply.');
  if (args.includes('--write') && applied.length) { writeJson(file, { ...data, alerts: merged }); console.log(`Wrote ${path.relative(process.cwd(), file)}`); }
  else if (applied.length) console.log('Dry run. Add --write to save.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { try { main(); } catch (e) { console.error(e.message); process.exit(1); } }
