# Decision 43: Public builds fail closed on missing or placeholder domains

**Decision.** **Public builds fail closed on missing or placeholder domains** (25 Oct 2026). A public build requires an explicit real HTTPS `ND_SITE_URL` and rejects reserved/local hosts and draft-preview mode. `ND_PREVIEW_BUILD=1` is only for local/CI preview builds and is rejected on recognized production hosts.

**Why.** A placeholder domain or draft content must not be published accidentally.

[Back to the decisions index](../DECISIONS.md)
