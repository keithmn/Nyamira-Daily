# KoboToolbox setup and the sync: for the data steward

DRAFT for the owner's review (decision #158). For the person who owns the data. You need to be comfortable with a terminal, but you are not expected to write code. Read `fieldwork/README.md` first for the big picture. This page is the working checklist.

Menu names in KoboToolbox change from time to time. Where this page names a button, look for the closest one.

## 1. The forms and their versions

The forms are built from the CSV sources in `fieldwork/kobo/<form>/` by `npm run fieldwork:forms`. The `.xlsx` files in `fieldwork/kobo/` are ready to upload. The version is inside each file (the `settings` sheet).

| Form | File | Form ID | Version in the committed file |
|---|---|---|---|
| Gusii Daily: place visit | `fieldwork/kobo/place-visit.xlsx` | `nd_place_visit` | 2026112902 |
| Gusii Daily: road check | `fieldwork/kobo/road-check.xlsx` | `nd_road_check` | 2026112901 |
| Gusii Daily: market prices | `fieldwork/kobo/market-prices.xlsx` | `nd_market_prices` | 2026112901 |
| Gusii Daily: knowledge survey | `fieldwork/kobo/knowledge-survey.xlsx` | `nd_knowledge_survey` | 2026112901 |
| Gusii Daily: Ekegusii speech recording | `fieldwork/kobo/speech-recording.xlsx` | `nd_speech_recording` | 2026112901 |
| Gusii Daily: share a word, proverb or story | `fieldwork/kobo/text-share.xlsx` | `nd_text_share` | 2026112801 |

**For the pilot, upload only the first three.** The knowledge survey, the speech recording and the text-share forms are not part of the pilot. Voice is not collected until the data-protection impact assessment is cleared (`docs/TEXT_SHARING.md`). The text-share form needs a lawyer to check its consent wording before it goes live.

The form IDs above come from `scripts/fieldwork/build-forms.mjs` (`nd_` plus the form name with underscores). Check them against your own Kobo screen.

**Do not rebuild the forms unless the list of places or wards has changed.** A rebuild gets a new version (today's date plus `01`) and the files change. If you do rebuild: `npm run fieldwork:forms -- --only place-visit`, then upload the new file and write the new version in the table above.

## 2. Upload each form: use "Replace form"

**First time only:** In KoboToolbox choose New, then Upload an XLSForm, and upload the file. Name the project the same as the form title. Then **Deploy**.

**Every time after that: never delete and re-create a project. Use "Replace form."** That keeps all old submissions.

1. Open the project.
2. Go to the **Form** tab. Choose **Replace form** (it may sit under the "more" menu).
3. Upload the new `.xlsx`.
4. Kobo checks it. Read any warning. Then **Redeploy** the project, so phones get the new version.
5. Tell reporters to **Get Blank Form** again.
6. Write the new version number and date in your record.

Never edit a form by hand in Kobo's form builder. Change the CSV source in the repository and rebuild, so Git and Kobo agree. (If you must hot-fix, tell the developer the same day.)

## 3. Project settings

For each of the three pilot projects:

- **Sharing and permissions.**
  - Field reporters: permission to **add submissions** only. They need no more. Give each a personal account (not a shared one).
  - Reviewers: permission to **view** and **validate** submissions (the permission that lets them set Approved or Not approved).
  - Data steward (you): manage the project.
  - Do not make a project public.
  - **Account names:** the sync never writes a Kobo username into the repository (decision #159). `reviewed_by` holds a pseudonymous reviewer code: `rv-` and 8 characters of a salted hash, or a code from a mapping file. Set one of these before every sync (section 5). Reviewers can still use any username.
- **Location.** Phones record where the entry was made when the question asks. Public pages round the point (about 10 m). Do not turn on extra location collection.
- **Anonymise.** The forms do not collect names. Do not add a question that asks for one.
- **Asset ID.** Each project has an ID (the part after `/forms/` in its address in your browser). Write it down. The sync needs it (section 5).
- **Notes field.** "Notes for the reviewer" is never published. The sync only copies named fields.

## 4. The approval step

- Open the project, then **Data**, then **Table**.
- For each submission, the reviewer sets the validation status to **Approved** or **Not approved**.
- **Only Approved submissions are used.** The sync also requires the last tick, `privacy_ok`, to be set. (See `approved()` in `scripts/living/sync.mjs`.) A submission with no status, "On hold" or "Not approved" is ignored.
- Approved can be undone. Set it to "Not approved" and run the sync again: events and prices from that submission disappear on the next run (each channel is replaced in full). One exception, photos: see section 6.
- A reviewer never approves their own work.

## 5. Tokens and running the sync

**The token.**
- In Kobo, open Account settings, then Security, and copy your API token (called "Token" or "API key").
- It is a secret. It gives read and write access as you. **Never put it in a file in the repository, a chat, an email or a screenshot.** `.env` is ignored by Git, but still prefer setting it only for the session.
- If it leaks, make a new token in Kobo (the old one stops working) and tell the founder.

**Set the environment for one terminal session.** In Git Bash:

```
export KOBO_TOKEN=<your token>
export KOBO_PLACE_VISIT=<place visit asset id>
export KOBO_ROAD_CHECK=<road check asset id>
export KOBO_MARKET_PRICES=<market prices asset id>
```

**Reviewer codes (required).** Set a secret salt, kept out of the repository (use the same one every time, or the same person gets a new code):

```
export REVIEWER_SALT=<a long random string>
```

Optionally keep a mapping file **outside the repository**, `{"kobo-username": "rv-ana"}`, and set `REVIEWER_MAP=<path to it>`; a name in the map gets its code, other names fall back to the salted hash if `REVIEWER_SALT` is set. With neither set the sync stops with a message rather than write a username. Codes are letters, digits and hyphens, never the username itself. The knowledge-survey sync (`scripts/knowledge/sync-kobo.mjs`) uses the same codes. Initials a reviewer types into the Google Sheet or `photos.json` are their own choice and are not Kobo usernames.

In PowerShell, use `$env:KOBO_TOKEN = "<your token>"` and so on. `KOBO_SERVER` is optional. It defaults to `https://kf.kobotoolbox.org`. (If your project is on another Kobo server, set it.) `SHEET_EVENTS_CSV` and `SHEET_VIDEOS_CSV` are for the Google Sheet and are not needed for the pilot.

**Run it** from the repository folder:

```
npm run living:sync
```

That is `node scripts/living/sync.mjs`. It has one option:

```
npm run living:sync -- --from-dir <folder>
```

`--from-dir` reads exported files instead of Kobo: `place-visit.json`, `road-check.json`, `market-prices.json` (and `events.csv`, `videos.csv`), any of which may be missing. Use it to test with no internet and no token.

What it prints: `Updated: ...` for each file it changed, or `No changes.`, then `Not read: ...` for any source with no settings. A form with no asset ID is simply not read, and its existing data is kept.

What it writes (in `src/data/living/`):

| File | What |
|---|---|
| `events.json` | Dated changes to places: status, condition, services, `profile:*`. Events from a channel read this run replace that channel's earlier events. Old events are never edited by hand. |
| `prices.json` | Market prices. **Rewritten in full from the approved submissions on every run.** |
| `photos.json` | Photo references, always `pending`. Existing records are never changed. |
| `new-places.json` | Places a reporter said were not on the list. For a person to add to the registry. Not shown on the site. |

Every record is checked against the ward register. A record whose ward does not belong to its constituency and county **stops the run** with a message that names the submission. Fix or reject that one in Kobo and run again.

After a sync:

```
git diff --stat src/data/living
npm test
npm run build
```

Look at the diff. Check the numbers make sense. Commit only when tests and the build pass. Git keeps the history.

## 6. Photos: phone to restricted folder to site

The full rules and checklist are in `docs/PLACE_PHOTOS.md`. The short version for you:

1. **After the sync**, each photo a reporter attached, with both confirmation ticks, appears in `src/data/living/photos.json` as `status: pending`. The reporter's code is a hash (`rep-` and 8 characters), never their username.
2. **Download the original** from Kobo (the submission's attachments) into the restricted folder: `<PLACE_PHOTOS_DIR>/<place_id>/<file>`. The folder must be **outside the repository** (the script refuses one inside it). Keep it on an encrypted drive. Originals are never committed.
3. The **reviewer** opens the original and uses the checklist. They edit the record in `photos.json`: write `alt` (plain words), check `caption` and `credit`, set `reviewed_by` (initials), `reviewed_on` and `status` to `approved` or `rejected`. They set `consent_ok` and `no_identifiable_people_confirmed` to `false` if they do not agree.
4. Check the file: `PLACE_PHOTOS_DIR=<folder> node scripts/fieldwork/process-photos.mjs --check` (no files written).
5. Process: `PLACE_PHOTOS_DIR=<folder> npm run photos:process`. It publishes only approved records, resizes to WebP, drops all location data, and writes `public/places/<place_id>/hero-1200.webp` and `hero-640.webp`. It needs `sharp`: if it complains, run `npm i --no-save sharp`.
6. Commit `photos.json` and the two WebP files.
7. **One approved photo per place** for now. A second is refused.
8. A visit to a place marked "Not on the list" goes to `src/data/living/new-places.json` with everything it recorded (status, condition, services, profile fields and the photo references, under `held`). Nothing is lost, but nothing is published: only registry places show events or photos. Add the place to the registry, then enter its held fields as reviewed rows in the sheet (or correct the submission's place in Kobo and sync). A held photo is not in `photos.json` until then.
9. **Takedown:** set `status: rejected`, run `photos:process`, commit. Delete the original if the request is about a person.
10. Un-approving a submission in Kobo removes its events and prices on the next sync, and the sync marks its **pending** photo record `rejected` (with `rejected_by_sync` and a note). It never deletes a record and never changes a decision a reviewer made. An **approved** photo whose submission is no longer approved is left as it is, and the sync prints a WARNING: decide whether to take it down (Takedown, above). If the submission is approved again, a sync-made rejection goes back to `pending`.

## 7. Review files

- `src/data/living/photos.json`: the photo review file. The queue: `node -e "console.log(JSON.parse(require('fs').readFileSync('src/data/living/photos.json')).filter(p=>p.status==='pending').map(p=>p.place_id+'/'+p.file).join('\n'))"`.
- `src/data/living/prices.json`: there is no separate price review file. **The Kobo Approved status is the price review**, and `reviewed_by` in each record is the approver. A price record without a reviewer fails `validatePrices` (`src/lib/prices.js`) and stops the sync. Price charts need two or more dated prices for one market, item and unit.
- `src/data/living/events.json`: events, with `via` showing the channel.
- `/review/changes/` on the built site (not indexed) lists what changed and which places are due a return visit.

## 8. First-run checklist

Do this once, before reporters go out. Tick each.

- [ ] I have a Kobo account and a token. The token is not saved in any file in the repository.
- [ ] `npm ci` has been run in the repository. `npm test` passes before I begin.
- [ ] The three pilot forms are uploaded and deployed (place visit, road check, market prices).
- [ ] Each project has its asset ID written down.
- [ ] Reporters have personal accounts with "add submissions" only.
- [ ] Reviewers have accounts with validate permission, with initials as usernames.
- [ ] The restricted photo folder exists outside the repository, on an encrypted drive.
- [ ] I have run the dummy test (section 9) and deleted the dummy.
- [ ] I have run one sync with real submissions, checked the diff, and the tests and build passed.
- [ ] The weekly count (visits, prices, photos pending and approved) has a place to live.
- [ ] A named stand-in exists for me and for the reviewer.

## 9. Test end to end with a dummy submission, then delete it

Two tests. The first is offline and touches nothing in Kobo. The second goes through Kobo.

### Test A: offline, from a file (no token needed)

1. Make a folder **outside the repository**, for example `~/nd-dummy/`.
2. In it create `market-prices.json` with one clearly labelled dummy (obviously fake: the price is KSh 1 and 2 and the approver is called DUMMY):

```json
[{"_id":999001,"today":"2026-12-01","_submission_time":"2026-12-01T09:00:00",
  "_validation_status":{"uid":"validation_status_approved","by_whom":"DUMMY-reviewer"},
  "privacy_ok":"1","county":"nyamira","constituency":"borabu","ward":"kiabonyoru",
  "market":"nym-f0030","method":"visit",
  "price":[
    {"price/item":"maize","price/unit":"kg","price/quantity":"1","price/price_ksh":"1","price/seller":"trader"},
    {"price/item":"maize","price/unit":"kg","price/quantity":"1","price/price_ksh":"2","price/seller":"farmer"}]}]
```

3. Run `REVIEWER_SALT=dummy-salt npm run living:sync -- --from-dir ~/nd-dummy` (any salt works for the test; the record's `reviewed_by` will be a `rv-` code, not DUMMY-reviewer). Expect: `Updated: prices.json`.
4. Look at `src/data/living/prices.json`. The record names `kobo:market-prices:999001`.
5. `npm test`, then `npm run build`. Open the built page `/counties/economy/prices/` with `npm run preview` and find the row for the market and maize.
6. **Delete the dummy:** `git checkout -- src/data/living/prices.json`. Check `git status` is clean.

This was run on 29 Nov 2026 with the real sync and produced two records. If your run gives an error, the message names the field.

### Test B: through Kobo (tests the real forms and the token)

1. On a phone, or in Kobo's web form (Enketo), fill **Gusii Daily: market prices** with ward Kiabonyoru, market Mokomoni Market, one item, price 1 KSh. In the notes write **DUMMY, delete me**. Tick the privacy box, submit.
2. In Kobo, Data, Table: find it. Set it **Approved**.
3. In the terminal with your token and asset IDs set: `npm run living:sync`.
4. Check `git diff src/data/living/prices.json`: one new record with today's date.
5. `npm test` and `npm run build`. Check the page `/counties/economy/prices/`.
6. **Delete the dummy:** in Kobo, select it and delete it. In the repository, `git checkout -- src/data/living`. Run the sync once more; it should say `No changes.` or only show real data.

To test a place visit the same way: pick a place already on the list (a Nyamira place), give it a clearly fake status such as Not sure, and note DUMMY. Remember the sync leaves out "Not on the list" places (they only go to `new-places.json`). To test photos, use a photo of a blank wall, ticking both confirmations; it will appear as pending. Then reject it and delete it.

Never leave a dummy in Kobo's real project. If you cannot delete it, mark it Not approved and tell the founder.

## 10. Troubleshooting

| Message or sign | What it means | What to do |
|---|---|---|
| `Kobo <id>: HTTP 401` or `403` | Token wrong or no permission | Check the token and your permission on the project |
| `Kobo <id>: HTTP 404` | Wrong asset ID | Check the ID in the project's address |
| `ward "x" is not in the ward register` | A submission has a ward the register does not know | Reject it in Kobo, or ask the developer |
| `ward X is in ... constituency, not "..."` | Wrong constituency chosen | Reject it, ask the reporter to redo it |
| `Not read (no file or no settings): ...` | A source has no asset ID, or no file in `--from-dir` | Fine for sources you are not using |
| `No changes.` | Nothing new is approved | Check the reviewer has approved things |
| `sharp is not installed` | Photo tool missing | `npm i --no-save sharp` |
| A place is missing in the Kisii list | The registry has no Kisii places yet | The reporter chooses "Not on the list"; the developer adds it later |
