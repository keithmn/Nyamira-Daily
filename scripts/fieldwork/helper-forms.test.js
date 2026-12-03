// Kobo v3 helper forms (docs/KOBO_V3.md): helper-register (M0), translate-prompt (M4), free-sentences (M5).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { buildForm, expandSlots, parseCsv, FORMS } from './build-forms.mjs';
import register from '../../src/data/ward-register.json' with { type: 'json' };

const HELPER_FORMS = ['helper-register', 'translate-prompt', 'free-sentences'];

// The builder writes an uncompressed ZIP: read its entries back from the local file headers.
function unzip(buf) {
  const out = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) {
    const size = buf.readUInt32LE(i + 18); const nameLen = buf.readUInt16LE(i + 26); const extra = buf.readUInt16LE(i + 28);
    const name = buf.subarray(i + 30, i + 30 + nameLen).toString('utf8');
    const start = i + 30 + nameLen + extra;
    out[name] = buf.subarray(start, start + size).toString('utf8');
    i = start + size;
  }
  return out;
}
const unxml = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function sheetRows(xml) {
  return [...xml.matchAll(/<row r="\d+">(.*?)<\/row>/g)].map((m) => {
    const cells = [];
    for (const c of m[1].matchAll(/<c r="([A-Z]+)\d+" t="inlineStr"><is><t xml:space="preserve">(.*?)<\/t><\/is><\/c>/g)) {
      let idx = 0; for (const ch of c[1]) idx = idx * 26 + ch.charCodeAt(0) - 64;
      cells[idx - 1] = unxml(c[2]);
    }
    return Array.from({ length: cells.length }, (_, k) => cells[k] ?? '');
  });
}
function readXlsx(bytes) {
  const files = unzip(bytes);
  const names = [...files['xl/workbook.xml'].matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
  return Object.fromEntries(names.map((n, i) => [n, sheetRows(files[`xl/worksheets/sheet${i + 1}.xml`])]));
}
const byName = (rows) => { const [h, ...b] = rows; return Object.fromEntries(b.filter((r) => r[h.indexOf('name')]).map((r) => [r[h.indexOf('name')], Object.fromEntries(h.map((k, i) => [k, r[i] ?? '']))])); };

test('the three helper forms are built, beside the older forms', () => {
  for (const f of [...HELPER_FORMS, 'text-share', 'place-visit']) assert.ok(FORMS.includes(f), f);
});

for (const form of HELPER_FORMS) {
  test(`${form}: a valid xlsx with survey, choices and settings, every choice list defined, consent version recorded`, () => {
    const { bytes } = buildForm(form, '2026120301');
    const wb = readXlsx(bytes);
    assert.deepEqual(Object.keys(wb), ['survey', 'choices', 'settings']);
    const [sh, ...sb] = wb.settings;
    assert.equal(sb[0][sh.indexOf('form_id')], `nd_${form.split('-').join('_')}`);
    assert.equal(sb[0][sh.indexOf('version')], '2026120301');
    const survey = wb.survey; const head = survey[0];
    const names = survey.slice(1).map((r) => r[head.indexOf('name')]).filter(Boolean);
    assert.equal(new Set(names).size, names.length, 'unique names');
    assert.ok(!survey.some((r) => /slots|\{n\}/.test(r.join(' '))), 'slots expanded');
    const lists = new Set(wb.choices.slice(1).map((r) => r[0]));
    for (const r of survey.slice(1)) {
      const m = /^select_(?:one|multiple) (\S+)$/.exec(r[0]);
      if (m) assert.ok(lists.has(m[1]), `${form}: choice list ${m[1]}`);
    }
    // begin and end groups balance
    let depth = 0; for (const r of survey.slice(1)) { if (r[0] === 'begin_group') depth++; if (r[0] === 'end_group') depth--; assert.ok(depth >= 0); }
    assert.equal(depth, 0);
    const calc = byName(survey);
    assert.equal(calc.consent_version.calculation, "'kobo-text-share-v2'");
    assert.equal(calc.form_kind.calculation, `'${form.replace('-', '_')}'`);
    // the contributor code is a GU- code, never a name or number
    assert.equal(calc.contributor_code.constraint, "regex(., '^GU-[A-Z0-9]{4,6}$')");
    // no question asks for a name, phone, email or ID number
    for (const n of names) assert.ok(!/(^|_)(name|phone|email|id_number|national_id|msisdn|mpesa)($|_)/.test(n), `${form}: ${n}`);
    // every free-text question blocks '@' and phone-like digit runs, or is the GU- code
    for (const r of survey.slice(1).filter((x) => x[0] === 'text')) {
      const c = r[head.indexOf('constraint')];
      assert.ok(c.includes("^GU-") || c.includes('${contributor_code}') || (c.includes("regex(., '@')") && c.includes('[0-9]')), `${form}: ${r[1]} constraint`);
    }
  });
}

test('helper-register: 18+ gate, wards from the register grouped by county, consent copied word for word from text-share v2', () => {
  const wb = readXlsx(buildForm('helper-register', 'x').bytes);
  const s = byName(wb.survey);
  assert.equal(s.adult_18.type, 'select_one yesno');
  for (const g of ['helper', 'home', 'consent']) assert.equal(s[g].relevant, "${adult_18}='yes'");
  assert.equal(s.home_ward.choice_filter, 'county=${home_county}');
  assert.equal(s.gender.required, 'no');
  const ch = wb.choices; const h = ch[0];
  const wards = ch.slice(1).filter((r) => r[0] === 'ward');
  assert.equal(wards.length, 65);
  assert.equal(wards.length, register.wards.length);
  assert.deepEqual(new Set(wards.map((r) => r[h.indexOf('county')])), new Set(['kisii', 'nyamira']));
  assert.ok(ch.slice(1).some((r) => r[0] === 'gender' && r[1] === 'prefer_not_to_say'));
  // the consent block: same keys, same wording as text-share v2
  const ts = parseCsv(fs.readFileSync('fieldwork/kobo/text-share/survey.csv', 'utf8'));
  const tsc = parseCsv(fs.readFileSync('fieldwork/kobo/text-share/choices.csv', 'utf8'));
  for (const n of ['consent_intro', 'consent_keep_review', 'consent_scopes', 'consent_withdraw', 'consent_council']) {
    assert.equal(s[n].label, ts.find((r) => r[1] === n)[2], n);
    assert.equal(s[n].type, ts.find((r) => r[1] === n)[0], n);
  }
  const scopes = (rows) => rows.filter((r) => r[0] === 'scopes').map((r) => [r[1], r[2]]);
  assert.deepEqual(scopes(ch.slice(1)), scopes(tsc));
  assert.equal(s.consent_scopes.required ?? '', '');
  assert.equal(s.consent_credit.type, 'select_one yesno');
  assert.equal(s.consent_credit.required, 'yes');
  // the only free text is the code and its check
  assert.deepEqual(wb.survey.slice(1).filter((r) => r[0] === 'text').map((r) => r[1]), ['contributor_code', 'contributor_code_check']);
});

test('translate-prompt: ten prompt slots pulled from prompts.csv, Ekegusii required unless cannot translate, no number runs', () => {
  const wb = readXlsx(buildForm('translate-prompt', 'x').bytes);
  const s = byName(wb.survey);
  for (let n = 1; n <= 10; n++) {
    assert.match(s[`prompt_id_${n}`].calculation, /^pulldata\('prompts', 'prompt_id', 'key', \$\{key_\d+\}\)$/);
    assert.equal(s[`key_${n}`].calculation, `concat(\${batch}, '-', (\${part} - 1) * 10 + ${n})`);
    assert.equal(s[`p${n}`].relevant, `\${prompt_id_${n}} != ''`);
    assert.equal(s[`text_guz_${n}`].required, 'yes');
    assert.equal(s[`text_guz_${n}`].relevant, `\${can_${n}} = 'yes'`);
    assert.match(s[`text_guz_${n}`].constraint, /string-length\(\.\) >= 2 and string-length\(\.\) <= 300/);
    assert.match(s[`text_guz_${n}`].constraint, /numbers and time' or not\(regex\(\., '\[0-9\]\{4,\}'\)\)/);
    for (const k of ['alt_text_guz', 'borrowed_words', 'confidence', 'dialect', 'read_from']) assert.ok(s[`${k}_${n}`], `${k}_${n}`);
  }
  assert.ok(!s.key_11);
  assert.match(s.rule_own_words.label, /never paste from Google Translate, an AI tool or the Bible/i);
  const can = wb.choices.slice(1).filter((r) => r[0] === 'can_translate').map((r) => r[1]);
  assert.deepEqual(can, ['yes', 'prompt_unclear', 'no_ekegusii_way', 'culturally_odd']);
  const parts = wb.choices.slice(1).filter((r) => r[0] === 'part').map((r) => r[1]);
  assert.deepEqual(parts, ['1', '2', '3']);
  const ex = parseCsv(fs.readFileSync('fieldwork/kobo/translate-prompt/prompts.example.csv', 'utf8'));
  assert.deepEqual(ex[0], ['key', 'prompt_id', 'batch', 'part', 'seq', 'prompt_en', 'prompt_sw', 'domain', 'bank_version']);
});

test('free-sentences: 12 topics, English meaning required, a real identifiable person is blocked', () => {
  const wb = readXlsx(buildForm('free-sentences', 'x').bytes);
  const s = byName(wb.survey);
  assert.equal(wb.choices.slice(1).filter((r) => r[0] === 'topic').length, 12);
  assert.equal(s.text_guz_1.required, '1 = 1');
  assert.equal(s.text_guz_2.required, '2 = 1');
  for (let n = 1; n <= 5; n++) {
    assert.equal(s[`translation_en_${n}`].required, 'yes');
    assert.equal(s[`translation_en_${n}`].relevant, `\${text_guz_${n}} != ''`);
  }
  assert.equal(s.real_person.constraint, ". = 'no'");
  assert.equal(s.real_person.required, 'yes');
});

test('slot expansion repeats the block and refuses broken markers', () => {
  const rows = [['type', 'name'], ['begin slots', '2'], ['text', 'a_{n}'], ['end slots', ''], ['note', 'b']];
  assert.deepEqual(expandSlots(rows).map((r) => r[1]), ['name', 'a_1', 'a_2', 'b']);
  assert.throws(() => expandSlots([['begin slots', '2'], ['text', 'x']]));
  assert.throws(() => expandSlots([['end slots', '']]));
  assert.throws(() => expandSlots([['begin slots', '0'], ['end slots', '']]));
});

test('text-share v2 is unchanged and still builds', () => {
  const s = byName(readXlsx(buildForm('text-share', 'x').bytes).survey);
  assert.match(s.consent_draft_note.label, /kobo-text-share-v2/);
  assert.equal(s.consent_scopes.type, 'select_multiple scopes');
});
