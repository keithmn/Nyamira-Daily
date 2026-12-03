// POST /api/internal/ask: the team-only civic Q&A assistant (docs/INTERNAL_CHAT.md).
// Protected by the same Cloudflare Access check as the reviewer routes (authorizeReviewer: signed Access JWT, team
// domain, audience and an allowlisted email). The allowlist is INTERNAL_ASK_EMAILS, or CORRECTION_REVIEWER_EMAILS
// when that is not set; the Access audience is INTERNAL_ASK_ACCESS_AUD, or CF_ACCESS_AUD. Never public. Body: {"question": "...", "lang": "en"}.
import { authorizeReviewer, isJsonRequest, jsonResponse, readBoundedText } from '../../_shared/corrections.js';
import { askQuestion, MAX_QUESTION_CHARS } from '../../_shared/ask/pipeline.js';
import { neonClient } from '../../_shared/ask/queries.js';
import { createRateLimiter } from '../../_shared/ask/rate-limit.js';

const limiter = createRateLimiter();

export function authorizeInternal(request, env) {
  const allow = env.INTERNAL_ASK_EMAILS ?? env.CORRECTION_REVIEWER_EMAILS;
  // Same Access application as the reviewer routes by default; a separate one sets INTERNAL_ASK_ACCESS_AUD.
  const aud = env.INTERNAL_ASK_ACCESS_AUD || env.CF_ACCESS_AUD;
  return authorizeReviewer(request, { ...env, CF_ACCESS_AUD: aud, CORRECTION_REVIEWER_EMAILS: allow });
}

/** Testable core. deps: { authorize, limiter, db } (db overrides the Neon client). */
export async function handleAsk(request, env = {}, deps = {}) {
  const authorize = deps.authorize || authorizeInternal;
  const rate = deps.limiter || limiter;
  let email;
  try {
    email = await authorize(request, env);
  } catch (error) {
    console.error('Internal ask: Access check failed:', error?.message);
    return jsonResponse({ error: 'Team access could not be checked.' }, 503);
  }
  if (!email) return jsonResponse({ error: 'Team access is required (Cloudflare Access).' }, 401);
  if (!isJsonRequest(request)) return jsonResponse({ error: 'Send the question as JSON.' }, 415);

  const taken = rate.take(email);
  if (!taken.ok) {
    const res = jsonResponse({ error: 'Too many questions. Try again later.', retry_after_seconds: taken.retryAfterSeconds }, 429);
    res.headers.set('retry-after', String(taken.retryAfterSeconds));
    return res;
  }

  let body;
  try {
    const text = await readBoundedText(request, 4_096);
    if (text === null) return jsonResponse({ error: 'The question is too large.' }, 413);
    body = JSON.parse(text);
  } catch {
    return jsonResponse({ error: 'The question is not valid JSON.' }, 400);
  }
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question) return jsonResponse({ error: 'A question is required.' }, 400);
  if (question.length > MAX_QUESTION_CHARS) return jsonResponse({ error: `Keep the question under ${MAX_QUESTION_CHARS} characters.` }, 400);
  const lang = typeof body.lang === 'string' ? body.lang.slice(0, 8) : 'en';

  try {
    const db = deps.db !== undefined ? deps.db : (env.DATABASE_URL ? await neonClient(env.DATABASE_URL) : null);
    const result = await askQuestion({ question, lang }, { db, env });
    return jsonResponse(result);
  } catch (error) {
    console.error('Internal ask failed:', error?.message);
    return jsonResponse({ error: 'The civic database did not answer (it may be waking up). Try again in a few seconds.' }, 503);
  }
}

export function onRequestPost({ request, env }) {
  return handleAsk(request, env);
}

export function onRequestGet() {
  return jsonResponse({ error: 'Use POST.' }, 405);
}
