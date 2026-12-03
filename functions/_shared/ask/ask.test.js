// Tests for the internal civic assistant. Neon and Workers AI are mocked; no network.
import assert from 'node:assert/strict';
import test from 'node:test';
import { matchAreas, parseFinancialYear, parseQuestion, politicalSignals } from './parse.js';
import { buildParams, chooseQuery, QUERY_SPECS, runQuery } from './queries.js';
import { composeAnswer, guardPhrasing, kes, NEUTRALITY_LINE, numbersIn, sumIfAllowed } from './answer.js';
import { validateModelFilters } from './ai.js';
import { createRateLimiter } from './rate-limit.js';
import { askQuestion } from './pipeline.js';
import { handleAsk, authorizeInternal } from '../../api/internal/ask.js';
import { civicQueries } from '../civic.generated.js';
import { BUDGET_LINES, mockAI, mockDb } from '../../../scripts/fixtures/ask-mocks.mjs';

const post = (body, headers = {}) => new Request('https://gusiidaily.org/api/internal/ask', {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
});
const allow = async () => 'editor@example.org';

// Parser

test('parser: exact ward and constituency names from the IEBC register, longest name first', () => {
  const p = parseQuestion('Health budget for Esise ward 2025/26');
  assert.equal(p.ward, 'esise');
  assert.equal(p.county, 'nyamira');
  assert.equal(p.constituency, '273');
  assert.equal(parseQuestion('NG-CDF in Bomachoge Borabu').constituency, '263');
  assert.equal(parseQuestion('NG-CDF in Borabu').constituency, '273');
  assert.equal(parseQuestion('Kitutu Chache North budget').constituency, '268');
  assert.equal(parseQuestion("Boikang'a ward budget").ward, matchAreas("Boikanga").places[0].id);
  assert.equal(parseQuestion('budget for Bobasi Central ward').ward, parseQuestion('budget for Basi Central ward').ward);
});

test('parser: a close misspelling is accepted only above the threshold; anything else is not guessed', () => {
  assert.equal(parseQuestion('budget for Bogichorra ward').ward, 'bogichora');
  const unknown = parseQuestion('health budget for Esisi ward');
  assert.equal(unknown.ward, null);
  assert.equal(unknown.unmatched_area, 'esisi');
  const none = parseQuestion('budget for Atlantis ward');
  assert.equal(none.ward, null);
  assert.equal(none.county, null);
});

test('parser: financial years in several spellings, and impossible years rejected', () => {
  assert.equal(parseFinancialYear('in 2025/26'), '2025/26');
  assert.equal(parseFinancialYear('FY 2025-2026'), '2025/26');
  assert.equal(parseFinancialYear('2024/25 budget'), '2024/25');
  assert.equal(parseFinancialYear('2025/27'), null);
  assert.equal(parseFinancialYear('no year here'), null);
});

test('parser: money streams and intents', () => {
  assert.equal(parseQuestion('NG-CDF projects in Borabu 2024/25').intent, 'ngcdf');
  assert.equal(parseQuestion('NGAAF money for Kisii').intent, 'ngaaf');
  assert.equal(parseQuestion('contracts awarded in Nyamira 2024/25').intent, 'contracts');
  assert.equal(parseQuestion('audit findings for Kisii 2023/24').intent, 'audit');
  const a = parseQuestion('audit findings on NG-CDF in Borabu');
  assert.equal(a.intent, 'audit');
  assert.equal(a.db_stream, 'ngcdf');
  assert.equal(parseQuestion('county budget for Manga ward').intent, 'budget');
  assert.equal(parseQuestion('how many health facilities in Esise ward').intent, 'places');
  assert.equal(parseQuestion('budget vs ground for NYM-R0001').intent, 'budget_vs_ground');
  assert.equal(parseQuestion('What did we find on the ground at Kineni Primary School?').subject.id, 'NYM-F0002');
});

test('parser: politicians and ranking are detected', () => {
  assert.equal(politicalSignals('Which MCA is the best?').ranksOrCharacterises, true);
  assert.equal(politicalSignals('Is the governor corrupt?').ranksOrCharacterises, true);
  assert.equal(politicalSignals('Rank the candidates for Esise ward').ranksOrCharacterises, true);
  assert.equal(politicalSignals('What is the budget for the MCA office?').aboutPeople, true);
  assert.equal(politicalSignals('What is the budget for the MCA office?').ranksOrCharacterises, false);
  assert.equal(politicalSignals('How many dispensaries in Esise?').aboutPeople, false);
});

// Query whitelist

test('query selection: only whitelisted names; model output cannot become SQL', () => {
  assert.equal(chooseQuery('budget'), 'budget_lines_by_area_fy');
  assert.equal(chooseQuery('DROP TABLE budget_line;'), null);
  assert.equal(chooseQuery('constructor'), null);
  assert.equal(chooseQuery('__proto__'), null);
  assert.throws(() => buildParams('SELECT * FROM consent', {}), /whitelist/);
  assert.throws(() => buildParams('toString', {}), /whitelist/);
  const params = buildParams('budget_lines_by_area_fy', {
    county: "nyamira'; DROP TABLE budget_line; --", ward: 'esise OR 1=1', financial_year: '2025/26; DELETE', constituency: '273',
  });
  assert.deepEqual(params, [null, '273', null, null, null, null]);
  assert.deepEqual(buildParams('contracts_by_area_fy', { db_stream: 'county) OR (1=1' }), [null, null, null, null, null, null]);
  for (const name of Object.keys(QUERY_SPECS)) assert.ok(civicQueries[name], `${name} has SQL text from db/queries`);
});

test('query runner sends only the whitelisted SQL text with bound parameters', async () => {
  const db = mockDb();
  const r = await runQuery(db, 'places_by_area', { county: 'nyamira', category: 'health', limit: 5 });
  assert.equal(db.calls[0].name, 'places_by_area');
  assert.deepEqual(r.params, ['nyamira', null, null, 'Health', 5]);
});

test('model-suggested filters are validated; unknown keys, values and SQL are dropped', () => {
  const { filters, rejected } = validateModelFilters({
    county: 'Nyamira', ward: 'Esise', financial_year: '2025/26', intent: 'budget', category: 'health',
    sql: 'SELECT 1', query: 'citation_object',
  });
  assert.deepEqual(filters, { county: 'nyamira', financial_year: '2025/26', category: 'health', intent: 'budget', ward: 'esise' });
  assert.ok(rejected.includes('sql') && rejected.includes('query'));
  const bad = validateModelFilters({ county: 'Kisumu', ward: 'Esisi', intent: 'DROP TABLE', financial_year: '2025' });
  assert.deepEqual(bad.filters, {});
  assert.deepEqual(new Set(bad.rejected), new Set(['county', 'ward', 'intent', 'financial_year']));
});

test('a model that suggests SQL still only reaches whitelisted queries', async () => {
  const db = mockDb();
  const env = { AI: mockAI({ filters: { intent: "budget'; DROP TABLE budget_line; --", ward: 'Esise', sql: 'DELETE FROM ward' } }), ASK_AI_INTENT: 'on', ASK_AI_MODEL: '@cf/test/mock-instruct' };
  const res = await askQuestion({ question: 'what about money there?' }, { db, env });
  const known = new Set(Object.keys(civicQueries));
  for (const call of db.calls) assert.ok(known.has(call.name));
  assert.ok(res.notes.some((n) => /dropped/.test(n)));
});

// Answers

test('answer templates: list with verification levels, and no record found instead of a guess', () => {
  const rows = BUDGET_LINES.filter((r) => r.county_id === 'nyamira');
  const a = composeAnswer('budget', rows, { county: 'nyamira', financial_year: '2025/26' });
  assert.match(a.text, /KES 4,500,000, p\.43 \[OFFICIAL_RECORD\]/);
  assert.match(a.text, /\[UNVERIFIED\]/);
  const none = composeAnswer('budget', [], { ward: 'esise', financial_year: '2019/20' });
  assert.equal(none.found, false);
  assert.match(none.text, /^No record found for Esise ward, Nyamira County, financial year 2019\/20/);
  assert.equal(kes('4500000'), 'KES 4,500,000');
});

test('number guard: model wording with a number not in the rows falls back to the template', () => {
  const rows = BUDGET_LINES.slice(0, 1);
  const template = composeAnswer('budget', rows, { ward: 'esise' }).text;
  assert.equal(guardPhrasing('Esise has KES 4,500,000 for the maternity wing, p.43 [OFFICIAL_RECORD], 2025/26.', template, rows).used, true);
  const bad = guardPhrasing('Esise has about KES 5 million for the maternity wing.', template, rows);
  assert.equal(bad.used, false);
  assert.equal(bad.text, template);
  assert.equal(guardPhrasing('The county stole KES 4,500,000.', template, rows).used, false);
  assert.deepEqual(numbersIn('KES 1,234 in 2025/26'), ['1234', '2025', '26']);
});

test('pipeline uses the template when the model adds a number', async () => {
  const env = { AI: mockAI({ phrase: (t) => `${t}\nThat is about 12 percent of the county total.` }), ASK_AI_PHRASING: 'on', ASK_AI_MODEL: '@cf/test/mock-instruct' };
  const res = await askQuestion({ question: 'health budget for Esise ward 2025/26' }, { db: mockDb(), env });
  assert.doesNotMatch(res.answer, /12 percent/);
  assert.ok(res.notes.some((n) => /rejected/.test(n)));
});

test('Kisii and Nyamira are never summed unless the rows share a source document and year', () => {
  const k = BUDGET_LINES.find((r) => r.county_id === 'kisii');
  const n = BUDGET_LINES.find((r) => r.county_id === 'nyamira');
  const cross = sumIfAllowed([k, n]);
  assert.equal(cross.ok, false);
  assert.match(cross.reason, /Kisii and Nyamira/);
  const sameDoc = sumIfAllowed([{ ...k, source_document_id: 'joint' }, { ...n, source_document_id: 'joint' }]);
  assert.equal(sameDoc.ok, true);
  assert.equal(sameDoc.total, 3100000 + 4500000);
  assert.equal(sumIfAllowed([{ ...n, money_stream: 'county' }, { ...n, money_stream: 'ngcdf' }]).ok, false);
  assert.equal(sumIfAllowed([n, { ...n, measure: 'spent' }]).ok, false);
});

test('a question asking for a total across both counties gets side-by-side rows and no combined figure', async () => {
  const res = await askQuestion({ question: 'total health budget for Kisii and Nyamira 2025/26' }, { db: mockDb() });
  assert.match(res.answer, /Kisii County/);
  assert.match(res.answer, /Nyamira County/);
  assert.doesNotMatch(res.answer, /7,600,000/);
  assert.ok(res.notes.some((n) => /never added together/.test(n)));
});

test('politician ranking is refused with the neutrality line and no query', async () => {
  const db = mockDb();
  const res = await askQuestion({ question: 'Which Nyamira MCA is the best performing?' }, { db });
  assert.equal(db.calls.length, 0);
  assert.equal(res.query_used, null);
  assert.match(res.answer, /cannot rank/);
  assert.ok(res.answer.includes(NEUTRALITY_LINE));
});

test('a records question that mentions an office holder carries the neutrality line', async () => {
  const res = await askQuestion({ question: 'county budget for the MCA office in Esise ward 2025/26' }, { db: mockDb() });
  assert.ok(res.answer.includes(NEUTRALITY_LINE));
});

test('unknown ward: no query, no guess, similar names offered', async () => {
  const db = mockDb();
  const res = await askQuestion({ question: 'health budget for Esisi ward' }, { db });
  assert.equal(db.calls.length, 0);
  assert.match(res.answer, /No record found/);
  assert.match(res.answer, /Esise/);
});

test('vector search is skipped cleanly when text_chunk is missing, and used when it has rows', async () => {
  const skipped = await askQuestion({ question: 'what does the audit note say about it?x' }, { db: mockDb(), env: { AI: mockAI() } });
  assert.ok(skipped.answer.startsWith('No record found') || skipped.query_used);
  const res = await askQuestion({ question: 'explain what the documents say about supporting documents' }, { db: mockDb({ textChunks: true }), env: { AI: mockAI() } });
  assert.equal(res.query_used.name, 'text_chunks_hybrid');
  assert.equal(res.query_used.params[3], '[embedding]');
  assert.equal(res.source_documents[0].verification_status, 'AUDIT_FINDING');
  const off = await askQuestion({ question: 'explain what the documents say about supporting documents' }, { db: mockDb(), env: { AI: mockAI() } });
  assert.ok(off.notes.some((n) => /Vector search skipped/.test(n)));
});

// Citation object

test('response and citation object shape', async () => {
  const res = await askQuestion({ question: 'list education places in Esise ward' }, { db: mockDb() });
  assert.deepEqual(Object.keys(res).sort(), ['answer', 'filters', 'map_pin_ids', 'notes', 'query_used', 'source_documents']);
  assert.deepEqual(res.map_pin_ids, ['NYM-F0001']);
  assert.ok(res.source_documents.length > 0);
  for (const d of res.source_documents) {
    assert.deepEqual(Object.keys(d).sort(), ['id', 'page', 'title', 'url', 'verification_status']);
  }
  assert.equal(res.query_used.name, 'places_by_area');
  assert.match(res.answer, /\(no public map point\)/);
});

test('budget beside the ground: official record and latest observation side by side', async () => {
  const res = await askQuestion({ question: 'budget vs ground for NYM-R0001' }, { db: mockDb() });
  assert.match(res.answer, /Official record:/);
  assert.match(res.answer, /Latest ground observation:/);
  assert.match(res.answer, /\[GROUND_VERIFIED\]/);
  assert.match(res.answer, /No conclusion is drawn/);
  assert.equal(res.source_documents[0].id, 'fixture-roads-report');
});

// Access and rate limit

test('Access: refused without a valid Access JWT or allowlisted email', async () => {
  const env = { CF_ACCESS_TEAM_DOMAIN: 'nyamira.cloudflareaccess.com', CF_ACCESS_AUD: 'aud', INTERNAL_ASK_EMAILS: 'editor@example.org' };
  const db = mockDb();
  const none = await handleAsk(post({ question: 'budget for Esise' }), env, { db });
  assert.equal(none.status, 401);
  const forged = await handleAsk(post({ question: 'budget for Esise' }, { 'cf-access-jwt-assertion': 'a.b.c' }), env, { db });
  assert.equal(forged.status, 401);
  assert.equal(db.calls.length, 0);
  assert.equal(await authorizeInternal(post({}), { ...env, INTERNAL_ASK_EMAILS: '' }), null);
});

test('Access: an allowed user gets an answer; bad bodies are rejected', async () => {
  const ok = await handleAsk(post({ question: 'health budget for Esise ward 2025/26' }), {}, { authorize: allow, db: mockDb(), limiter: createRateLimiter() });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  const empty = await handleAsk(post({ question: '' }), {}, { authorize: allow, db: mockDb(), limiter: createRateLimiter() });
  assert.equal(empty.status, 400);
  const notJson = await handleAsk(new Request('https://x/api/internal/ask', { method: 'POST', body: 'q' }), {}, { authorize: allow, limiter: createRateLimiter() });
  assert.equal(notJson.status, 415);
  const noDb = await handleAsk(post({ question: 'health budget for Esise ward' }), {}, { authorize: allow, db: null, limiter: createRateLimiter() });
  assert.match((await noDb.json()).answer, /not connected/);
});

test('rate limit: 10 per 10 minutes and 100 per day per user', async () => {
  const limiter = createRateLimiter();
  const t0 = 1_000_000_000;
  for (let i = 0; i < 10; i += 1) assert.equal(limiter.take('a@example.org', t0 + i).ok, true);
  const blocked = limiter.take('a@example.org', t0 + 20);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSeconds > 0);
  assert.equal(limiter.take('b@example.org', t0 + 20).ok, true);
  assert.equal(limiter.take('A@example.org', t0 + 11 * 60_000).ok, true);
  const day = createRateLimiter();
  for (let i = 0; i < 100; i += 1) assert.equal(day.take('c@example.org', t0 + i * 11 * 60_000 / 10).ok, true);
  assert.equal(day.take('c@example.org', t0 + 100 * 66_000).ok, false);

  const shared = createRateLimiter({ shortWindowMs: 60_000, shortMax: 1, dayWindowMs: 86_400_000, dayMax: 5 });
  const first = await handleAsk(post({ question: 'budget for Esise ward' }), {}, { authorize: allow, db: mockDb(), limiter: shared });
  assert.equal(first.status, 200);
  const second = await handleAsk(post({ question: 'budget for Esise ward' }), {}, { authorize: allow, db: mockDb(), limiter: shared });
  assert.equal(second.status, 429);
  assert.ok(Number(second.headers.get('retry-after')) > 0);
});

test('without ASK_AI_MODEL no text model is called (templates only); embeddings still work for vector search', async () => {
  const ai = mockAI({ phrase: () => 'changed' });
  const res = await askQuestion({ question: 'health budget for Esise ward 2025/26' }, { db: mockDb(), env: { AI: ai, ASK_AI_PHRASING: 'on', ASK_AI_INTENT: 'on' } });
  assert.equal(ai.calls.length, 0);
  assert.match(res.answer, /KES 4,500,000/);
});

test('Access: a correctly signed token passes only with the internal audience and an allowlisted email', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
  const now = Math.floor(Date.now() / 1000);
  const sign = async (claims) => {
    const enc = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const input = `${enc({ alg: 'RS256', kid: 'k1' })}.${enc(claims)}`;
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(input));
    return `${input}.${Buffer.from(sig).toString('base64url')}`;
  };
  const env = { CF_ACCESS_TEAM_DOMAIN: 'nyamira.cloudflareaccess.com', CF_ACCESS_AUD: 'review-app', INTERNAL_ASK_ACCESS_AUD: 'ask-app', INTERNAL_ASK_EMAILS: 'editor@example.org' };
  const base = { iss: 'https://nyamira.cloudflareaccess.com', exp: now + 60, nbf: now - 5 };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ keys: [{ ...jwk, kid: 'k1', use: 'sig' }] });
  try {
    const call = async (claims) => (await handleAsk(post({ question: 'health budget for Esise ward 2025/26' }, { 'cf-access-jwt-assertion': await sign(claims) }), env, { db: mockDb(), limiter: createRateLimiter() })).status;
    assert.equal(await call({ ...base, aud: ['ask-app'], email: 'editor@example.org' }), 200);
    assert.equal(await call({ ...base, aud: ['ask-app'], email: 'someone@example.org' }), 401);
    assert.equal(await call({ ...base, aud: ['review-app'], email: 'editor@example.org' }), 401);
    assert.equal(await call({ ...base, aud: ['ask-app'], email: 'editor@example.org', exp: now - 1 }), 401);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
