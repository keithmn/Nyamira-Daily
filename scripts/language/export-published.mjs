// Export the published-source Ekegusii records (Hyman & Nyamwaro 2023, CC BY 4.0) for the AI training framework
// (decision #165). These are NOT speaker data: they carry no consent flags, because the paper is openly licensed,
// and every line keeps its citation, page and licence. Speaker-consented entries are exported only by
// scripts/knowledge/export-training.mjs and never mixed into this output.
//   node scripts/language/export-published.mjs     writes dist-training/published/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const doc = JSON.parse(readFileSync(root + 'data-src/language/published/hyman-nyamwaro-2023.json', 'utf8'));
const cite = `${doc.source.citation}, p.`;
const meta = (r) => ({ source: r.source, page: r.page, licence: doc.source.licence, source_type: 'published-grammar', speaker_data: false, reviewed: r.reviewed });
const forms = doc.records.filter((r) => r.kind === 'verb-form');
const tones = doc.records.filter((r) => r.kind === 'tone-pattern');
const tams = doc.records.filter((r) => r.kind === 'tam');

const rag = [
  ...forms.map((r) => ({ id: r.id, text: `Ekegusii verb form: ${r.ekegusii} means "${r.gloss_en}"${r.tone_pattern ? ` (tone pattern ${r.tone_pattern})` : ''}${r.note ? `. ${r.note}` : ''}. Source: ${cite}${r.page}.`, ...meta(r) })),
  ...tones.map((r) => ({ id: r.id, text: `Ekegusii stem tone pattern ${r.id} (${r.name}): on a H root ${r.H_root}, on a toneless root ${r.nonH_root}; context: ${r.context}. Source: ${cite}${r.page}, Table 1.`, ...meta(r) })),
  ...tams.map((r) => ({ id: r.id, text: `Ekegusii tense-aspect-mood (TAM): ${r.name}. Source: ${cite}${r.page}, ${r.table}.`, ...meta(r) })),
];

const sentences = forms.map((r) => ({ id: r.id, ekegusii: r.ekegusii, english: r.gloss_en, ...meta(r) }));

const finetune = forms.map((r) => ({
  messages: [
    { role: 'user', content: `What does the Ekegusii verb form "${r.ekegusii}" mean in English?` },
    { role: 'assistant', content: `"${r.gloss_en}". Source: ${cite}${r.page}.` },
  ],
  ...meta(r),
}));

const out = root + 'dist-training/published/';
mkdirSync(out, { recursive: true });
const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
writeFileSync(out + 'rag.jsonl', jsonl(rag));
writeFileSync(out + 'sentences.jsonl', jsonl(sentences));
writeFileSync(out + 'finetune.jsonl', jsonl(finetune));
console.log(`published export: ${rag.length} retrieval chunks, ${sentences.length} sentence pairs, ${finetune.length} instruction pairs -> dist-training/published/`);
