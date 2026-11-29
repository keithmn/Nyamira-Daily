// Site-wide switches. Fill these in before launch.
import impact from './data/impact.json' with { type: 'json' };

// Public beta banner. Set to false when you are confident in the data and ready for full launch.
export const beta = true;

// Privacy-respecting analytics (strategy doc: docs/strategy/OPEN_SOURCE_TOOLS.md).
// Set `provider` to 'plausible' or 'umami' and fill in `src` and (for Umami) `websiteId`.
// Leave provider empty to disable. The script tag is added to Base.astro only when enabled.
export const analytics = {
  provider: '',       // 'plausible' | 'umami' | '' (disabled)
  src: '',            // e.g. 'https://plausible.io/js/script.js' or 'https://analytics.gusiidaily.org/script.js'
  websiteId: '',      // Umami only: the site's data-website-id
};

export const contact = {
  whatsapp: '',  // e.g. '2547XXXXXXXX' — turns on "Tell us" and "Get updates"
  email: '',
};
// Election period (decision #77). The 2027 General Election is on 10 Aug 2027; the IEBC's campaign expenditure
// period starts six months before. Between `from` and `to` (inclusive, YYYY-MM-DD) the election notice shows on
// Government, Elections, Leaders and NY Watch pages: no paid political content, equal treatment of candidates.
// Check the dates against the IEBC's gazetted timetable before relying on them.
export const electionPeriod = { from: '2027-02-10', to: '2027-08-24', electionDate: '2027-08-10' };
export function inElectionPeriod(today = new Date().toISOString().slice(0, 10)) {
  return Boolean(electionPeriod.from && electionPeriod.to && today >= electionPeriod.from && today <= electionPeriod.to);
}

// NY Watch (decision #63, recast by #79): the data review podcast hosted by the founder. A scheduled hour alone
// is not evidence that a broadcast is live.
// Status values: planned, scheduled, confirmed_live, or recorded.
export const show = { status: 'scheduled', start: 22, end: 23, liveUrl: '', confirmedAt: '', recordingUrl: '' };
// Media (decision #63): the daily show's YouTube channel and the NY Watch podcast. Leave empty until they exist;
// episodes live in src/content/episodes/.
export const media = { showChannelUrl: '', podcastUrl: '' };

// Social accounts for the footer (decision #68). Full https links to the real, owned accounts only;
// an empty value hides that icon. Order here is the order in the footer.
export const social = {
  whatsapp: '',   // WhatsApp Channel link, e.g. https://whatsapp.com/channel/...
  youtube: '',
  facebook: '',
  x: '',
  instagram: '',
  tiktok: '',
};
export const socialLinks = Object.entries(social).filter(([, url]) => /^https:\/\//.test(url));

export const hasContact = Boolean(contact.whatsapp || contact.email);

// Community reporting stays disabled until both a monitored channel and a response owner are configured.
export const reportFormUrl = '';
export const reportResponseRole = '';
export const canReport = Boolean((contact.whatsapp || reportFormUrl) && reportResponseRole);
// Adopt a project: the sign-up form for volunteers and school clubs
export const adoptSignupUrl = '';

// Pages that exist but have no real content yet. They stay reachable by
// link, are tagged "Planned" in menus, and are left out of the home page.
export const planned = new Set([
  '/tell-us/', '/subscribe/',
  // Phase 1 scaffolding (docs/EXPANSION_SPEC.md 1.7): planned until real entries exist
  '/whats-working/', '/people/', '/heritage/', '/fact-check/',
  // Built once as pages but cut in the refocus (decision #110): redirects.json sends them elsewhere, so nothing may link or search to them
  '/alerts/', '/ask/', '/take-part/submission/',
  // Their new addresses (decision #146): built when their round comes (brief section 13)
  '/counties/services/whats-working/', '/counties/government/ask/', '/counties/government/submission/',
  '/counties/environment/alerts/', '/stories/fact-checks/', '/stories/people/',
  '/diaspora/', '/schools-programme/', '/fellowship/', '/state-of-nyamira/',
  // Media, news and heritage databases (decisions #63-#65): planned until their first checked entries
  '/news/', '/show/', '/ny-watch/', '/gusii/clans/', '/gusii/knowledge/',
  // Phase 2: planned until a channel is set above
  ...(canReport ? [] : ['/about/contribute/report/', '/about/contribute/report/clinic/']),
  ...(adoptSignupUrl ? [] : ['/adopt/']),
  // Impact log (decision #76): planned until the first entry is logged
  ...(impact.entries.length > 0 ? [] : ['/impact/']),
]);
