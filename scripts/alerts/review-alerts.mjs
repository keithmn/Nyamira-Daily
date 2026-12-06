// Editor review of draft alerts. Decisions go to an approvals file OUTSIDE the repo; import-alerts.mjs applies them.
//
//   node scripts/alerts/review-alerts.mjs list                         # drafts waiting
//   node scripts/alerts/review-alerts.mjs show <id>                    # the text, the source link, the content check
//   node scripts/alerts/review-alerts.mjs accept <id> --editor ed-ana [--solo-founder] [--note "..."]
//   node scripts/alerts/review-alerts.mjs reject <id> --editor ed-ana --note "why"
// Options: --file <alerts.json>  --approvals <approvals.json> (default: C:\Users\Master_007\GusiiData\alerts\approvals.json)
//
// Before accepting, open the source link and check every sentence against the document. An editor may not accept an alert
// they drafted (edited by hand) themselves, unless the founder works alone: --solo-founder, which is written in the log.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ALERTS_FILE, defaultApprovalsFile, assertOutsideRepo, checkEditor, selfApproval, readJson, writeJson, argOf } from './lib.mjs';
import { contentHash, longDate, COUNTY_NAME, KIND_LABEL } from '../../src/lib/assembly-alerts.js';

export function decide({ alerts, approvals, id, decision, editor, soloFounder = false, note = null, now = new Date() }) {
  checkEditor(editor);
  const alert = alerts.find((a) => a.id === id);
  if (!alert) throw new Error(`No alert with id ${id}.`);
  if (alert.status !== 'draft') throw new Error(`${id} is already ${alert.status}; only drafts are reviewed.`);
  if (!['accept', 'reject'].includes(decision)) throw new Error('decision must be accept or reject');
  if (decision === 'accept' && selfApproval(alert, editor, soloFounder)) throw new Error(`${editor} drafted ${id} and may not approve it. Ask a second editor, or use --solo-founder (it is logged).`);
  if (decision === 'reject' && !note) throw new Error('A rejection needs a --note saying why.');
  const entry = { id, decision, editor, solo_founder: Boolean(soloFounder && alert.drafted_by === editor) || undefined, note: note || undefined, content_hash: contentHash(alert), at: now.toISOString().replace(/\.\d+Z$/, 'Z') };
  const kept = (approvals.decisions ?? []).filter((d) => d.id !== id);
  return { ...approvals, schema: 1, decisions: [...kept, entry] };
}

export function describe(a) {
  return [`${a.id}  [${KIND_LABEL[a.kind]}, ${COUNTY_NAME[a.county]}]  ${a.date}`, `  ${a.title}`, '', `  ${a.summary}`, '',
    a.when ? `  When: ${a.when}` : null, a.where ? `  Where: ${a.where}` : null,
    `  Source: ${a.source_document.title}`, `  Link: ${a.source_document.url}`, a.source_document.page ? `  Page: ${a.source_document.page}` : null,
    `  Drafted by: ${a.drafted_by}   Content check: ${contentHash(a)}`].filter((x) => x !== null).join('\n');
}

export function main(args = process.argv.slice(2)) {
  const [cmd, id] = args;
  const file = argOf('--file', args) ?? ALERTS_FILE;
  const alerts = readJson(file, { alerts: [] }).alerts;
  const approvalsPath = assertOutsideRepo(argOf('--approvals', args) ?? defaultApprovalsFile(), 'The approvals file');
  const approvals = readJson(approvalsPath, { schema: 1, decisions: [] });
  if (cmd === 'list') {
    const drafts = alerts.filter((a) => a.status === 'draft');
    const decided = new Set(approvals.decisions.map((d) => d.id));
    if (!drafts.length) return console.log('No drafts waiting.');
    for (const a of drafts) console.log(`${decided.has(a.id) ? '[decided] ' : '          '}${a.id}  ${COUNTY_NAME[a.county].padEnd(17)} ${a.kind.padEnd(21)} ${a.date}  ${a.title}`);
    return console.log(`\n${drafts.length} draft(s). ${drafts.filter((a) => decided.has(a.id)).length} with a decision waiting for import-alerts.mjs.`);
  }
  if (cmd === 'show') {
    const a = alerts.find((x) => x.id === id);
    if (!a) throw new Error(`No alert with id ${id}.`);
    return console.log(describe(a));
  }
  if (cmd === 'accept' || cmd === 'reject') {
    const next = decide({ alerts, approvals, id, decision: cmd, editor: argOf('--editor', args), soloFounder: args.includes('--solo-founder'), note: argOf('--note', args) });
    writeJson(approvalsPath, next);
    return console.log(`${cmd === 'accept' ? 'Accepted' : 'Rejected'} ${id}. Saved to ${approvalsPath}. Now run: node scripts/alerts/import-alerts.mjs ${approvalsPath} --write`);
  }
  console.log('Usage: review-alerts.mjs list | show <id> | accept <id> --editor <code> | reject <id> --editor <code> --note "why"');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { try { main(); } catch (e) { console.error(e.message); process.exit(1); } }
