// The internal civic assistant's pipeline: parse -> choose a whitelisted query -> run it -> compose the answer from
// rows -> cite. See docs/INTERNAL_CHAT.md. Facts come from the database, never from a model.
import { parseQuestion, similarity, register } from './parse.js';
import { chooseQuery, runQuery } from './queries.js';
import { composeAnswer, guardPhrasing, narrowRows, NEUTRALITY_LINE, POLITICIAN_REFUSAL } from './answer.js';
import { embedQuestion, modelFilters, modelPhrasing } from './ai.js';

export const MAX_QUESTION_CHARS = 500;
const ROW_KEY = { places: 'place_ids', budget: 'budget_line_ids', contracts: 'contract_ids', audit: 'audit_finding_ids' };

function emptyResponse(answer, filters, notes, queryUsed = null) {
  return { answer, map_pin_ids: [], source_documents: [], filters, query_used: queryUsed, notes };
}

function publicFilters(p) {
  return {
    county: p.county, counties: p.counties, constituency: p.constituency, ward: p.ward, category: p.category,
    financial_year: p.financial_year, stream: p.stream, intent: p.intent, subject: p.subject ? { kind: p.subject.kind, id: p.subject.id } : null,
  };
}

/** Source documents from rows that the citation query does not cover (NG-CDF allocations, NGAAF totals, text). */
function sourcesFromRows(rows) {
  const out = [];
  const seen = new Set();
  for (const r of rows) {
    if (!r.source_document_id) continue;
    const key = `${r.source_document_id}|${r.source_page ?? ''}|${r.verification_status ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: r.source_document_id, title: r.source_title ?? null, page: r.source_page ?? null, url: r.source_url ?? null, verification_status: r.verification_status ?? null });
  }
  return out;
}

export function citationToSources(citation) {
  return (citation?.source_documents || []).map((d) => ({
    id: d.source_document_id, title: d.title ?? null, page: d.page ?? null, url: d.url ?? null, verification_status: d.verification_status ?? null,
  }));
}

function suggestWards(word) {
  return register.wards
    .map((w) => ({ name: w.name, s: similarity(word, w.name) }))
    .filter((x) => x.s >= 0.5)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map((x) => x.name);
}

async function vectorSearch(db, env, question, p, notes) {
  let ready = 0;
  try {
    const r = await runQuery(db, 'text_chunk_ready', {});
    ready = Number(r.rows[0]?.ready || 0);
  } catch {
    ready = 0;
  }
  if (!ready) { notes.push('Vector search skipped: the text_chunk table is empty or not set up.'); return null; }
  const embedding = await embedQuestion(env, question);
  if (!embedding) { notes.push('Vector search skipped: no embedding (Workers AI binding missing or failed).'); return null; }
  return runQuery(db, 'text_chunks_hybrid', { county: p.county, financial_year: p.financial_year, embedding, limit: 5 });
}

/**
 * Answers one question. deps: { db: { query(text, params) }, env }.
 * Returns { answer, map_pin_ids[], source_documents[], filters, query_used, notes[] }.
 */
export async function askQuestion({ question, lang } = {}, { db, env = {} } = {}) {
  const notes = [];
  const q = String(question || '').trim().slice(0, MAX_QUESTION_CHARS);
  if (lang && !/^en\b/i.test(String(lang))) notes.push('Answers are in English only for now. Kiswahili and Ekegusii answers wait until fluent speakers have checked the translation.');
  const p = parseQuestion(q);

  if (p.political.ranksOrCharacterises) {
    notes.push('Refused: the assistant does not rank, rate or characterise people.');
    return emptyResponse(`${POLITICIAN_REFUSAL}\n${NEUTRALITY_LINE}`, publicFilters(p), notes);
  }

  if (!p.intent || (!p.ward && !p.constituency && !p.county && !p.subject)) {
    const m = await modelFilters(env, q);
    if (m.used) {
      const filled = [];
      for (const key of ['county', 'constituency', 'ward', 'category', 'financial_year', 'intent']) {
        if (!p[key] && m.filters[key]) { p[key] = m.filters[key]; filled.push(key); }
      }
      if (p.ward && !p.constituency) p.constituency = register.wards.find((w) => w.slug === p.ward)?.constituencyCode || null;
      if (p.ward && !p.county) p.county = register.wards.find((w) => w.slug === p.ward)?.county || null;
      if (filled.length) notes.push(`Filters suggested by the model and checked against the allowed values: ${filled.join(', ')}.`);
      if (m.rejected.length) notes.push(`Model suggestions dropped as not allowed: ${[...new Set(m.rejected)].join(', ')}.`);
    }
  }

  if (p.unmatched_area && !p.ward) {
    const near = suggestWards(p.unmatched_area);
    notes.push(`"${p.unmatched_area}" is not a ward in the IEBC register (or not close enough to one), so no ward was assumed.`);
    const hint = near.length ? ` Wards with similar names: ${near.join(', ')}.` : '';
    return emptyResponse(`No record found: I could not match "${p.unmatched_area}" to a ward in the IEBC register, and I do not guess.${hint}`, publicFilters(p), notes);
  }

  if (p.compares_counties) notes.push('Kisii and Nyamira are shown side by side, never added together or ranked, unless the rows share one source document and one financial year.');

  if (!db) return emptyResponse('The civic database is not connected (DATABASE_URL is not set). No answer was attempted.', publicFilters(p), notes);

  const name = chooseQuery(p.intent);
  const filters = {
    county: p.county, constituency: p.constituency, ward: p.ward, category: p.category,
    financial_year: p.financial_year, db_stream: p.intent === 'contracts' || p.intent === 'audit' ? p.db_stream : null,
    place_id: p.subject?.kind === 'place' ? p.subject.id : null,
    road_id: p.subject?.kind === 'road' ? p.subject.id : null,
    links: [],
  };

  let result;
  let intent = p.intent;
  if (name) {
    result = await runQuery(db, name, filters);
  } else {
    result = await vectorSearch(db, env, q, p, notes);
    intent = 'text';
    if (!result) {
      const ask = 'I could not tell which public record you mean. Name a ward, constituency or county, a financial year (for example 2025/26) and a money stream (county budget, NG-CDF, NGAAF, contracts or audit findings), or a place for "budget beside the ground".';
      return emptyResponse(`No record found. ${ask}`, publicFilters(p), notes);
    }
  }
  const queryUsed = { name: result.name, params: result.params.map((v) => (typeof v === 'string' && v.startsWith('[') && v.length > 200 ? '[embedding]' : v)) };

  const narrowed = narrowRows(intent, result.rows, { ...p });
  notes.push(...narrowed.notes);
  const composed = composeAnswer(intent, narrowed.rows, { ...p });
  notes.push(...composed.notes);
  let answer = composed.text;
  let mapPins = [];
  let sources = [];

  if (composed.found) {
    if (intent === 'budget_vs_ground') {
      const obj = narrowed.rows[0]?.budget_vs_ground ?? narrowed.rows[0];
      mapPins = obj?.citation?.map_pin_ids || [];
      sources = citationToSources(obj?.citation);
      if (obj?.citation?.ward_ids?.length) notes.push(`Ward-level only (no public map point): ${obj.citation.ward_ids.join(', ')}.`);
    } else {
      const ids = { place_ids: [], budget_line_ids: [], ngcdf_project_ids: [], contract_ids: [], audit_finding_ids: [] };
      const uncovered = [];
      for (const r of narrowed.rows.slice(0, 200)) {
        if (ROW_KEY[intent]) ids[ROW_KEY[intent]].push(r.id);
        else if (intent === 'ngcdf' && r.record === 'project') ids.ngcdf_project_ids.push(r.id);
        else uncovered.push(r);
      }
      if (Object.values(ids).some((a) => a.length)) {
        try {
          const c = await runQuery(db, 'citation_object', ids);
          const citation = c.rows[0]?.citation ?? c.rows[0];
          mapPins = citation?.map_pin_ids || [];
          sources = citationToSources(citation);
        } catch {
          notes.push('The citation lookup failed; sources are listed from the rows themselves.');
          uncovered.push(...narrowed.rows);
        }
      }
      for (const s of sourcesFromRows(uncovered)) {
        if (sources.some((x) => x.id === s.id && x.page === s.page)) continue;
        const known = sources.find((x) => x.id === s.id);
        sources.push({ ...s, title: s.title ?? known?.title ?? null, url: s.url ?? known?.url ?? null });
      }
    }

    const phrased = await modelPhrasing(env, answer);
    if (phrased !== null) {
      const g = guardPhrasing(phrased, answer, narrowed.rows);
      if (g.used && g.text !== answer) { answer = g.text; notes.push('Wording smoothed by the model; every number was checked against the rows.'); }
      else if (!g.used) notes.push(`Model wording rejected (${g.reason}); the template answer is shown.`);
    }
    notes.push('Each fact carries its verification level in square brackets: UNVERIFIED, OFFICIAL_RECORD, AUDIT_FINDING, GROUND_VERIFIED or ELDER_OR_ACADEMIC_VERIFIED.');
  }

  if (p.political.aboutPeople) {
    answer = `${answer}\n${NEUTRALITY_LINE}`;
    notes.push('Question mentions politicians or office holders: records only, no judgement of people.');
  }
  return { answer, map_pin_ids: mapPins, source_documents: sources, filters: publicFilters(p), query_used: queryUsed, notes };
}

