// Shared wrapper for machine-readable outputs (/api/…), documented on /about/data/ (Data and licences).
export const licence = {
  licence: 'Sourced public record, licensed for reuse. Reuse of this file needs a licence (free for public-interest use, paid for companies); see /about/data/. Quoting a figure with credit to Gusii Daily and a link to the page needs no licence. Draft terms, pending legal review.',
  credit: 'Source: Gusii Daily',
  note: 'Data derived from OpenStreetMap is © OpenStreetMap contributors, ODbL. Ward boundaries: geoBoundaries, CC BY 4.0.',
};
export function json(body, site) {
  return new Response(JSON.stringify({ ...licence, site: site?.toString(), generated: new Date().toISOString().slice(0, 10), ...body }, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
export function text(body) {
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
