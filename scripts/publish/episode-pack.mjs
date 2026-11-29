// YouTube publishing pack for one video (decision #138). From the episode's metadata file it writes, into
// drafts/episodes/<id>/:
//   description.txt     plain words, chapters, sources with their evidence label, links to the place, ward and
//                       money pages on the site, the consent and credit line, and the Contribute link
//   chapters.txt        the chapter list in YouTube's format (checked: starts at 0:00, at least 3, 10 s apart)
//   tags.txt            comma-separated, under YouTube's 500-character limit
//   pinned-comment.txt  a draft for the pinned comment (sources page, a question, how to correct us)
//   caption-check.md    English and Ekegusii caption files: present, timings valid, speaker labels consented
//   site-entry.json     the video page entry, exactly as `npm run living:sync` would write it to videos.json
//   sheet-row.csv       the same entry as a row for the Google Sheet's videos tab (the sheet is the source)
// Everything is a draft for an editor. The pack never writes Ekegusii: the Ekegusii captions come from a fluent
// captioner, and their text is not read here, only their timings and speaker labels.
//
//   node scripts/publish/episode-pack.mjs data-src/episodes/<id>.json [--out drafts/episodes]
//
// The metadata file (one per episode, kept in data-src/episodes/; see example.json there):
//   id, title, summary, published_on (YYYY-MM-DD), youtube_id (11 characters, or null before upload), duration ("8:42"),
//   places [place ids], wards [ward slugs], money [fy like "2025-26", or a money page: track, revenue, history,
//   contracts, economy, farming], chapters [{at: "0:00", title}], sources [{title, url, date, evidence}],
//   tags [..], credits [{role, name}], consent (one line), speakers_consented [caption speaker labels],
//   captions {en: path, guz: path} (relative to the metadata file), pinned_question (optional).
// If videos.json already has this id, its places and links are compared and differences are listed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from '../../src/county.js';
import { placeById, placePath } from '../../src/lib/places.js';
import register from '../../src/data/ward-register.json' with { type: 'json' };
import videos from '../../src/data/living/videos.json' with { type: 'json' };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SITE = `https://${site.domain}`;
const EVIDENCE = { verified: 'Verified', audit: 'Audit', official: 'Official', unverified: 'Unverified' };
const MONEY_PAGES = { track: 'What was spent', revenue: 'Where the money comes from', history: 'County money since 2013', contracts: 'Contracts', economy: 'The economy', farming: 'Farming' };
// The page names a video's `money` field may use, and where each page lives now
const MONEY_PATHS = { track: 'money/spending', revenue: 'money/revenue', history: 'money/budget-history', contracts: 'money/contracts', economy: 'economy', farming: 'economy/farming' };
const wardBySlug = new Map(register.wards.map((w) => [w.slug, w]));

// --- links from ids -----------------------------------------------------------------------------------
export function resolveLinks(meta) {
  const links = []; const problems = [];
  for (const id of meta.places ?? []) {
    const p = placeById.get(String(id).toLowerCase());
    if (!p) { problems.push(`unknown place ${id}`); continue; }
    links.push({ href: placePath(p.id), label: p.name, kind: 'place' });
  }
  for (const slug of meta.wards ?? []) {
    const w = wardBySlug.get(slug);
    if (!w) { problems.push(`unknown ward ${slug}`); continue; }
    links.push({ href: `/counties/wards/${slug}/`, label: `${w.name} ward (${w.county === 'kisii' ? 'Kisii' : 'Nyamira'})`, kind: 'ward' });
  }
  for (const m of meta.money ?? []) {
    if (/^\d{4}-\d{2}$/.test(m)) links.push({ href: `/counties/nyamira/money/${m}/`, label: `County budget ${m.replace('-', '/')}`, kind: 'money' });
    else if (MONEY_PAGES[m]) links.push({ href: `/counties/nyamira/${MONEY_PATHS[m]}/`, label: MONEY_PAGES[m], kind: 'money' });
    else problems.push(`unknown money page ${m}`);
  }
  return { links, problems };
}

// --- chapters -----------------------------------------------------------------------------------------
export const toSeconds = (t) => {
  const parts = String(t).trim().split(':').map(Number);
  if (!parts.length || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return parts.reduce((a, n) => a * 60 + n, 0);
};
export function checkChapters(chapters = [], duration = null) {
  const problems = [];
  const secs = chapters.map((c) => toSeconds(c.at));
  if (chapters.length && chapters.length < 3) problems.push('YouTube needs at least 3 chapters');
  if (chapters.length && secs[0] !== 0) problems.push('the first chapter must start at 0:00');
  secs.forEach((s, i) => {
    if (s == null) problems.push(`chapter ${i + 1}: bad time ${chapters[i].at}`);
    else if (i && s - secs[i - 1] < 10) problems.push(`chapter ${i + 1} starts less than 10 seconds after the one before`);
    if (!chapters[i].title?.trim()) problems.push(`chapter ${i + 1}: no title`);
  });
  const total = duration ? toSeconds(duration) : null;
  if (total != null && secs.some((s) => s != null && s >= total)) problems.push('a chapter starts after the end of the video');
  return problems;
}

// --- captions -----------------------------------------------------------------------------------------
const TIME = /(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}/;
const cueTime = (s) => { const m = s.trim().match(/^(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})$/); return m ? (+(m[1] ?? 0)) * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : null; };
export function parseCues(text) {
  const cues = []; const problems = [];
  const blocks = String(text).replace(/^﻿/, '').replace(/\r/g, '').split(/\n{2,}/);
  for (const b of blocks) {
    const lines = b.split('\n').filter((l) => l.trim() !== '');
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const [a, z] = lines[ti].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const start = TIME.test(a) ? cueTime(a) : null; const end = TIME.test(z) ? cueTime(z) : null;
    if (start == null || end == null) { problems.push(`bad timing line "${lines[ti]}"`); continue; }
    cues.push({ start, end, lines: lines.slice(ti + 1) });
  }
  cues.forEach((c, i) => {
    if (c.end <= c.start) problems.push(`cue ${i + 1} ends before it starts`);
    if (i && c.start < cues[i - 1].end - 0.001) problems.push(`cue ${i + 1} overlaps the cue before`);
  });
  if (!cues.length) problems.push('no cues found');
  return { cues, problems };
}
// Speaker labels: "NAME: text", "- NAME: text", ">> NAME: text" or WebVTT "<v NAME>". Square brackets are sound tags
// ([music]), not speakers.
export function speakerLabels(cues) {
  const found = new Set();
  for (const c of cues) for (const l of c.lines) {
    for (const m of l.matchAll(/<v(?:\.[^ >]+)?\s+([^>]+)>/g)) found.add(m[1].trim());
    const b = l.match(/^\s*(?:-|>>)?\s*([A-Z][A-Za-z.'-]*(?:\s[A-Z][A-Za-z.'-]*){0,3}):\s/); if (b) found.add(b[1].trim());
  }
  return [...found];
}
export function checkCaptions(meta, baseDir) {
  const report = []; const problems = [];
  const consented = new Set((meta.speakers_consented ?? []).map((s) => s.toLowerCase()));
  const total = meta.duration ? toSeconds(meta.duration) : null;
  for (const [lang, name] of [['en', 'English'], ['guz', 'Ekegusii']]) {
    const rel = meta.captions?.[lang];
    const file = rel ? path.resolve(baseDir, rel) : null;
    if (!file || !fs.existsSync(file)) {
      problems.push(`${name} captions missing${lang === 'guz' ? ' (a fluent captioner writes them; never machine-translate)' : ''}`);
      report.push({ lang, name, file: rel ?? null, ok: false, problems: ['file missing'] });
      continue;
    }
    if (!/\.(srt|vtt)$/i.test(file)) { problems.push(`${name} captions must be .srt or .vtt`); report.push({ lang, name, file: rel, ok: false, problems: ['not .srt or .vtt'] }); continue; }
    const text = fs.readFileSync(file, 'utf8');
    const own = [];
    if (/\.vtt$/i.test(file) && !/^﻿?WEBVTT/.test(text)) own.push('a .vtt file must start with WEBVTT');
    const { cues, problems: p } = parseCues(text); own.push(...p);
    if (total != null && cues.some((c) => c.end > total + 0.5)) own.push('a cue runs past the end of the video');
    const labels = speakerLabels(cues);
    const unknown = labels.filter((l) => !consented.has(l.toLowerCase()));
    if (unknown.length) own.push(`speaker labels not on the consented list: ${unknown.join(', ')}`);
    problems.push(...own.map((x) => `${name} captions: ${x}`));
    report.push({ lang, name, file: rel, ok: own.length === 0, cues: cues.length, labels, problems: own });
  }
  return { report, problems };
}

// --- the pack -----------------------------------------------------------------------------------------
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.split('"').join('""')}"` : s; };
export function buildPack(meta, baseDir, existing = videos) {
  const problems = [];
  for (const k of ['id', 'title', 'summary', 'published_on']) if (!meta[k]) problems.push(`metadata: missing ${k}`);
  if (meta.published_on && !/^\d{4}-\d{2}-\d{2}$/.test(meta.published_on)) problems.push('metadata: published_on must be YYYY-MM-DD');
  if (meta.youtube_id != null && !/^[A-Za-z0-9_-]{11}$/.test(meta.youtube_id)) problems.push('metadata: youtube_id must be 11 characters');
  for (const [i, s] of (meta.sources ?? []).entries()) {
    if (!s.title || !s.url || !s.date || !EVIDENCE[s.evidence]) problems.push(`source ${i + 1}: needs title, url, date and an evidence label (verified, audit, official, unverified)`);
  }
  if (!(meta.sources ?? []).length) problems.push('metadata: at least one source is needed (every figure has a source)');
  if (!meta.consent) problems.push('metadata: a consent line is needed');
  const { links, problems: lp } = resolveLinks(meta); problems.push(...lp);
  const chapterProblems = checkChapters(meta.chapters, meta.duration); problems.push(...chapterProblems.map((p) => `chapters: ${p}`));
  const captions = checkCaptions(meta, baseDir); problems.push(...captions.problems);

  const pageUrl = `${SITE}/stories/videos/${meta.id}/`;
  const chapters = (meta.chapters ?? []).map((c) => `${c.at} ${c.title}`).join('\n');
  const D = [];
  D.push(meta.summary, '');
  D.push(`Sources, figures and the places in this video: ${pageUrl}`, '');
  if (chapters) D.push('Chapters', chapters, '');
  D.push('Sources');
  for (const s of meta.sources ?? []) D.push(`- ${s.title} (${s.date}; evidence: ${EVIDENCE[s.evidence] ?? s.evidence}): ${s.url}`);
  D.push('');
  if (links.length) { D.push('On Gusii Daily'); for (const l of links) D.push(`- ${l.label}: ${SITE}${l.href}`); D.push(''); }
  D.push(meta.consent);
  if ((meta.credits ?? []).length) D.push(`Credits: ${meta.credits.map((c) => `${c.role}, ${c.name}`).join('; ')}.`);
  D.push('Captions: English and Ekegusii.', '');
  D.push(`Know something about these places, or seen a mistake? Contribute: ${SITE}/about/contribute/`);
  D.push(`Gusii Daily is non-partisan. We publish questions, with their sources, not accusations.`);
  const description = D.join('\n');
  if (description.length > 5000) problems.push(`description is ${description.length} characters; YouTube allows 5,000`);

  const tagList = [...new Set(['Gusii Daily', ...(meta.tags ?? []), ...links.filter((l) => l.kind !== 'money').map((l) => l.label.replace(/ \((Kisii|Nyamira)\)$/, ''))])];
  const tags = []; let len = 0;
  for (const t of tagList) { const add = t.length + (tags.length ? 1 : 0) + (/\s/.test(t) ? 2 : 0); if (len + add > 500) break; tags.push(t); len += add; }

  const firstPlace = links.find((l) => l.kind === 'place');
  const pinned = [
    `Every figure in this video, with its source document: ${pageUrl}`,
    meta.pinned_question ?? (firstPlace ? `Have you been to ${firstPlace.label} recently? What did you find? Tell us here or report it: ${SITE}/about/contribute/report/` : `What should we look at next? Tell us: ${SITE}/about/contribute/`),
    `If we got something wrong, tell us and we will correct it: ${SITE}/about/contact/`,
  ].join('\n\n');

  const siteLinks = links.map(({ href, label }) => ({ href, label }));
  const entry = { id: meta.id, title: meta.title, youtube_id: meta.youtube_id ?? null, published_on: meta.published_on, places: (meta.places ?? []).map((p) => String(p).toLowerCase()), links: siteLinks, summary: meta.summary };
  const header = ['video_id', 'title', 'youtube_id', 'published_on', 'places', 'links', 'summary', 'reviewed_by'];
  const row = [entry.id, entry.title, entry.youtube_id ?? '', entry.published_on, entry.places.join(' '), siteLinks.map((l) => `${l.href} ${l.label}`).join('; '), entry.summary, ''];
  const sheetRow = `${header.join(',')}\n${row.map(csvCell).join(',')}\n`;

  const notes = [];
  const prev = existing.find((v) => v.id === meta.id);
  if (prev) {
    const a = JSON.stringify({ places: prev.places, links: prev.links, title: prev.title, summary: prev.summary });
    const b = JSON.stringify({ places: entry.places, links: entry.links, title: entry.title, summary: entry.summary });
    notes.push(a === b ? 'The video page already matches this pack.' : 'The video page differs from this pack: update the row in the sheet\'s videos tab, then run `npm run living:sync`.');
  } else notes.push('New video page: add sheet-row.csv to the sheet\'s videos tab (an editor puts initials in reviewed_by), then run `npm run living:sync`.');
  if (!entry.youtube_id) notes.push('Fill in youtube_id after upload; the sync refuses a row without it.');

  const C = ['# Caption check', '', problems.length ? '**NOT READY.** Fix the problems below before publishing.' : 'Ready: no problems found.', ''];
  for (const r of captions.report) {
    C.push(`## ${r.name} (${r.file ?? 'no file'})`, '');
    if (r.cues != null) C.push(`${r.cues} cues. Speaker labels: ${r.labels.length ? r.labels.join(', ') : 'none'}.`);
    C.push(r.ok ? 'OK.' : r.problems.map((p) => `- ${p}`).join('\n'), '');
  }
  C.push('## All problems in this pack', '', problems.length ? problems.map((p) => `- ${p}`).join('\n') : 'None.', '');
  C.push('## Video page', '', ...notes.map((n) => `- ${n}`), '');
  C.push('Ekegusii title and description: TODO(guz-reviewer). Written by a fluent writer if wanted; never machine-translated.', '');

  return {
    problems,
    files: {
      'description.txt': description + '\n',
      'chapters.txt': chapters + (chapters ? '\n' : ''),
      'tags.txt': tags.join(', ') + '\n',
      'pinned-comment.txt': pinned + '\n',
      'caption-check.md': C.join('\n'),
      'site-entry.json': JSON.stringify(entry, null, 2) + '\n',
      'sheet-row.csv': sheetRow,
    },
  };
}

export function main(argv = process.argv.slice(2)) {
  const metaFile = argv.find((a) => !a.startsWith('--'));
  if (!metaFile) { console.error('Usage: node scripts/publish/episode-pack.mjs data-src/episodes/<id>.json [--out drafts/episodes]'); return 2; }
  const oi = argv.indexOf('--out');
  const outRoot = path.resolve(oi >= 0 ? argv[oi + 1] : path.join(root, 'drafts', 'episodes'));
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const pack = buildPack(meta, path.dirname(path.resolve(metaFile)));
  const dir = path.join(outRoot, String(meta.id ?? 'unknown'));
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(pack.files)) fs.writeFileSync(path.join(dir, name), text);
  console.log(`Wrote ${Object.keys(pack.files).length} files to ${path.relative(process.cwd(), dir) || dir}`);
  if (pack.problems.length) { console.log(`NOT READY (${pack.problems.length}):\n- ${pack.problems.join('\n- ')}`); return 1; }
  console.log('Ready for an editor.');
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exitCode = main();
