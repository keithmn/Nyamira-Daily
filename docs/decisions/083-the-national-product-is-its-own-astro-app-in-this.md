# Decision 83: The national product is its own Astro app in this repo

**Decision.** **The national product is its own Astro app in this repo** (1 Nov 2026, owner). npm workspaces: `apps/national` beside the Gusii Daily site, which stays at the repo root for now. Shared code moves into `packages/engine` only when both apps need it, and no logic is copied between them. The national app gets its own domain and its own Cloudflare Pages project.

**Why.** The national product is meant to become the umbrella brand, so it needs its own identity. A separate app can have a strict Content-Security-Policy from its first page (the main site has none, and four inline scripts in `Base.astro`) and does not lengthen a build of over 2,800 pages. Cost: two deployments, and shared components' styles must first come out of `global.css`.

[Back to the decisions index](../DECISIONS.md)
