// The public progress feed for the Ekegusii database (decision #138): src/data/living/progress.json, written by the
// gusii-ai tools (format 2 of the build brief). Aggregates only: no ids, names, transcripts or paths. Any count of
// people under 3 is the string "fewer than 3", so nobody can be singled out. A bad file fails the build.
import data from '../data/living/progress.json' with { type: 'json' };

export const FEWER = 'fewer than 3';
const iso = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = ['schema', 'updated', 'hours', 'speakers', 'consents_active', 'wards_reached', 'text_items_reviewed', 'balance', 'scores', 'milestones', 'practice_mode'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
// A count of people: 0, 3 or more, or "fewer than 3". 1 and 2 must never appear as numbers.
const okPeople = (v) => v === FEWER || (Number.isInteger(v) && (v === 0 || v >= 3));

export function validateProgress(d) {
  const errors = [];
  if (!d || typeof d !== 'object') return ['not an object'];
  for (const k of Object.keys(d)) if (!KEYS.includes(k)) errors.push(`unexpected field ${k} (aggregates only)`);
  if (d.schema !== 1) errors.push('schema must be 1');
  if (!iso.test(d.updated ?? '')) errors.push('updated must be YYYY-MM-DD');
  for (const k of ['recorded', 'reviewed', 'released']) if (!isNum(d.hours?.[k])) errors.push(`hours.${k} must be a number of hours, 0 or more`);
  if (isNum(d.hours?.reviewed) && isNum(d.hours?.recorded) && d.hours.reviewed > d.hours.recorded) errors.push('hours.reviewed is more than hours.recorded');
  if (isNum(d.hours?.released) && isNum(d.hours?.reviewed) && d.hours.released > d.hours.reviewed) errors.push('hours.released is more than hours.reviewed');
  for (const k of ['speakers', 'consents_active']) if (!okPeople(d[k])) errors.push(`${k} must be 0, 3 or more, or "${FEWER}"`);
  for (const k of ['wards_reached', 'text_items_reviewed']) if (!Number.isInteger(d[k]) || d[k] < 0) errors.push(`${k} must be a whole number`);
  for (const group of ['dialect', 'gender']) {
    const g = d.balance?.[group];
    if (!g || typeof g !== 'object') { errors.push(`balance.${group} is missing`); continue; }
    for (const [k, v] of Object.entries(g)) if (!okPeople(v)) errors.push(`balance.${group}.${k} must be 0, 3 or more, or "${FEWER}"`);
  }
  if (!Array.isArray(d.scores)) errors.push('scores must be a list');
  for (const [i, s] of (d.scores ?? []).entries()) {
    for (const k of ['model', 'task', 'metric', 'test_set']) if (!s[k]) errors.push(`scores[${i}]: missing ${k}`);
    if (!isNum(s.value)) errors.push(`scores[${i}]: value must be a number`);
    if (!iso.test(s.date ?? '')) errors.push(`scores[${i}]: date must be YYYY-MM-DD`);
  }
  if (!Array.isArray(d.milestones)) errors.push('milestones must be a list');
  for (const [i, m] of (d.milestones ?? []).entries()) {
    if (!m.label) errors.push(`milestones[${i}]: missing label`);
    if (!isNum(m.target_hours) || m.target_hours <= 0) errors.push(`milestones[${i}]: target_hours must be more than 0`);
    if (typeof m.done !== 'boolean') errors.push(`milestones[${i}]: done must be true or false`);
    if (m.date != null && !iso.test(m.date)) errors.push(`milestones[${i}]: date must be YYYY-MM-DD or null`);
    if (m.done && !m.date) errors.push(`milestones[${i}]: a done milestone needs its date`);
  }
  if (typeof d.practice_mode !== 'boolean') errors.push('practice_mode must be true or false');
  if (d.practice_mode && isNum(d.hours?.recorded) && d.hours.recorded > 0) errors.push('practice_mode is true but hours were recorded');
  return errors;
}
const problems = validateProgress(data);
if (problems.length) throw new Error('src/data/living/progress.json: ' + problems.join('; '));
export const progress = data;

// Plain explanations of the published error rates. Lower is better for all of these.
export const METRICS = {
  WER: { name: 'Word error rate', per: 'words', explain: (v) => `Of every 100 words, the machine got about ${Math.round(v * 100)} wrong.` },
  CER: { name: 'Character error rate', per: 'letters', explain: (v) => `Of every 100 letters, the machine got about ${Math.round(v * 100)} wrong.` },
};
export const explainScore = (s) => METRICS[s.metric]?.explain(s.value) ?? `${s.metric}: ${s.value} (see the model card for what this measures).`;
// Show a people count: a number, or the words
export const people = (v) => (v === FEWER ? 'Fewer than 3' : String(v));
export const peopleValue = (v) => (v === FEWER ? null : v);
