import data from '../data/alerts.json' with { type: 'json' };
import { publicJson } from '../lib/assembly-alerts.js';
export function GET() { return new Response(JSON.stringify(publicJson(data.alerts, data.generated), null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } }); }
