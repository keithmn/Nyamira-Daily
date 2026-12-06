// Assembly alerts (public participation notices, sitting breakdowns, weekly roundups, deadlines).
// Pure helpers shared by scripts/alerts/* and the pages, feeds and calendar file. No network, no personal data.
// An alert is public only when status is 'approved' (an editor accepted it through a reviewed import file).
import crypto from 'node:crypto';

export const SITE = 'https://gusiidaily.org';
export const KINDS = ['participation-notice', 'sitting-breakdown', 'weekly-roundup', 'deadline'];
export const KIND_LABEL = {
  'participation-notice': 'Public participation notice',
  'sitting-breakdown': 'Sitting breakdown',
  'weekly-roundup': 'Weekly roundup',
  deadline: 'Deadline',
};
// Kisii first, then Nyamira, everywhere. 'both' is allowed only for a weekly roundup, which lists each county separately.
export const COUNTY_ORDER = ['kisii', 'nyamira'];
export const COUNTY_NAME = { kisii: 'Kisii', nyamira: 'Nyamira', both: 'Kisii and Nyamira' };
export const STATUSES = ['draft', 'approved', 'rejected'];
export const VERIFICATION = 'OFFICIAL_RECORD';
export const ERROR_LINE = 'Spotted an error? Tell us';
export const CORRECTIONS_URL = `${SITE}/about/corrections/`;
export const EMPTY_STATE = 'No alerts yet. We publish only checked notices.';

// The only fields an alert may carry. No name, phone, email or subscriber field exists, by design.
export const ALERT_FIELDS = ['id', 'kind', 'county', 'title', 'summary', 'date', 'event_date', 'when', 'where', 'source_document', 'sources', 'sections',
  'verification_status', 'status', 'approved_by', 'approved_at', 'drafted_by', 'created', 'content_hash', 'days_from_created'];

const iso = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---- date arithmetic (UTC, whole days) ----
export const toUtc = (s) => Date.parse(`${s}T00:00:00Z`);
export const addDays = (s, n) => new Date(toUtc(s) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / 86400000);
export const weekday = (s) => DAYS[new Date(toUtc(s)).getUTCDay()];
export const longDate = (s) => `${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;
export const shortDay = (s) => `${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1]}`;
export const mondayOf = (s) => addDays(s, -((new Date(toUtc(s)).getUTCDay() + 6) % 7));

// ---- hashing ----
export function contentHash(a) {
  const core = { kind: a.kind, county: a.county, title: a.title, summary: a.summary, date: a.date, event_date: a.event_date ?? null, when: a.when ?? null, where: a.where ?? null, source_document: a.source_document, sources: a.sources ?? null, sections: a.sections ?? null };
  return crypto.createHash('sha256').update(JSON.stringify(core)).digest('hex').slice(0, 16);
}
export const idFor = (...parts) => crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 10);

// ---- validation ----
const PRAISE_BLAME = /\b(excellent|outstanding|impressive|great|best|worst|good|bad|poor|failed|failure|corrupt|corruption|scandal|shameful|disappointing|brilliant|hero|villain|lazy|incompetent|successful|unsuccessful|exceptional)\b/i;
const PERSONAL = /(\+?\d[\d\s-]{8,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)/;
const sentences = (t) => String(t).replace(/"[^"]*"/g, 'X').split(/[.!?](?:\s+|$)/).map((s) => s.trim()).filter(Boolean);
export const sentenceCount = (t) => sentences(t).length;

export function validateAlerts(list) {
  const errors = [];
  const seen = new Set();
  (Array.isArray(list) ? list : []).forEach((a, i) => {
    const at = `alerts[${i}]${a?.id ? ` (${a.id})` : ''}`;
    for (const k of Object.keys(a ?? {})) if (!ALERT_FIELDS.includes(k)) errors.push(`${at}: field ${k} is not allowed`);
    for (const k of ['id', 'kind', 'county', 'title', 'summary', 'date', 'verification_status', 'status']) if (!a?.[k]) errors.push(`${at}: missing ${k}`);
    if (a?.id && seen.has(a.id)) errors.push(`${at}: duplicate id`);
    seen.add(a?.id);
    if (a?.kind && !KINDS.includes(a.kind)) errors.push(`${at}: unknown kind ${a.kind}`);
    if (a?.county && !(COUNTY_ORDER.includes(a.county) || (a.county === 'both' && a.kind === 'weekly-roundup'))) errors.push(`${at}: county must be kisii or nyamira (both only for a weekly roundup)`);
    if (a?.status && !STATUSES.includes(a.status)) errors.push(`${at}: status must be draft, approved or rejected`);
    if (a?.verification_status && a.verification_status !== VERIFICATION) errors.push(`${at}: verification_status must be ${VERIFICATION}`);
    for (const k of ['date', 'event_date']) if (a?.[k] != null && !iso.test(a[k])) errors.push(`${at}: ${k} must be YYYY-MM-DD`);
    const sd = a?.source_document;
    if (!sd || !sd.title || !/^https?:\/\/\S+$/.test(sd.url ?? '')) errors.push(`${at}: a source_document with a title and an http link is required`);
    if (a?.summary) {
      const n = sentenceCount(a.summary);
      if (n < 1 || n > 4) errors.push(`${at}: summary must be 1 to 4 sentences (has ${n})`);
    }
    const text = [a?.title, a?.summary, a?.when, a?.where, ...(a?.sections ?? []).map((s) => s.text)].filter(Boolean).join(' ');
    if (PERSONAL.test(text)) errors.push(`${at}: text looks like it holds a phone number or an email address`);
    // The source's own title is quoted as written, so the praise and blame check runs on our wording only.
    const ours = [a?.summary ?? ''].join(' ').replace(/"[^"]*"/g, '');
    if (PRAISE_BLAME.test(ours)) errors.push(`${at}: wording must be neutral (no praise or blame)`);
    if (a?.status === 'approved' && !(a.approved_by && a.approved_by !== 'none')) errors.push(`${at}: an approved alert needs approved_by`);
    if (a?.status !== 'approved' && a?.approved_by && a.approved_by !== 'none') errors.push(`${at}: only an approved alert has approved_by`);
  });
  return errors;
}

// ---- selecting and ordering ----
const countyRank = (c) => (COUNTY_ORDER.includes(c) ? COUNTY_ORDER.indexOf(c) : COUNTY_ORDER.length);
// Latest first; ties by county (Kisii first), then id, so the order never depends on input order.
export const sortAlerts = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || countyRank(a.county) - countyRank(b.county) || a.id.localeCompare(b.id));
export const approvedAlerts = (list) => sortAlerts((list ?? []).filter((a) => a.status === 'approved'));
export const forCounty = (list, county) => list.filter((a) => a.county === county || a.county === 'both');
export const alertPath = (a) => `/alerts/#${a.id}`;
export const alertUrl = (a) => `${SITE}/alerts/#${a.id}`;

// Public JSON: only approved alerts, only public fields.
export function publicJson(list, generated = null) {
  const keep = ['id', 'kind', 'county', 'title', 'summary', 'date', 'event_date', 'when', 'where', 'source_document', 'sources', 'sections', 'verification_status', 'approved_by', 'approved_at'];
  return {
    schema: 1,
    note: 'Approved assembly alerts from Gusii Daily. Free to read. Each cites its official source. No subscriber data is collected.',
    generated, count: approvedAlerts(list).length,
    alerts: approvedAlerts(list).map((a) => Object.fromEntries(keep.filter((k) => a[k] != null).map((k) => [k, a[k]]))),
  };
}

// ---- RSS 2.0 ----
const xml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const rfc822 = (d) => new Date(`${d}T07:00:00Z`).toUTCString();
export function toRss(list, { generated = null } = {}) {
  const items = approvedAlerts(list);
  const L = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">', '<channel>',
    '<title>Gusii Daily alerts: county assemblies</title>', `<link>${SITE}/alerts/</link>`,
    `<atom:link href="${SITE}/alerts.xml" rel="self" type="application/rss+xml"/>`,
    '<description>Checked notices about public participation sittings and county assembly sessions in Kisii and Nyamira. Free to read. Each cites its official source.</description>',
    '<language>en</language>'];
  if (generated) L.push(`<lastBuildDate>${rfc822(generated)}</lastBuildDate>`);
  for (const a of items) {
    L.push('<item>', `<title>${xml(`${COUNTY_NAME[a.county]}: ${a.title}`)}</title>`, `<link>${alertUrl(a)}</link>`, `<guid isPermaLink="false">${xml(a.id)}</guid>`,
      `<pubDate>${rfc822(a.date)}</pubDate>`, `<category>${xml(KIND_LABEL[a.kind])}</category>`,
      `<description>${xml(`${a.summary} Source: ${a.source_document.title} (${a.source_document.url}). ${ERROR_LINE}: ${CORRECTIONS_URL}`)}</description>`, '</item>');
  }
  L.push('</channel>', '</rss>');
  return L.join('\n') + '\n';
}

// ---- iCalendar for upcoming participation notices (a stated date only; never inferred) ----
const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
export function foldLine(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = ''; let bytes = 0; let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = ' ' + ch; bytes = 1 + n; limit = 75; } else { cur += ch; bytes += n; }
  }
  out.push(cur);
  return out.join('\r\n');
}
const compact = (s) => s.replace(/-/g, '');
export function toParticipationIcs(list, { today, now = new Date() } = {}) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gusii Daily//Participation notices//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Gusii Daily: public participation notices'];
  for (const a of approvedAlerts(list).filter((x) => x.kind === 'participation-notice' && x.event_date && (!today || x.event_date >= today)).reverse()) {
    const desc = [a.summary, a.where ? `Venue: ${a.where}` : null, `Source: ${a.source_document.title}. ${a.source_document.url}`].filter(Boolean).join(' ');
    L.push('BEGIN:VEVENT', `UID:${a.id}@gusiidaily.org`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(a.event_date)}`, `DTEND;VALUE=DATE:${compact(addDays(a.event_date, 1))}`,
      `SUMMARY:${icsEsc(`${COUNTY_NAME[a.county]}: ${a.title}`)}`, `DESCRIPTION:${icsEsc(desc)}`, ...(a.where ? [`LOCATION:${icsEsc(a.where)}`] : []), `URL:${alertUrl(a)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(foldLine).join('\r\n') + '\r\n';
}

// ---- post text for the outbox (never posted by us) ----
export const KISWAHILI_SLOT = '[KISWAHILI VERSION: to be written by a native speaker. Do not machine-translate. Leave this slot until a person supplies the text.]';
export function postTexts(a) {
  const link = alertUrl(a);
  const head = `${COUNTY_NAME[a.county]}: ${a.title}`;
  const tail = `${ERROR_LINE}: ${CORRECTIONS_URL}`;
  const src = `Source: ${a.source_document.title}\n${a.source_document.url}`;
  const whatsapp = [`*${head}*`, '', a.summary, '', src, `More: ${link}`, '', tail, 'Free to read. We never ask for your phone number or email.', '', KISWAHILI_SLOT].join('\n');
  const facebook = [head, '', a.summary, '', src, `More: ${link}`, '', tail, '', KISWAHILI_SLOT].join('\n');
  // X: 280 characters. Fit the first sentences of the summary around the fixed parts.
  const fixed = (body) => `${head}\n${body}\n${link}\n${tail}`;
  let body = a.summary;
  const parts = sentences(a.summary);
  while (fixed(body).length > 280 && parts.length > 1) { parts.pop(); body = parts.join('. ') + '.'; }
  if (fixed(body).length > 280) body = body.slice(0, Math.max(0, 280 - fixed('').length - 1)).trimEnd() + '…';
  const x = fixed(body);
  return { whatsapp: whatsapp + '\n', x: x + '\n\n' + KISWAHILI_SLOT + '\n', facebook: facebook + '\n' };
}
