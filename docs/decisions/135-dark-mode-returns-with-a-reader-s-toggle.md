# Decision 135: Dark mode returns, with a reader's toggle

**Decision.** **Dark mode returns, with a reader's toggle** (27 Nov 2026, owner asked to revisit). Revisits #111, which removed dark mode for one theme. The site follows the phone's light or dark setting; a toggle in the header and the phone menu lets a reader choose, and the choice is remembered in their browser (`nd-theme`). Dark values are the kit's dark tokens (`tokens.css`: page `#111111`, surface `#1E1E1C`, text `#FFFFFF`, muted `#B3B3AD`, line `#3A3A37`), with Signal Green as the text green on dark. Text that sat in charcoal on dark panels now uses the `--ink` role; dark text on green buttons keeps the `--brand-ink` token. Light mode is unchanged. Not yet checked: every chart and table at 390px in dark, and the map's grey wards, which are light on dark.

[Back to the decisions index](../DECISIONS.md)
