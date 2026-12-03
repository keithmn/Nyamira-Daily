// Builds the KoboToolbox forms (XLSForm .xlsx) from the CSV sources in fieldwork/kobo/<form>/ (decision #115).
// The ward, place, road and market lists are added from the site's own data, so a form always offers today's places.
// No dependencies: a small XLSX writer (uncompressed ZIP) is included below.
// Usage: node scripts/fieldwork/build-forms.mjs [version] [--only <form>]   (version defaults to today, YYYYMMDD01)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import register from '../../src/data/ward-register.json' with { type: 'json' };
import { allPlaces as places } from '../../src/lib/places.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cli = process.argv.slice(2);
const onlyAt = cli.indexOf('--only');
const only = onlyAt >= 0 ? cli[onlyAt + 1] : null;
const version = cli.find((a, i) => !a.startsWith("--") && (onlyAt < 0 || i !== onlyAt + 1)) ?? new Date().toISOString().slice(0, 10).split('-').join('') + '01';

export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x !== ''));
}

// The land chain (decision #140): county -> constituency -> ward, from the IEBC ward register, both counties, alphabetical.
// Submitted values are codes: county key, constituency slug, ward slug. Cascading via choice_filter (county / constituency columns).
const byName = (a, b) => a.name.localeCompare(b.name);
const slugOf = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('-');
export const constituencySlug = slugOf;
const countyList = Object.entries(register.counties).map(([key, c]) => ({ key, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));
const chainRows = [
  ...countyList.map((c) => ({ list_name: 'county', name: c.key, label: c.name })),
  ...[...register.constituencies].sort((a, b) => register.counties[a.county].name.localeCompare(register.counties[b.county].name) || byName(a, b))
    .map((c) => ({ list_name: 'constituency', name: slugOf(c.name), label: c.name, county: c.county })),
  ...[...register.wards].sort(byName).map((w) => ({ list_name: 'ward', name: w.slug, label: w.name, constituency: slugOf(w.constituency), county: w.county })),
];
const short = (s) => (s.length > 90 ? s.slice(0, 88) + '…' : s);
const list = (name, items, newLabel) => [
  ...items.map((p) => [name, p.id, short(`${p.name} · ${p.code}`), p.wards.join(' ') || 'any']),
  [name, 'new', newLabel, 'any'],
];
const generated = {
  'place-visit': [...list('place', places.filter((p) => p.kind !== 'road'), 'Not on the list')],
  'road-check': [...list('road', places.filter((p) => p.kind === 'road'), 'Not on the list')],
  'market-prices': [...list('market', places.filter((p) => p.type === 'Market'), 'Not on the list')],
  'knowledge-survey': [],
  'speech-recording': [],
  // Written words, proverbs and stories (decision #138, docs/TEXT_SHARING.md). Gusii-wide, so no Nyamira ward list;
  // the form asks nothing about where the person lives. English labels only for now: TODO(guz-reviewer) add
  // label::Ekegusii (guz) and TODO(sw-reviewer) label::Kiswahili (sw) columns once a fluent speaker has written them.
  'text-share': [],
  // Kobo v3 helper forms (docs/KOBO_V3.md): registration and consent once (M0), translate a prompt (M4), free
  // sentences (M5). Only pseudonymous GU- codes and consent choices go to Kobo; names and phone numbers stay in the
  // encrypted register on the laptop (gusii-ai helpers add). helper-register gets the county and ward lists (chain).
  'helper-register': [],
  'translate-prompt': [],
  'free-sentences': [],
};
const titles = {
  'place-visit': 'Gusii Daily: place visit', 'road-check': 'Gusii Daily: road check',
  'market-prices': 'Gusii Daily: market prices', 'knowledge-survey': 'Gusii Daily: knowledge survey',
  'speech-recording': 'Gusii Daily: Ekegusii speech recording',
  'text-share': 'Gusii Daily: share a word, proverb or story',
  'helper-register': 'Gusii Daily helpers: register and consent',
  'translate-prompt': 'Gusii Daily helpers: translate a prompt',
  'free-sentences': 'Gusii Daily helpers: free sentences',
};
export const FORMS = Object.keys(generated);

// Slots: rows between `begin slots` (count in the name column) and `end slots` are written out once per slot, with
// {n} replaced by the slot number in every cell. Used by translate-prompt (10 prompts) and free-sentences (5 sentences),
// so each sitting is one flat submission (no repeat group): see docs/KOBO_V3.md, "Why fixed slots".
export function expandSlots(survey) {
  const out = []; let i = 0;
  while (i < survey.length) {
    const r = survey[i];
    if (r[0] !== 'begin slots') { if (r[0] === 'end slots') throw new Error('end slots without begin slots'); out.push(r); i++; continue; }
    const count = Number(r[1]);
    if (!Number.isInteger(count) || count < 1 || count > 30) throw new Error(`begin slots needs a count from 1 to 30, got ${r[1]}`);
    const end = survey.findIndex((x, j) => j > i && x[0] === 'end slots');
    if (end < 0) throw new Error('begin slots without end slots');
    const body = survey.slice(i + 1, end);
    for (let n = 1; n <= count; n++) out.push(...body.map((row) => row.map((c) => c.split('{n}').join(String(n)))));
    i = end + 1;
  }
  return out;
}

// One form as XLSForm sheets plus the .xlsx bytes. Pure apart from reading the CSV sources.
export function buildForm(form, formVersion = version) {
  if (!(form in generated)) throw new Error(`unknown form ${form}`);
  const dir = path.join(root, 'fieldwork', 'kobo', form);
  const survey = expandSlots(parseCsv(fs.readFileSync(path.join(dir, 'survey.csv'), 'utf8')));
  const choices = parseCsv(fs.readFileSync(path.join(dir, 'choices.csv'), 'utf8'));
  const settings = [['form_title', 'form_id', 'version', 'default_language'], [titles[form], `nd_${form.split('-').join('_')}`, formVersion, 'English (en)']];
  const extra = generated[form];
  const chain = survey.some((r) => r[0] === 'select_one county') ? chainRows : [];
  const [head, ...body] = choices;
  const header = [...head, ...['county', 'constituency'].filter((c) => chain.length && !head.includes(c))];
  const merged = [...body, ...extra.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))), ...chain].map((r) => (Array.isArray(r) ? Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])) : r));
  const choiceRows = [header, ...merged.map((r) => header.map((h) => r[h] ?? ''))];
  const sheets = { survey, choices: choiceRows, settings };
  return { sheets, bytes: xlsx(sheets) };
}

// --- minimal XLSX writer -------------------------------------------------------------------------
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const parts = []; const central = []; let offset = 0;
  for (const [name, content] of files) {
    const data = Buffer.from(content, 'utf8'); const nameBuf = Buffer.from(name, 'utf8'); const crc = crc32(data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    parts.push(local, nameBuf, data);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nameBuf.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, nameBuf); offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(central); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = (i) => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const sheetXml = (rows) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v === '' ? '' : `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
function xlsx(sheets) {
  const names = Object.keys(sheets);
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`],
    ...names.map((n, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheets[n])]),
  ]);
}

// --- build ---------------------------------------------------------------------------------------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (only && !(only in generated)) { console.error(`Unknown form ${only}. Forms: ${FORMS.join(', ')}`); process.exit(2); }
  for (const form of FORMS.filter((f) => !only || f === only)) {
    const out = path.join(root, 'fieldwork', 'kobo', `${form}.xlsx`);
    const { sheets, bytes } = buildForm(form, version);
    fs.writeFileSync(out, bytes);
    console.log(`${path.relative(root, out)}: ${sheets.survey.length - 1} questions, ${sheets.choices.length - 1} choices, version ${version}`);
  }
}
