// The same upcoming list as /calendar/, as an iCalendar file built at build time (decision #156). No external calls.
import { buildCalendar, toIcs } from '../../lib/calendar.js';

export function GET() {
  return new Response(toIcs(buildCalendar()), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
