# Text sharing: from the website to the Ekegusii text intake

How written words, proverbs, names, stories, songs and sayings shared with Gusii Daily reach the gusii-ai text intake (decision #138). Voice is not covered here: no voice is collected until the data-protection impact assessment is cleared.

## What the website does today (checked 28 Nov 2026)

| Page | How it collects | Where it goes |
|---|---|---|
| `/community/share/` | The contact form (`src/components/ContactForm.astro`) with the topics story, volunteer, tip and concern. Free text, plus an optional name and phone or email. | `functions/api/contact.js` saves it in the D1 table `contact_messages` for the editor (and can forward a copy). **Off** until `PUBLIC_CONTACT_INTAKE_ENABLED` and the anti-spam key are set; until then the page shows WhatsApp or email buttons, or says the channel is being set up. |
| `/report/` | The place report form. Drafted in the reader's browser only; nothing is sent. | Nowhere yet. Not for language. |

Neither page has fields for a word and its meaning, a sensitivity choice or a credit choice, and the contact form asks for a phone number. So the contact form is **not** a text channel for the database: a message that offers a word or a story is a lead. The editor replies and points the person to one of the channels below (or, for an elder, arranges a visit).

## The one format every channel produces

The gusii-ai intake (`gusii_ai/text/intake.py`, `gusii-ai text import`) reads one CSV, the same for every channel (build brief, format 3), with exactly these columns:

```
submitted_at, channel, kind, text_guz, meaning_en, context, contributor_ref, wants_credit, credit_name, consent_version, sensitivity_hint, consent_scopes
```

`consent_scopes` is the one optional column (the intake accepts files without it). Everything else is required.

| Column | Values |
|---|---|
| `channel` | `web`, `whatsapp`, `kobo`, `sheet`, `field` |
| `kind` | `word`, `proverb`, `name`, `story`, `song`, `saying`, `other` |
| `text_guz` | The Ekegusii text as the person wrote it. Never typed in, corrected or translated by us. |
| `contributor_ref` | A pseudonymous code (field team) or blank. Never a name or number. |
| `wants_credit` / `credit_name` | `credit_name` only when `wants_credit` is `yes`; the intake moves it to a restricted credits file. |
| `consent_version` | Which consent wording the person agreed to. No consent version, no storage. |
| `sensitivity_hint` | `public`, `restricted`, `council`, `unsure` |
| `consent_scopes` | Optional. The person's own choices, semicolon-separated: `keep_review;dictionary_publication;spellcheck;internal_training;research_licence;commercial_licence`. `keep_review` is required (a row with scopes but no `keep_review` is refused). The intake allows a use only if the consent version **and** the row both include it; blank or missing means the version's scopes, as before. See `docs/TEXT_CONSENT.md` in the gusii-ai repo. |

**No phone numbers or emails in this CSV, ever.** Contact details, if a channel has them, stay in that channel's own restricted store. The intake refuses any row that looks like it contains one; our export leaves such rows out first and counts them.

## Channel 1: the Kobo form (ready)

- Form: **Gusii Daily: share a word, proverb or story**, sources in `fieldwork/kobo/text-share/`, built with `npm run fieldwork:forms -- --only text-share` into `fieldwork/kobo/text-share.xlsx`. Upload it to KoboToolbox like the other forms (`fieldwork/README.md`). It can be shared as a web link (Kobo's Enketo web form), so it works for the public and the field team.
- It asks: what kind, the Ekegusii text, the meaning in English (optional), when it is used (optional), whether anyone can hear it (sensitivity), a contributor code (field team only), whether to credit by name, the name, then the layered consent (below) and a privacy check. It does not ask for a phone number, email, ward or age. Text fields refuse anything that looks like a phone number or email.
- Labels are English only. **TODO(guz-reviewer):** add `label::Ekegusii (guz)` columns written by a fluent speaker; **TODO(sw-reviewer):** add `label::Kiswahili (sw)` columns checked by a native speaker. Never machine-translate them.
- Consent, version `kobo-text-share-v2` (`CONSENT_VERSION` in `scripts/knowledge/text-share-csv.mjs`; form version `2026113001`). **DRAFT for counsel: not approved, do not publish the form until the owner and a Kenyan lawyer approve it.** Modelled on the voice consent form: each use is its own choice, none is pre-ticked, a blank means no.
  **Status, 2 Dec 2026:** the owner approved v2 for the first 10 to 20 helpers, who use the Kobo v3 helper forms (`docs/KOBO_V3.md`) with the same wording and version. Kenyan counsel's review is pending before wider recruitment, so this form's DRAFT note stays until counsel answers.
  1. `adult_18`, required: "I am 18 or older."
  2. `consent_keep_review`, required (scope `keep_review`): Gusii Daily may keep the entry and have a fluent speaker review it.
  3. `consent_scopes`, a multiple-choice question, nothing selected to start with:

     | Choice (scope key) | Wording on the form |
     |---|---|
     | `dictionary_publication` | Show it in the dictionary and on Gusii Daily, if reviewers say anyone can read it. |
     | `spellcheck` | Use the word for the spellchecker word list. |
     | `internal_training` | Use it to train our language models (the Gusii AI). We cannot promise any result. |
     | `research_licence` | Share it with universities and researchers under a licence. |
     | `commercial_licence` | Share it with companies under a licence. |
  4. Notes on the form: the right to withdraw at any time (it stops future use, new dictionary pages, word lists, training and licences; models already trained are not retrained and what is already published or shared cannot be fetched back), and that nothing about clans, medicine or seeds is used before the Gusii Knowledge Council approves it.
  Change the wording and `CONSENT_VERSION` together, and bump the version, whenever the consent wording changes. Kobo returns the multiple choice as space-separated keys; the export joins them with semicolons and always puts `keep_review` first.
- **The old v1 form is retired.** Its single tick ("keep this, have it reviewed, publish it in the database") never covered training the AI or licensing, and one `consent_version` could not carry a person's separate choices. Entries collected under `kobo-text-share-v1` (if any) can be used only for what v1 covered; do not reuse the v1 form. The intake still reads old CSVs (no `consent_scopes`).
- Export: `node scripts/knowledge/text-share-csv.mjs --out <path outside this repo>/kobo-YYYYMMDD.csv` with `KOBO_TOKEN` and `KOBO_TEXT_SHARE` (the form's asset id) set, or `--from-file <Kobo JSON export>`. It writes the format above, leaves out submissions marked Not approved in Kobo, without the 18+ or keep-and-review confirmation, or with contact details, and refuses to write inside this repository (the text is community data, not website code). Then, in gusii-ai: `gusii-ai text import <file.csv>`.

## Channel 2: a Google Sheet tab (for WhatsApp and field notes)

- Add a tab `text-contributions` to the fieldwork sheet with the header row from `fieldwork/sheets/text-contributions.csv` (the format above, nothing more).
- Who fills it: the editor, when someone sends a proverb on WhatsApp (`channel` `whatsapp`) or a field volunteer brings written notes (`channel` `field`). Copy the person's words exactly; ask them the sensitivity and credit questions; record the consent version they agreed to. The WhatsApp number stays in WhatsApp.
- **Do not publish this tab to the web** (unlike the events and videos tabs): it holds community text and credit names. Download it as CSV (File → Download → CSV) to a path outside the repo and run `gusii-ai text import` on it.

## Channel 3: the website itself (later)

A form on `/community/share/` with exactly these fields could post to a new worker that stores rows in D1 and exports this CSV. Not built: the Kobo web link does the job now without new storage to secure. Revisit when the contact form is switched on.

## What happens next (in gusii-ai, not here)

The intake normalises spelling (keeping the contributor's), merges duplicates, moves credit names to the restricted file, and queues items for a fluent reviewer. Items marked `council` wait for the elders' decision. Reviewed counts reach the public progress page, `/community/language/progress/`, through `progress.json` (`text_items_reviewed`).
