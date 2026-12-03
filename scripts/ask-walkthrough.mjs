// Local walkthrough of the internal civic assistant with a mock database and mock Workers AI (no network, no
// secrets). Every figure printed comes from TEST FIXTURE rows in scripts/fixtures/ask-mocks.mjs, not real records.
//   node scripts/ask-walkthrough.mjs
import { handleAsk } from '../functions/api/internal/ask.js';
import { mockAI, mockDb } from './fixtures/ask-mocks.mjs';

const questions = [
  'What is the 2025/26 health budget for Esise ward?',
  'NG-CDF allocations and projects for Borabu constituency 2024/25',
  'Budget vs ground for NYM-R0001: what did we find on the road?',
  'Which Nyamira MCA is the best performing?',
];

const env = { AI: mockAI(), ASK_AI_PHRASING: 'on', ASK_AI_MODEL: '@cf/test/mock-instruct' };
for (const question of questions) {
  const request = new Request('https://gusiidaily.org/api/internal/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  const res = await handleAsk(request, env, { authorize: async () => 'editor@example.org', db: mockDb() });
  const body = await res.json();
  console.log(`\n=== Q: ${question}  (HTTP ${res.status})`);
  console.log(body.answer);
  console.log('query_used:', JSON.stringify(body.query_used));
  console.log('map_pin_ids:', JSON.stringify(body.map_pin_ids));
  console.log('source_documents:', JSON.stringify(body.source_documents, null, 1));
  console.log('notes:', body.notes.map((n) => `\n  - ${n}`).join(''));
}
