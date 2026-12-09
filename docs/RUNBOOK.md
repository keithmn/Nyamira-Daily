# Runbook: keeping Gusii Daily running

For whoever picks up the work next. Every step names the command to run. Nothing here publishes data by itself: a
person decides, and the decision is recorded.

## Daily and weekly

| When | What | Command |
|---|---|---|
| Weekly | See what is waiting for a decision | `npm run review:list` |
| Weekly | Pull new place visits into the place records as dated events | `npm run visits:sync` |
| Weekly | Check submission counts on every Kobo form | `npm run kobo:counts` |
| Monthly | Refresh the gap report and the place spine | `npm run gaps` and `npm run places:spine` |
| Each release | Snapshot the open data with a checksum manifest | `npm run release:snapshot` |

## Adding a speaker

1. Give the speaker a contributor code (GU-xxxx) from the field lead's list. Never a name on the form.
2. The speaker registers once on **Gusii Daily helpers: register and consent** and chooses each consent separately.
3. They answer prompts on **translate a prompt** or **free sentences**.
4. Speaker answers arrive in the review queue. A fluent reviewer decides each one; a linguist approves spelling.

## Running a visit

1. Read the visit sheet for the place (for example `data-src/fieldwork/visit-sheets/`).
2. Fill in **Gusii Daily: place visit** on the phone. Take the GPS point at the entrance.
3. Run `npm run visits:sync`. The visit becomes a dated event and joins the review queue.
4. A reviewer decides it: `npm run review:decide -- place-visit:<id> accepted <initials> "<note>"`.

## Reviewing facility coordinates

1. `node scripts/geo/review-coordinates.mjs sheet` writes `data-src/geo-candidates/review-sheet.md` with a map link for each candidate.
2. Check each pin sits on the facility. Approve: `node scripts/geo/review-coordinates.mjs approve <id> --as <your id>` (add `--force` for one outside its ward). Reject: `... reject <id> --as <your id> "<reason>"`.
3. `node scripts/geo/apply-coordinates.mjs` (dry run), then `--apply`.

## Reviewing a decision

- `npm run review:list` shows every open item by kind.
- Accept or reject a manual item with `npm run review:decide`. Speaker submissions are decided in their review files.
- Every decision records the reviewer's initials and the date. Nothing is deleted.

## Withdrawing consent

1. Check what would change: `npm run consent:withdraw -- GU-0123`.
2. Apply it: `npm run consent:withdraw -- GU-0123 --apply`.
3. The contributor's submissions leave the review files, their content is marked withdrawn, and one line is written to
   `data-src/consent/withdrawals.log` (the code, the date and the counts only).
4. Rebuild and deploy the site so the withdrawn content leaves the pages.

## Changing a live Kobo form

- A form with submissions is never changed by these scripts. Check first with `npm run kobo:counts`.
- To update a form with no submissions: `node scripts/fieldwork/update-form.mjs <form> --deploy`.
- Forms whose consent wording is still under review are not deployed. Check the form's consent note first.

## What needs people, not code

- **Reviewers.** Two or three fluent speakers and a linguist. Nothing is published without them.
- **Speakers from the second dialect area** (Rogoro or Maate). Record the dialect on every entry.
- **Legal review.** The consent wording needs a Kenyan lawyer before more helpers are recruited.
- **Spelling standard.** The linguists agree it; until then entries use the working orthography and say so.
- **Partnerships and funding.** County and university data partnerships, and the reviewers' time, decide how far the
  data can go. Keep a list of commitments and their end dates in this file.
- **Field visits.** Only people on the ground can add living data (status, condition, services) for a place.

## Where things are

- Code and data: this repository. Decisions: `docs/DECISIONS.md`. Status and open items: `docs/STATUS.md`.
- Review decisions: `data-src/review/items.json`. Gap report: `data-src/gaps.json`. Place spine: `data-src/places/spine.json`.
- Releases: `releases/<date>/` with a `MANIFEST.json` of checksums.
- Consent log: `data-src/consent/withdrawals.log`.
