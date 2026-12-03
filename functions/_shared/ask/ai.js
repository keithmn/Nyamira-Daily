// Optional Workers AI helpers (the `AI` binding). The model never sees the database and never writes SQL:
// it may suggest filters (validated against the allowed values, names matched against the IEBC register with the
// same threshold as the parser) and may rephrase an answer already built from rows (checked by guardPhrasing).
import { CATEGORIES, COUNTIES, INTENTS, isFinancialYear, matchAreas } from './parse.js';

// No default text model: Workers AI retires models (llama-3.2-3b-instruct was marked deprecated on 20 Nov 2026),
// so the owner sets ASK_AI_MODEL to a current, non-deprecated small instruct model from the catalog. Without it the
// assistant uses no text model at all (templates only).
export const EMBEDDING_MODEL = '@cf/baai/bge-small-en-v1.5'; // 384 dimensions, matches text_chunk.embedding

export function textModel(env) {
  const m = env?.ASK_AI_MODEL;
  return typeof m === 'string' && /^@cf\/[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(m) ? m : null;
}

function firstJsonObject(text) {
  const s = String(text || '');
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const v = JSON.parse(s.slice(start, end + 1));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Validates model-suggested filters. Only known values survive; place names go through the register matcher.
 * Returns { filters, rejected[] }.
 */
export function validateModelFilters(raw) {
  const out = {};
  const rejected = [];
  if (!raw || typeof raw !== 'object') return { filters: out, rejected: ['not an object'] };
  const take = (key, ok, value = raw[key]) => {
    if (value === null || value === undefined || value === '') return;
    if (ok(value)) out[key] = value;
    else rejected.push(key);
  };
  take('county', (v) => COUNTIES.includes(v), typeof raw.county === 'string' ? raw.county.toLowerCase() : raw.county);
  take('financial_year', isFinancialYear);
  take('category', (v) => Object.hasOwn(CATEGORIES, v));
  take('intent', (v) => INTENTS.includes(v));
  for (const key of ['ward', 'constituency']) {
    const v = raw[key];
    if (typeof v !== 'string' || !v.trim()) continue;
    const hit = matchAreas(v).places.find((p) => p.kind === key);
    if (hit) out[key] = hit.id;
    else rejected.push(key);
  }
  for (const key of Object.keys(raw)) if (!['county', 'financial_year', 'category', 'intent', 'ward', 'constituency'].includes(key)) rejected.push(key);
  return { filters: out, rejected };
}

/** Asks the model to fill missing filters. Returns validated filters (possibly empty). Never throws. */
export async function modelFilters(env, question) {
  if (!env?.AI || env.ASK_AI_INTENT !== 'on' || !textModel(env)) return { filters: {}, rejected: [], used: false };
  const system = [
    'You turn a question about public money and places in Kisii and Nyamira counties, Kenya, into JSON filters.',
    'Reply with one JSON object only. Keys (all optional): county ("kisii" or "nyamira"), constituency (name),',
    'ward (name), category (one of: ' + Object.keys(CATEGORIES).join(', ') + '), financial_year ("YYYY/YY"),',
    'intent (one of: ' + INTENTS.join(', ') + '). Leave a key out when the question does not say it. Never guess.',
  ].join(' ');
  try {
    const res = await env.AI.run(textModel(env), {
      messages: [{ role: 'system', content: system }, { role: 'user', content: String(question).slice(0, 500) }],
      max_tokens: 120,
      temperature: 0,
    });
    const { filters, rejected } = validateModelFilters(firstJsonObject(res?.response));
    return { filters, rejected, used: true };
  } catch {
    return { filters: {}, rejected: [], used: false, error: true };
  }
}

/** Asks the model to rephrase an answer built from rows. The caller must pass the result through guardPhrasing. */
export async function modelPhrasing(env, template) {
  if (!env?.AI || env.ASK_AI_PHRASING !== 'on' || !textModel(env)) return null;
  const system = [
    'Rewrite the answer below in plain, short English for a newsroom colleague.',
    'Keep every fact, figure, date, source and verification label exactly as written. Add no numbers, no opinions,',
    'no blame and no comparison between Kisii and Nyamira. If unsure, return the text unchanged.',
  ].join(' ');
  try {
    const res = await env.AI.run(textModel(env), {
      messages: [{ role: 'system', content: system }, { role: 'user', content: template }],
      max_tokens: 700,
      temperature: 0,
    });
    return typeof res?.response === 'string' ? res.response : null;
  } catch {
    return null;
  }
}

/** Embeds the question for vector search over text_chunk. Returns 384 numbers or null. */
export async function embedQuestion(env, question) {
  if (!env?.AI) return null;
  try {
    const res = await env.AI.run(EMBEDDING_MODEL, { text: [String(question).slice(0, 500)] });
    const v = res?.data?.[0];
    return Array.isArray(v) && v.length === 384 && v.every(Number.isFinite) ? v : null;
  } catch {
    return null;
  }
}
