# Decision 16: No regex literals in `.astro` frontmatter of pages that use `getStaticPaths`

**Decision.** **No regex literals in `.astro` frontmatter of pages that use `getStaticPaths`**

**Why.** Astro's compiler mis-parsed one and failed with `Unexpected "export"`. Use helpers in `src/lib/fmt.js` instead.

[Back to the decisions index](../DECISIONS.md)
