// Build speaking-prompt cells from the paper's TAM list (decision #166). A cell is one TAM × one verb, shown to a
// speaker as a full English sentence, so the speaker must give a finite Ekegusii form, not an infinitive.
// Inputs: data-src/language/published/hyman-nyamwaro-2023.json (the 24 TAMs, Table A.1) and the English frames here.
// Outputs: data-src/language/foundation/cells.json (for review) and data-src/language/prompts.csv (for the form).
//   node scripts/language/build-cells.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const paper = JSON.parse(readFileSync(root + 'data-src/language/published/hyman-nyamwaro-2023.json', 'utf8'));
const tams = paper.records.filter((r) => r.kind === 'tam');

// English frames for each TAM, with {v} the verb, {vp} past, {vi} -ing, {vn} past participle and {o} the object.
// Every frame is a complete finite sentence with a subject. The paper's Table A.1 name is kept as the TAM id.
const FRAMES = {
  'Habitual': 'We usually {v} the {o}.',
  'Present': 'We are {vi} the {o} right now.',
  'Progressive': 'We are {vi} the {o} at this moment.',
  'Perfect': 'We have {vn} the {o}.',
  'Past1': 'We {vp} the {o} today.',
  'Past2': 'We {vp} the {o} yesterday.',
  'Past3': 'We {vp} the {o} a few days ago.',
  'Past4': 'We {vp} the {o} a long time ago.',
  'Generic': 'We {v} the {o}, as people always do.',
  "Perfect 'since'": 'It has been a while since we {vp} the {o}.',
  'Perfect Inverse': 'The {o} has been {vn} by us.',
  'Past12 Inverse': 'The {o} was {vn} by us today or yesterday.',
  'Past234 Inverse': 'The {o} was {vn} by us a few days ago or longer.',
  'Future1=Prog': 'We will be {vi} the {o} tomorrow.',
  'Future234': 'We will {v} the {o} later.',
  'Imperative': 'Tell the group: {V} the {o}!',
  'Imperative +Object prefix': 'Tell the group: {V} it!',
  'Subjunctive': 'Let us {v} the {o}.',
  'Subjunctive +Object prefix': 'Let us {v} it.',
  'Should': 'We should {v} the {o}.',
  'Past23 consecutive': 'We {vp} the {o} and then we went home.',
  'Dubitative present': 'We might be {vi} the {o} now.',
  'Dubitative perfect': 'We might have {vn} the {o}.',
  'Infinitive': 'To {v} the {o} is our task.',
};

// Three verbs chosen to test the paper's root classes: toneless (throw), H root (cook), long-vowel CVVC (catch).
const VERBS = [
  { root_class: 'toneless root', v: 'throw', vp: 'threw', vi: 'throwing', vn: 'thrown', o: 'stone' },
  { root_class: 'H root', v: 'cook', vp: 'cooked', vi: 'cooking', vn: 'cooked', o: 'food' },
  { root_class: 'long vowel CVVC root', v: 'catch', vp: 'caught', vi: 'catching', vn: 'caught', o: 'fish' },
];
const OBJECT_PREFIX_TAMS = new Set(['Imperative +Object prefix', 'Subjunctive +Object prefix']);

const cells = [];
for (const tam of tams) {
  const frame = FRAMES[tam.name];
  if (!frame) throw new Error(`no English frame for TAM ${tam.name}`);
  for (const verb of VERBS) {
    const sentence = frame
      .replace('{V}', verb.v[0].toUpperCase() + verb.v.slice(1))
      .replace('{vp}', verb.vp).replace('{vi}', verb.vi).replace('{vn}', verb.vn)
      .replace('{v}', verb.v).replace('{o}', verb.o);
    const sentenceFinal = OBJECT_PREFIX_TAMS.has(tam.name) ? sentence.replace(`the ${verb.o}`, 'it') : sentence;
    cells.push({
      cell_id: `${tam.id}-${verb.v}`,
      tam: tam.name,
      tam_ref: 'Hyman & Nyamwaro 2023, Table A.1',
      root_class: verb.root_class,
      verb: verb.v,
      english_prompt: sentenceFinal,
      object_prefix: OBJECT_PREFIX_TAMS.has(tam.name) ? 'yes' : 'no',
      expected_tone_pattern: null,
      expected_tone_note: 'To be assigned by a linguist from Table A.1 and Table 1 (not guessed here).',
    });
  }
}

const dir = root + 'data-src/language/foundation/';
mkdirSync(dir, { recursive: true });
writeFileSync(dir + 'cells.json', JSON.stringify({ note: 'Speaking-prompt cells: one TAM × one verb. Expected tone is left null until a linguist assigns it.', count: cells.length, cells }, null, 1) + '\n');

// prompts.csv for the translate form: same columns as before, plus the cell columns the reviewer needs.
const csv = (s) => (/[",]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const head = 'key,prompt_id,batch,part,seq,prompt_en,prompt_sw,domain,bank_version,tam,root_class,object_prefix,cell_id';
const version = new Date().toISOString().slice(0, 10).split('-').join('') + '02';
const rows = cells.map((c, n) => {
  const batch = Math.floor(n / 30) + 1, within = n % 30, part = Math.floor(within / 10) + 1, seq = (within % 10) + 1;
  return [`${batch}-${(part - 1) * 10 + seq}`, `guz-cel-${String(n + 1).padStart(6, '0')}`, batch, part, seq, c.english_prompt, '', 'speaking cells', version, c.tam, c.root_class, c.object_prefix, c.cell_id].map(csv).join(',');
});
writeFileSync(root + 'data-src/language/prompts.csv', head + '\n' + rows.join('\n') + '\n');
console.log(`${cells.length} cells (${tams.length} TAMs × ${VERBS.length} verbs), ${Math.ceil(cells.length / 30)} batches -> cells.json and prompts.csv`);
