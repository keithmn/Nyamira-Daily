// The land tree in one helper (decision #141, docs/HIERARCHY.md section 2):
// county -> constituency -> ward -> place. Built from src/county.js (counties) and src/data/ward-register.json
// (the IEBC ward register). Hrefs point only at pages that exist; nothing is guessed.
import { counties as countyList } from '../county.js';
import register from '../data/ward-register.json' with { type: 'json' };

const anchor = (s) => s.toLowerCase().split(' ').join('-');
const wardBySlugMap = new Map(register.wards.map((w) => [w.slug, w]));

export const counties = () => countyList.map((c) => ({ key: c.slug, name: c.name, countyName: c.countyName, href: `/counties/${c.slug}/` }));

export function constituencies(county) {
  return register.constituencies
    .filter((c) => !county || c.county === county)
    .map((c) => ({ key: c.name, code: c.code, name: c.name, county: c.county, href: constituencyHref(c.county, c.name) }));
}

// Every constituency has its own page (decision #160): /counties/<county>/<constituency-slug>/, for both counties.
export const constituencySlug = (name) => anchor(name);
export const constituencyHref = (county, name) => `/counties/${county}/${constituencySlug(name)}/`;
export const constituencyBySlug = (county, slug) => register.constituencies.find((c) => c.county === county && constituencySlug(c.name) === slug) ?? null;

export function wards({ county, constituency } = {}) {
  return register.wards.filter((w) => (!county || w.county === county) && (!constituency || w.constituency === constituency));
}

export const wardBySlug = (slug) => wardBySlugMap.get(String(slug ?? '')) ?? null;

// Every register ward has a page at /ward/<slug>/ (full ward or register-only page).
export const hasWardPage = (slug) => wardBySlugMap.has(slug);

// chainFor({ ward: 'bogichora', place: { id: 'nym-f0001', name: 'Ensoko Primary School' } })
// Place is optional. An unknown ward gives a single ward entry flagged `unknown: true` with no href: the county and
// constituency are never guessed.
export function chainFor({ ward, place } = {}) {
  const chain = [];
  const w = wardBySlug(ward);
  if (w) {
    const c = countyList.find((x) => x.slug === w.county);
    chain.push({ level: 'county', key: c.slug, name: c.countyName, href: `/counties/${c.slug}/` });
    chain.push({ level: 'constituency', key: w.constituency, name: w.constituency, href: constituencyHref(w.county, w.constituency) });
    chain.push({ level: 'ward', key: w.slug, name: `${w.name} Ward`, href: hasWardPage(w.slug) ? `/counties/wards/${w.slug}/` : null });
  } else if (ward) {
    chain.push({ level: 'ward', key: String(ward), name: String(ward), href: null, unknown: true });
  }
  if (place?.id) chain.push({ level: 'place', key: place.id, name: place.name ?? place.id, href: `/counties/places/${String(place.id).toLowerCase()}/` });
  return chain;
}

// Crumbs for PageHead: `Counties` first, then the chain. PageHead drops the last item (the current page), so pass
// `current` to name it; for a place page the place itself is that last item.
export function crumbsFor(args, { current } = {}) {
  const crumbs = [{ href: '/counties/', label: 'Counties' }, ...chainFor(args).map((c) => ({ href: c.href, label: c.name }))];
  if (current) crumbs.push({ href: null, label: current });
  return crumbs;
}
