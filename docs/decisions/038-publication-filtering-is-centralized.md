# Decision 38: Publication filtering is centralized

**Decision.** **Publication filtering is centralized** (25 Oct 2026). Public content excludes drafts and future `publishAt` entries from pages, search, alerts APIs, RSS and other `entries()` consumers. Number-of-the-week entries dated in the future are also withheld. Draft previews are local-only; public builds reject `ND_DRAFTS=1`.

**Why.** A draft or scheduled item must not leak through a secondary output.

[Back to the decisions index](../DECISIONS.md)
