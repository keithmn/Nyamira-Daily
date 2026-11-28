# Brand brief: Gusii Daily

Status: the **Gusii Daily brand kit** (decision #133, 27 Nov 2026), as refined by Brand v4 (cream base, Seed Brown buttons on green), dark mode (#135) and navigation v2 (#137). This replaces the Nyamira Daily brief (kit v1, the avocado pin, League Spartan and Varela Round, the two-colour rule of #110/#111), which is kept in Git history.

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

- **Wordmark:** lowercase **"gusii daily"**, with **brown seeds on the i's**. The seeds are the brand's signature detail.
- **Icon:** a **g inside a circle**, for the favicon, app icon, video corner and social avatar.
- **Files:** `public/brand/Gusii-Daily_*`. The full-colour files work on white, cream and charcoal.
- **Never** retype, redraw, recolour, stretch or crop the logo, and never change the letters' font or colour. Changes come from the brand kit (Canva), not code. The old `Nyamira-Daily_*` and `NY-Watch_*` files stay in `public/brand/` until the owner approves removing them.

## Colour

| Name | Value | Use |
|---|---|---|
| Signal Green | `#1FD07A` | The brand colour: fills, bars, the main action (Contribute), highlights. Never text on white (fails contrast); dark text goes on green |
| Charcoal | `#2A2A28` | Text, dark panels; with near-black `#111111` for the darkest panels |
| Deep green | `#1C5E3C` | Green where it must read on white |
| Green tint | `#E2F8EC` | Soft highlights |
| Seed Brown | `#B07B47` (light tint `#D9B58F` for charts) | The seed: the logo, the dot before section labels and kickers, the active-section marker in the menu, a featured marker, a second chart series, and **buttons on green panels** (with dark text) |
| Cream | `#F4F0EA` (deep `#E3D7C5`) | The page base and the stage behind cards |
| White | `#FFFFFF` | Cards and reading surfaces |

Seed Brown is never body text, never a large background, never an evidence label, and never means "bad". Evidence-label styling stays separate from brand colour.

**Dark mode (#135):** follows the phone's setting; readers can switch. Page `#111111`, surface `#1E1E1C`, text `#FFFFFF`, quiet text `#B3B3AD`, lines `#3A3A37`; Signal Green is the text green on dark.

## Type

| Role | Typeface |
|---|---|
| Titles and big figures | **Poppins SemiBold** |
| Text, menus, buttons | **Inter** Medium and Bold |
| Small labels and kickers | **Space Grotesk** Bold, uppercase, letter-spaced |

Self-hosted Latin subsets, about 45 KB in all. Sentence case for titles and menus; capitals only in small labels.

## Navigation (#137)

- **Five sections, in order of the mandate:** Gusii, Places, Money, Stories, About. Plain Inter labels, sentence case.
- **The section you are in carries a Seed Brown dot** beneath its label (on phones, above the tab icon).
- **One filled button: Contribute**, in Signal Green with dark text. It gathers every way to add to Gusii Daily.
- **Language switch:** English, Ekegusii (once a fluent speaker has checked every label; never machine-translated) and Kiswahili (shows a page's Kiswahili summary). It appears only when there is a real choice.
- **On phones:** a bottom tab bar with Home, Gusii, Places, Money and Contribute; everything else is in the menu.
- **Words:** "Ekegusii" names the language; "Gusii" names the section and the brand.

## Voice

Plain words, short sentences, the number first, the source always. Respectful of elders and of every clan. Say "built in public, with the community"; describe the database and the community's record, not "building an AI", in public copy.

## Avoid

- Anything that looks like the county government: crests, seals, the county's own colours, the county codes 045 (Kisii) and 046 (Nyamira), or abbreviations such as "NYA".
- **Party symbols and colours:** nothing resembling a political party's symbol or colours (check the IEBC register of party symbols).
- **Clan totem animals:** each belongs to particular clans, so using one would favour one group over others.
- Animals seen as bad omens, such as owls and chameleons.
- Generic globes, generic chart icons, stock "tech" gradients.

## Tests

- The icon alone, in one colour, at 32 px, still reads as Gusii Daily.
- It works embroidered on a T-shirt and printed in black on a photocopied flyer.
- A resident shown it without the name would guess "something about our place and language", not "a county department", "a party" or "a bank".

## For developers

- Every colour is a token in `src/styles/global.css` (`--nd-green`, `--nd-brown`, `--gd-cream` and the rest), with a dark-mode set. Never hard-code colours in components.
- Fonts are local assets under `public/brand/fonts/`.
- `apps/national` (the national budget product) keeps its own fonts and tokens.
