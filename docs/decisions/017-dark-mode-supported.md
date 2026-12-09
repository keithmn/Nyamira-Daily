# Decision 17: Dark mode supported

**Decision.** **Dark mode supported**: follows the phone's setting, with a light/dark toggle in the header (24 Oct 2026). A small script in `Base.astro`'s `<head>` sets `data-theme` before the page draws; dark tokens are under `:root[data-theme="dark"]` in `global.css`. The reader's choice is saved in their browser; choosing the same as the phone clears it. Without JavaScript, pages are light.

**Why.** Many phones default to dark mode, and some readers want to choose. The toggle takes header space, so phones narrower than about 430px show the logo symbol rather than the full logo.

[Back to the decisions index](../DECISIONS.md)
