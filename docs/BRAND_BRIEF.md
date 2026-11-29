# Brand brief: Gusii Daily

Status: the **Gusii Daily v5 brand** (decision #139, 28 Nov 2026), from the v5 kit (`GusiiDaily_Web_Pack_v5`; the full kit and the PDF guide are downloadable at `/about/brand/`). It replaces kit v4 (#133), dark mode (#135) and the green Contribute button (#137); earlier briefs are in Git history.

## Who we are

**Gusii Daily is the Abagusii community's living record of language, land and public life**, built in public with the community. It digitises the Ekegusii language and Abagusii culture (words, proverbs, names, clans and heritage, seeds, trees and medicinal knowledge) and keeps a civic record of places, public money and the local economy. It is a product of **Underdawgs Rising Group**, a media tech company.

- **"Daily" means forever:** an enduring, everyday keeper of the community's knowledge. It is not a news brand.
- It is **not** the county government and must never look official. It is non-partisan.
- Every fact carries a source and an evidence label.

## Audience

The Abagusii of Kisii and Nyamira counties, in Nairobi and in the diaspora; mostly young; many on low-cost Android phones and expensive data, sharing on WhatsApp. Many speak Ekegusii and Kiswahili at home. Partners: researchers, universities, schools, funders and language-technology companies.

## Personality

African modern. Curious, calm, trustworthy, independent, quietly proud of place. Warm, local, never loud, corporate, governmental or partisan.

## The logo

- **Icon:** a green circle with a lowercase g cut out of it. The brown **seed** sits just above the flat top of the g, like the dot on an i.
- **Wordmark:** "gusii daily" in Poppins SemiBold; the letters **ai** are Inter, smaller, raised and underlined. It is artwork: **never set "gusii daily" in a font**.
- **Files:** `public/brand/v5/gusii-daily_*` (logo-horizontal, logo-stacked, wordmark and icon, each in `_colour`, `_colour-reverse`, `_black`, `_white` and `_on-*` versions) and the 3D icon. Favicons and app icons are at the site root.
- **Which version:** full colour on cream and light surfaces; reverse on Ink; black on Signal Green. The icon alone below 360px of width.
- **Size and space:** the horizontal logo at least 120px wide (32-40px tall in the header); clear space of a quarter of the icon height all round.
- **3D icon:** hero use only (covers, video intros, the brand page), large, never beside the flat logo and never as a favicon.
- **Never** retype, redraw, recolour, stretch or crop the logo, move the seed, or add shadows or glows. Changes come from the brand kit, not code. The old `Nyamira-Daily_*` and `NY-Watch_*` files stay in `public/brand/` until the owner approves removing them.

## Colour

| Role | Colour | Hex | Job |
|---|---|---|---|
| **Primary** | Signal Green | `#1FD07A` | The icon, statement blocks, fills and bars: the one loud accent per view. Never text on light backgrounds |
| **Secondary** | Seed Brown | `#B07B47` | The seed, **buttons** (pills with Ink text), dots before kickers, the active-section marker, the second chart series. **Never text** |
| Neutral | Cream | `#F4F0EA` | The background of every page |
| Neutral | Seed tint | `#F7F2ED` | Cards and reading surfaces (Seed Brown 10% over white; owner: pure white was too loud). Fields use `#FCFAF8` (4%) |
| Neutral | Deep cream | `#E3D7C5` | Stages for printed sheets and photos, the beta strip |
| Neutral | Ink | `#111111` | All text, covers, dark panels, the footer |
| Support | Green Deep | `#0E8F50` | **Only where 3:1 is enough:** focus rings, large figures, icons, underlines. It is 4.2:1 on white and 3.6:1 on cream, too faint for small text |

- Green leads, brown supports: a view never has more brown than green.
- Green backgrounds take Ink text and brown buttons.
- There is **no dark mode** (#139) and no red.
- Evidence-label styling stays separate from brand colour.

## Type

| Role | Typeface | Use |
|---|---|---|
| **Primary** | **Poppins** SemiBold (600) and Medium (500) | Titles, big figures, headings, buttons, navigation, form labels: most of what people read |
| **Secondary** | **Inter** Medium and Bold | Used sparingly: long reading text, small print, footnotes |
| Labels | **Space Grotesk** Bold, uppercase | Kickers and small labels only, with a seed dot before them |

Self-hosted Latin subsets in `public/brand/fonts/` (OFL). Tight letter-spacing (−2%) for titles. Sentence case for titles and menus; capitals only in small labels.

## Interface

- **Buttons:** primary is a Seed Brown pill with Ink text, Poppins SemiBold, at least 44px tall; secondary is an Ink outline pill. Hover: Ink with light text.
- **Links:** Ink and underlined; on hover the underline turns Green Deep (the text stays Ink).
- **Cards:** Seed tint, 16px radius, the soft shadow from the tokens. No dashed boxes, hard shadows, gradients or glows.
- **Forms:** a card on cream; visible Poppins Medium labels; fields with a 1px Ink-55% edge; a 2px Green Deep focus ring with a 2px offset; errors with an icon and a thicker Ink edge, never colour alone; success as a green panel with Ink text.

## Header and navigation (#137, #139, restyled by #145)

- **Header bar:** a **Signal Green** bar with the kit's **black** logo (`gusii-daily_logo-horizontal_black.svg`; the black icon below 360px). Text, icons and outlines on the bar are **Ink** (about 9.3 to 1). The active section is marked by a 2px **Ink underline**: Seed Brown is 1.8 to 1 on green, so no brown dot, button or edge sits on the bar. Search is an Ink-outline pill; the language switch is an Ink-outline pill with the chosen language filled Ink. Focus rings on the bar are Ink. The page below stays cream; the beta strip and sub-navigation are cream tones, and the sub-navigation marks the current page with an Ink pill, not a second green.
- **Four sections:** Gusii, Counties, Stories, About, in Poppins, sentence case. **No Contribute button** for now; Contribute is a page in About.
- **Sub-navigation:** the section's groups as one row, then the pages of the group you are in; a group with one page shows without a heading; Stories is a flat list. Generated from `src/nav.js` (checked against the domain registry by `src/nav.test.js`).
- **Language switch:** English, Ekegusii (once a fluent speaker has checked every label; never machine-translated) and Kiswahili. It appears only when there is a real choice.
- **On phones:** a bottom tab bar on the light surface with Home, Gusii, Counties, Stories and About, text labels on every tab, Ink icons and a Seed Brown dot on the active tab (fine on cream, 3.2 to 1). The menu drawer lists the four sections with their groups.
- **Words:** "Ekegusii" names the language; "Gusii" names the section and the brand.
- **Open point (owner O5):** a green bar plus green map steps on one screen is two loud greens; the map ramp should use lighter steps of the same green with an Ink outline per ward.

## Voice

Plain words, short sentences, the number first, the source always. Respectful of elders and of every clan. Say "built in public, with the community". Ask the owner before adding "Gusii AI" to visible text: the trademark is Gusii Daily.

## Avoid

- Anything that looks like the county government: crests, seals, the county's own colours, the county codes 045 (Kisii) and 046 (Nyamira), or abbreviations such as "NYA".
- **Party symbols and colours** (check the IEBC register of party symbols).
- **Clan totem animals** as brand marks: each belongs to particular clans, so using one would favour one group over others.
- Animals seen as bad omens, such as owls and chameleons.
- Generic globes, generic chart icons, stock "tech" gradients.

## For developers

- Tokens: `src/styles/brand-tokens.css` (the v5 kit, imported first) and the palette block plus the "Brand v5" layer at the end of `src/styles/global.css`. Never hard-code colours in components.
- Fonts are local assets under `public/brand/fonts/`.
- `apps/national` (the national budget product) keeps its own fonts and tokens.
