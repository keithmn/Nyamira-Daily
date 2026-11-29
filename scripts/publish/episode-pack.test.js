import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPack, checkChapters, parseCues, speakerLabels, resolveLinks, toSeconds, main, SITE } from './episode-pack.mjs';

// Synthetic caption files only: made-up English lines and placeholder text for the Ekegusii track (never real Ekegusii)
const srt = `1\n00:00:00,000 --> 00:00:03,500\nNarrator: We went to see the clinic.\n\n2\n00:00:03,600 --> 00:00:07,000\nThe roof was finished.\n`;
const vtt = `WEBVTT\n\n00:00.000 --> 00:03.500\n<v Narrator>[guz placeholder line 1]\n\n00:03.600 --> 00:07.000\n[guz placeholder line 2]\n`;
const meta = (over = {}) => ({
  id: 'v-test', title: 'A test video', summary: 'What we went to see.', published_on: '2026-12-01', youtube_id: 'abcdefghijk', duration: '6:30',
  places: ['nym-f0006'], wards: ['manga'], money: ['2025-26', 'track'],
  chapters: [{ at: '0:00', title: 'Why' }, { at: '0:45', title: 'Budget' }, { at: '3:10', title: 'Found' }],
  sources: [{ title: 'Budget', url: 'https://example.org/b.pdf', date: '2025-06-30', evidence: 'official' }],
  tags: ['health'], credits: [{ role: 'Camera', name: 'Field team' }], consent: 'Everyone shown agreed to appear.',
  speakers_consented: ['Narrator'], captions: { en: 'c.en.srt', guz: 'c.guz.vtt' }, ...over,
});
function dir(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ep-'));
  for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(d, n), t);
  return d;
}

test('ids become site links; unknown ids are problems', () => {
  const { links, problems } = resolveLinks({ places: ['NYM-F0006', 'nope'], wards: ['manga', 'atlantis'], money: ['2025-26', 'track', 'lottery'] });
  assert.deepEqual(links.map((l) => l.href), ['/counties/places/nym-f0006/', '/counties/wards/manga/', '/counties/nyamira/money/2025-26/', '/counties/nyamira/money/spending/']);
  assert.equal(problems.length, 3);
});

test('chapters follow YouTube rules', () => {
  assert.equal(toSeconds('1:02:03'), 3723);
  assert.deepEqual(checkChapters(meta().chapters, '6:30'), []);
  assert.ok(checkChapters([{ at: '0:05', title: 'a' }, { at: '0:30', title: 'b' }, { at: '1:00', title: 'c' }]).some((p) => /0:00/.test(p)));
  assert.ok(checkChapters([{ at: '0:00', title: 'a' }, { at: '0:05', title: 'b' }, { at: '1:00', title: 'c' }]).some((p) => /10 seconds/.test(p)));
  assert.ok(checkChapters([{ at: '0:00', title: 'a' }, { at: '1:00', title: 'b' }]).some((p) => /at least 3/.test(p)));
  assert.ok(checkChapters(meta().chapters, '2:00').some((p) => /after the end/.test(p)));
});

test('caption timings and speaker labels', () => {
  const { cues, problems } = parseCues(srt);
  assert.equal(cues.length, 2); assert.deepEqual(problems, []);
  assert.deepEqual(speakerLabels(cues), ['Narrator']);
  assert.deepEqual(speakerLabels(parseCues(vtt).cues), ['Narrator']);
  const bad = parseCues('1\n00:00:05,000 --> 00:00:04,000\nx\n\n2\n00:00:03,000 --> 00:00:06,000\nJOHN DOE: hi\n');
  assert.ok(bad.problems.some((p) => /ends before/.test(p)));
  assert.ok(bad.problems.some((p) => /overlaps/.test(p)));
  assert.deepEqual(speakerLabels(bad.cues), ['JOHN DOE']);
});

test('a complete episode makes a ready pack with every file', () => {
  const d = dir({ 'c.en.srt': srt, 'c.guz.vtt': vtt });
  const pack = buildPack(meta(), d, []);
  assert.deepEqual(pack.problems, []);
  const f = pack.files;
  for (const n of ['description.txt', 'chapters.txt', 'tags.txt', 'pinned-comment.txt', 'caption-check.md', 'site-entry.json', 'sheet-row.csv']) assert.ok(f[n], n);
  assert.match(f['description.txt'], new RegExp(`${SITE}/about/contribute/`));
  assert.match(f['description.txt'], /evidence: Official/);
  assert.match(f['description.txt'], /\/counties\/wards\/manga\//);
  assert.match(f['description.txt'], /agreed to appear/);
  assert.match(f['chapters.txt'], /^0:00 Why/);
  assert.ok(f['tags.txt'].length <= 501);
  assert.match(f['pinned-comment.txt'], /\/stories\/videos\/v-test\//);
  assert.match(f['caption-check.md'], /TODO\(guz-reviewer\)/);
  const entry = JSON.parse(f['site-entry.json']);
  assert.deepEqual(Object.keys(entry), ['id', 'title', 'youtube_id', 'published_on', 'places', 'links', 'summary']);
  assert.match(f['sheet-row.csv'], /^video_id,title,youtube_id,published_on,places,links,summary,reviewed_by\n/);
  assert.doesNotMatch(f['description.txt'], /non-profit|open-source AI/i);
});

test('missing Ekegusii captions and unconsented speaker labels block the pack', () => {
  const d = dir({ 'c.en.srt': srt.replace('Narrator:', 'Mary Example:') });
  const pack = buildPack(meta({ sources: [] }), d, []);
  assert.ok(pack.problems.some((p) => /Ekegusii captions missing/.test(p)));
  assert.ok(pack.problems.some((p) => /not on the consented list: Mary Example/.test(p)));
  assert.ok(pack.problems.some((p) => /source/.test(p)));
  assert.match(pack.files['caption-check.md'], /NOT READY/);
});

test('the command writes the pack and the example metadata is flagged not ready', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'out-'));
  const code = main(['data-src/episodes/example.json', '--out', out]);
  assert.equal(code, 1, 'example has no caption files');
  assert.ok(fs.existsSync(path.join(out, 'v-example', 'description.txt')));
});
