# Decision 102: National corrections reuse the main site's service

**Decision.** **National corrections reuse the main site's service** (3 Nov 2026, owner: "Reuse the main site's form"; replaces the wait in #101). `apps/national/functions/api/` re-exports the main site's corrections, review and export endpoints from `functions/`, so both sites share one set of rules: Turnstile, three reports an hour per address, a keyed hash of the address kept one hour, and deletion after the retention period. The national product runs them on its own Cloudflare Pages project, D1 database and keys. The schema is unchanged: the figure a reader came from is stored in the page field as `/corrections/?figure=<id>`. The form appears only when the build has `PUBLIC_CORRECTION_INTAKE_ENABLED`, a Turnstile site key and a retention period. Only then does the corrections page, and no other, allow Turnstile's script in its content security policy. Turnstile is the one outside script the product allows, as build brief 7.4 provides for forms.

**Why.** One service to maintain and review, not two that drift apart. Reports for the two sites stay in separate databases, because they are different publications with different reviewers.

[Back to the decisions index](../DECISIONS.md)
