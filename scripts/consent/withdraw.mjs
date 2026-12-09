// Apply a withdrawal of consent everywhere in the repository (decision #167).
// A contributor is identified only by their contributor code (GU-xxxx). The script removes that code's submissions
// from the language review files and marks matching language content withdrawn, then writes one log line with the
// code, the date and the counts. It never writes a name, phone number or the withdrawn text.
//   node scripts/consent/withdraw.mjs GU-0123            dry run: shows what would change
//   node scripts/consent/withdraw.mjs GU-0123 --apply    applies the change and logs it
import { readFileSync, writeFileSync, existsSync, readdirSync, appendFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const code = process.argv[2];
const APPLY = process.argv.includes('--apply');
if (!code || !/^GU-[A-Z0-9]{4,6}$/.test(code)) throw new Error('give a contributor code like GU-0123');

const REVIEW = root + 'data-src/language/review/';
const LOG = root + 'data-src/consent/withdrawals.log';
const CONTENT = root + 'src/content/language/';

let removed = 0;
if (existsSync(REVIEW)) {
  for (const f of readdirSync(REVIEW).filter((x) => x.endsWith('.json'))) {
    const doc = JSON.parse(readFileSync(REVIEW + f, 'utf8'));
    const keep = (doc.submissions ?? []).filter((s) => s.contributor_code !== code);
    const gone = (doc.submissions ?? []).length - keep.length;
    if (gone) {
      removed += gone;
      if (APPLY) { doc.submissions = keep; doc.count = keep.length; writeFileSync(REVIEW + f, JSON.stringify(doc, null, 1) + '\n'); }
    }
  }
}

let marked = 0;
if (existsSync(CONTENT)) {
  for (const f of readdirSync(CONTENT).filter((x) => x.endsWith('.md'))) {
    const text = readFileSync(CONTENT + f, 'utf8');
    if (text.includes(`contributorCode: ${code}`) && !/^withdrawn: true/m.test(text)) {
      marked++;
      if (APPLY) writeFileSync(CONTENT + f, text.replace(/^---\n/, () => '---\nwithdrawn: true\n'));
    }
  }
}

console.log(`${code}: ${removed} review submission(s) and ${marked} content entr${marked === 1 ? 'y' : 'ies'} ${APPLY ? 'withdrawn' : 'would be withdrawn (dry run)'}`);
if (APPLY) {
  mkdirSync(root + 'data-src/consent', { recursive: true });
  appendFileSync(LOG, `${new Date().toISOString().slice(0, 10)}\t${code}\tsubmissions removed ${removed}\tcontent withdrawn ${marked}\n`);
  console.log('logged to data-src/consent/withdrawals.log');
}
