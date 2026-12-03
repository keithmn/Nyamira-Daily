# Kobo v3: the helper forms (field lead's guide)

Three KoboToolbox forms for the 10 to 20 adult volunteer helpers who write Ekegusii for the Gusii AI. Helpers
earn points, credit and community prizes; there is no pay at first. The forms sit beside the open share form
(`text-share`, v2), which stays live and unchanged.

| Form | Module | File | Who, how often |
|---|---|---|---|
| Gusii Daily helpers: register and consent | M0 | `fieldwork/kobo/helper-register.xlsx` | Every helper, once, with the field lead |
| Gusii Daily helpers: translate a prompt | M4 | `fieldwork/kobo/translate-prompt.xlsx` (+ `prompts.csv`) | Helpers, one part of a batch (up to 10 prompts) per sitting |
| Gusii Daily helpers: free sentences | M5 | `fieldwork/kobo/free-sentences.xlsx` | Helpers, up to 5 sentences on one topic per sitting |

Build them with `npm run fieldwork:forms -- --only helper-register` (and the same for `translate-prompt`
and `free-sentences`). The sources are the CSVs in `fieldwork/kobo/<form>/`; the ward list comes from
`src/data/ward-register.json` (all 65 wards, Kisii and Nyamira).

## What goes to Kobo, and what never does

Kobo's servers are abroad. They get only the helper's **contributor code** (`GU-0123`), the consent
choices, the age band, dialect, optional gender and home ward (for balance counts), and the Ekegusii the
helper writes. **Names, phone numbers and ID numbers never go into any form.** They go only into the
encrypted register on the laptop (`gusii-ai helpers add`, gusii-ai repo, `docs/HELPERS.md`). Every text box
refuses `@` and phone-like numbers.

Consent is version `kobo-text-share-v2`: the same scopes and the same words as the share form, approved by
the owner on 2 December 2026. A Kenyan lawyer is still reviewing it: **recruit only the first 10 to 20
helpers until counsel has answered.** Registration also asks a separate yes or no for contributor credit.

## Steps for the field lead

### Once, before the first helper

1. Make sure BitLocker is on for the laptop that holds `GUSII_DATA_ROOT`. The register refuses names and
   phone numbers on an unencrypted drive.
2. Print a list of unused codes (`GU-0101`, `GU-0102`, ...). Never reuse a code.
3. In KoboToolbox, create three projects: Projects, New, Upload an XLSForm, one per `.xlsx` above.
   Deploy each one.
4. Build the first batches in gusii-ai (step "Assign a batch" below) and upload `prompts.csv` to the
   translate-prompt project (step "Upload prompts.csv").
5. Test every form on a cheap Android phone in KoboCollect, offline, and once in the web form (Enketo),
   with a made-up code such as `GU-T001`. Delete the test submissions afterwards.

### Register a helper

1. Check the person is 18 or older and agrees to take part.
2. On the laptop: `gusii-ai helpers add --code GU-0123 --name "..." --phone "..."`. This is the only place
   their name and phone number are written.
3. With the helper, fill **register and consent** on the phone. Type the code twice. Read the consent notes
   aloud if that helps; leave every scope box for the helper to tick or leave empty. Nothing is ticked for
   them. Send the form.
4. Give the helper their code on a slip of paper and their first batch number.

### Assign a batch

1. On the laptop: `gusii-ai helpers batches build --from-sheet <the seed Sheet as .xlsx> --dry-run` to see
   the plan, then run it again without `--dry-run`.
2. It cuts the prompts into batches of up to 30 (parts 1, 2 and 3 of 10 each) and gives each batch to 2
   helpers by rotation (`--per-prompt 3` for 3). It writes `prompts.csv` and `helpers/assignments.csv`
   under the data root.
3. Tell each helper their batch number. One sitting is one part: part 1, then part 2, then part 3.
4. Test and gold prompts are never in `prompts.csv`. Never type a test prompt into a form or a message.

### Upload prompts.csv (and replace it later)

1. In the translate-prompt project: Settings, Media, upload `prompts.csv` (the name must be exactly
   `prompts.csv`).
2. Redeploy the form so phones get the new file.
3. To change it later (new helpers, new prompts): rebuild the batches, delete the old `prompts.csv` in
   Media, upload the new one, and redeploy. Helpers then open KoboCollect with internet and use
   Get Blank Form to update. If the batches were renumbered, tell helpers their new numbers.
4. To change a form itself (a new `.xlsx`): in the project, Replace form, choose the new `.xlsx`, then
   redeploy. Keep the same project so old submissions stay. Rebuild with a new version number
   (`npm run fieldwork:forms -- 2026120302 --only translate-prompt`).

### Offline use on the phone

- In KoboCollect: add the server once, then Get Blank Form for all three forms (with internet). The forms
  and `prompts.csv` are then on the phone.
- Fill forms with no signal; they are saved on the phone. Send Finalized Form when there is a signal.
- If a helper sees "No prompts were found for this batch and part", the batch or part number is wrong, or
  the phone has an old `prompts.csv`: check the numbers, then Get Blank Form again with internet.

### Import and review (in gusii-ai)

1. Download each project's data as JSON (or CSV with "XML values and headers") to a folder outside this
   repo, under the data root.
2. `gusii-ai helpers import <file>`. Registration becomes a consent record; translations and sentences become
   entries **on hold**. The output lists refusals by id with a reason.
3. Two fluent reviewers, never the writer, decide each entry (`gusii-ai helpers review export` and
   `review import`). Two accepts approve it.
4. Send each helper their weekly count of accepted entries by code (`gusii-ai helpers list`).

### Withdrawal

If a helper changes their mind: `gusii-ai helpers withdraw GU-0123` on the laptop, and set their Kobo
submissions to Not approved. They leave future batches. They need not give a reason.

## Why fixed slots, not a repeat group

translate-prompt shows 10 prompt screens and free-sentences 5 sentence screens, written out as fixed slots
when the form is built (`begin slots` in `survey.csv`), not as a Kobo repeat group. Reasons:

- **Cheap phones and new users.** There is no "add another?" dialog, one screen per prompt, and empty slots
  are skipped: the batch and part decide which prompts appear, through `pulldata()` on `prompts.csv`.
  Lookups in a media file work offline in KoboCollect and in the web form.
- **Clean exports.** One sitting is one flat row. Kobo's CSV export leaves repeat groups out (only its
  Excel export has them), so a repeat would break the CSV import.
- **Few submissions.** One submission per 10 prompts keeps well inside Kobo's free plan (5,000 submissions a
  month).
- **One prompt per form instance** was the other choice. It would mean 10 submissions per sitting and a
  dropdown of up to 30 prompts on every screen, which is slower on a small phone.

## Sources and checks

- `scripts/fieldwork/build-forms.mjs`: builds every form; `expandSlots` writes out the slots.
- `scripts/fieldwork/helper-forms.test.js`: the forms build as valid `.xlsx`, every choice list exists, the
  consent wording matches text-share v2, the code is a `GU-` code, no question asks for a name or phone,
  every text box blocks `@` and phone numbers, 65 wards, 10 prompt slots, the real-person block.
- `fieldwork/kobo/translate-prompt/prompts.example.csv`: a made-up `prompts.csv` for testing the form.
