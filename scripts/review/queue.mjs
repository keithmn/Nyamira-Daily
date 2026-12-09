// One review queue for everything that needs a person's decision (decision #140).
// Items come from three places: speaker submissions pulled into data-src/language/review/, field visits added to
// data-src/review/items.json, and anything added by hand with `add`. Nothing here publishes; a decision only records
// who decided and when. Items never carry names, phone numbers or photos.
//   node scripts/review/queue.mjs list                          open items, by kind
//   node scripts/review/queue.mjs add <kind> <ref> "<summary>"   add an item
//   node scripts/review/queue.mjs decide <id> accepted|rejected <reviewer initials> "<note>"
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const FILE = root + 'data-src/review/items.json';
const LANG_DIR = root + 'data-src/language/review/';

function load() {
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { note: 'Review decisions. Records who decided and when; nothing here publishes.', items: [] };
}
function save(doc) { writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n'); }

// Speaker submissions are read from the language review files, so they are never copied into this queue by hand.
export function languageItems() {
  if (!existsSync(LANG_DIR)) return [];
  return readdirSync(LANG_DIR).filter((f) => f.endsWith('.json')).flatMap((f) => {
    const doc = JSON.parse(readFileSync(LANG_DIR + f, 'utf8'));
    return (doc.submissions ?? []).filter((s) => s.status === 'submitted').map((s) => ({
      id: `lang:${doc.form}:${s.kobo_id}`, kind: 'speaker-submission', ref: s.kobo_id, form: doc.form, submitted: s.submitted ?? null, status: 'open',
    }));
  });
}

export function openCounts(doc = load()) {
  const counts = {};
  for (const i of [...languageItems(), ...doc.items.filter((x) => x.status === 'open')]) counts[i.kind] = (counts[i.kind] ?? 0) + 1;
  return counts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, ...rest] = process.argv.slice(2);
  const doc = load();
  if (cmd === 'list' || !cmd) {
    const counts = openCounts(doc);
    console.log('open items by kind:', Object.keys(counts).length ? counts : 'none');
    for (const i of [...languageItems(), ...doc.items.filter((x) => x.status === 'open')]) console.log(`  ${i.id}  ${i.kind}  ${i.summary ?? i.form ?? ''}`);
  } else if (cmd === 'add') {
    const [kind, ref, summary] = rest;
    if (!kind || !ref || !summary) throw new Error('usage: add <kind> <ref> "<summary>"');
    const id = `${kind}:${ref}`;
    if (doc.items.some((i) => i.id === id)) throw new Error(`${id} already in the queue`);
    doc.items.push({ id, kind, ref, summary, status: 'open', added: new Date().toISOString().slice(0, 10) });
    save(doc); console.log(`added ${id}`);
  } else if (cmd === 'decide') {
    const [id, decision, reviewer, note] = rest;
    if (!['accepted', 'rejected'].includes(decision)) throw new Error('decision must be accepted or rejected');
    if (!reviewer) throw new Error('reviewer initials are required');
    const item = doc.items.find((i) => i.id === id);
    if (!item) throw new Error(`${id} is not a manual item; language submissions are decided in their review files`);
    Object.assign(item, { status: decision, reviewer, decided: new Date().toISOString().slice(0, 10), note: note ?? '' });
    save(doc); console.log(`${id} ${decision} by ${reviewer}`);
  } else {
    throw new Error(`unknown command ${cmd}`);
  }
}
