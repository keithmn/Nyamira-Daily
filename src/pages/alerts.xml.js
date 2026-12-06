import data from '../data/alerts.json' with { type: 'json' };
import { toRss } from '../lib/assembly-alerts.js';
export function GET() { return new Response(toRss(data.alerts, { generated: data.generated }), { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } }); }
