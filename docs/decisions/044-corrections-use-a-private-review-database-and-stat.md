# Decision 44: Corrections use a private review database and static public pages

**Decision.** **Corrections use a private review database and static public pages** (26 Oct 2026). Cloudflare Pages Functions + D1 receive reports and keep decisions; Cloudflare Access protects editor APIs, Turnstile and a short-window HMAC IP limiter protect intake. Submissions are unverified leads and intake is disabled unless explicitly configured. A reviewer must enter public wording and source/date; acceptance does not publish. The static correction log and underlying site data change only through a reviewed repository update and rebuild.

**Why.** A database can make review workable without putting every public page behind a live database. No report is silently converted into a public claim.

[Back to the decisions index](../DECISIONS.md)
