import data from '../../data/alerts.json' with { type: 'json' };
import { toParticipationIcs } from '../../lib/assembly-alerts.js';
export function GET() { return new Response(toParticipationIcs(data.alerts, { today: new Date().toISOString().slice(0, 10) }), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } }); }
