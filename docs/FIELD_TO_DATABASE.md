# From a field visit to a ground-verified record

How a place visit or road check becomes a `GROUND_VERIFIED` record on the site and in the civic database. Everything here works offline until the last step and costs nothing: KoboCollect, Node scripts on the laptop, the static site and Neon's free tier.

Platform brief, Part B: GROUND_VERIFIED means we went there, with a dated photo and a GPS point. Facts sit side by side with the official record; we never say anyone stole, lied or failed.

## The route at a glance

| Step | Who | Where | Command or action |
|---|---|---|---|
| 1. Visit and record | Field mapper | KoboCollect on the phone, offline | Place visit or road check form |
| 2. Submit | Field mapper | KoboCollect, when online | Send finalized forms |
| 3. Candidates | Editor or data steward | Laptop | `node scripts/fieldwork/kobo-to-review.mjs` |
| 4. Photo check | Reviewer (not the mapper) | Restricted photo folder | `docs/PLACE_PHOTOS.md`, then `npm run photos:process` |
| 5. Accept | Editor | Laptop | `kobo-to-review.mjs --accept` |
| 6. Import | Editor | Laptop, repo branch | `node scripts/import-facility-observations.js` or `import-road-conditions.js` |
| 7. Load | Owner | Laptop, Neon | `node scripts/db/load.mjs --production --env-file ...` |

## 1. The mapper, offline (KoboCollect)

1. Before going out, open KoboCollect while online and download the latest **Gusii Daily: place visit** and **Gusii Daily: road check** forms (Get Blank Form). The lists of wards, places and roads are inside the form, so nothing else needs a connection.
2. At the place, stand at the entrance and wait for a good GPS fix (the form shows the accuracy; under 20 m is good, over 50 m is flagged).
3. Pick the county, constituency, ward and place. If the place is not on the list, choose "Not on the list"; it is held until an editor adds it to the registry.
4. Record only what you see that day: status, condition, services, water and electricity.
5. Photos: the building, sign or road surface only. No people, no children, no number plates, no names or phone numbers in the frame. Tick both photo boxes only if that is true.
6. Never write a person's name, face or phone number anywhere, including the notes.
7. Save as finalized. KoboCollect keeps the visit on the phone until there is a connection.
8. When online (market centre, home Wi-Fi), open KoboCollect and Send Finalized Form. The visit keeps the time it was recorded, not the time it was sent.

Election year (to August 2027): record facts and dates about the place or road only. No claims about candidates, officials or parties, in the form or in a photo caption. If unsure, leave it out and tell the editor.

## 2. The editor: candidates for review

Export the submissions from KoboToolbox (Data, Downloads, CSV or JSON with "Include media URLs" off is fine), or let the script read the Kobo API. Keep the export and the review file **outside the repository**: they hold GPS points. The script refuses an output path inside the repo.

```
MAPPER_SALT=<secret, not in the repo> node scripts/fieldwork/kobo-to-review.mjs --form place-visit --in D:/gusii-review/place-visit.csv --out D:/gusii-review/pv-2026-12.json
MAPPER_SALT=... node scripts/fieldwork/kobo-to-review.mjs --form road-check --in D:/gusii-review/road-check.json --out D:/gusii-review/rc-2026-12.json
```

With the API instead of a file: set `KOBO_TOKEN` and `KOBO_PLACE_VISIT` (or `KOBO_ROAD_CHECK`) in the environment and pass `--kobo` in place of `--in`. The token is read from the environment only and never written anywhere.

What the script does with each submission:

- **Refuses** it (listed under `skipped`, with the reason) when the GPS point is missing, the point is outside Kisii and Nyamira, a required answer is missing, an answer is not one of the form's choices, or the start time is unreadable, in the future or after the submission time.
- **Holds** a "Not on the list" visit (it goes to `new-places.json` through `npm run living:sync`) and refuses a visit to a county project (no ground observation file for projects yet).
- **Assigns the ward, constituency and county from the GPS point**, using the ward outlines in `src/data/geo.json` (the same outlines the database holds). Never from the ward the mapper picked, never from free text.
- **Flags** it for the editor (it is still a candidate):

| Flag | Meaning |
|---|---|
| `ward-mismatch`, `county-mismatch` | The mapper picked a different ward or county from the one the GPS point is in. The GPS ward is used. |
| `near-boundary` | The point is close to a ward boundary; the outlines are simplified (about 30 m), so check the ward on a map. |
| `place-ward-mismatch` | The listed place is in another ward than the GPS point: wrong place picked, or the listing is wrong. |
| `far-from-place` | The point is more than 500 m from the place's listed point. |
| `low-gps-accuracy` | The phone reported accuracy worse than 50 m. |
| `date-mismatch` | The form's date differs from the start time (Nairobi). |
| `photo-needs-blur-check` | The photo has not passed the face and number-plate check yet. It is not published until it does. |
| `photo-file-missing`, `photo-attestation-missing` | The photo file is not among the attachments, or the mapper did not tick the photo boxes. |
| `not-ground-verified` | A resident report, or a visit without a photo: the record stays `UNVERIFIED`. |
| `sensitive-ward-only` | A sensitive category (sacred site, medicinal plant habitat, elders' home and the like): published at ward level only, its point dropped. |

- **Strips personal data.** The Kobo username, device id, phone number, SIM and email fields become one pseudonymous mapper code (`mp-` and 8 hex characters, a salted hash; `MAPPER_SALT`, or `REVIEWER_SALT` if that is the one you keep). Notes, the institution's contact, opening hours, captions and any other free text are never copied.
- **Photos by id only.** Each photo gets an id (`ph-` and 12 hex characters). The image never enters the review file or the data. A photo counts as cleared only when its record in `src/data/living/photos.json` is approved through `docs/PLACE_PHOTOS.md`.

Each place visit gives one candidate for "Open to the public" (with the place's status and condition), one for each service the mapper saw working, and one each for running water and electricity. Each road check gives one road condition report with up to three checks (can a car pass, are the drains working, is road work going on).

`GROUND_VERIFIED` needs all three: a field-team visit, a GPS point inside the two counties, and a photo taken on the visit (the photo itself may still be waiting for its check).

## 3. The editor: photo check, then accept

1. Download the original photos from Kobo into the restricted folder (`PLACE_PHOTOS_DIR`, outside the repo) and review them with the checklist in `docs/PLACE_PHOTOS.md` (`npm run living:sync` adds them to `photos.json` as `pending`). A road photo needs the number-plate check as much as a building photo needs the face check. Blur or reject; never approve a face or a plate.
2. Read the candidates in the review file: each has the GPS point, the ward the mapper picked, the flags and the photos.
3. Accept with your reviewer code (never your name):

```
node scripts/fieldwork/kobo-to-review.mjs --accept D:/gusii-review/pv-2026-12.json --reviewer rv-ab12cd34 --all-unflagged
node scripts/fieldwork/kobo-to-review.mjs --accept D:/gusii-review/pv-2026-12.json --reviewer rv-ab12cd34 --ids fo-kobo-...-open --note "GPS ward kept; mapper picked the neighbouring ward"
node scripts/fieldwork/kobo-to-review.mjs --accept D:/gusii-review/pv-2026-12.json --reviewer rv-ab12cd34 --ids fo-kobo-... --reject --note "Wrong place"
```

`--all-unflagged` never accepts a flagged item (apart from the photo, unverified and sensitive flags, which need no decision). A flagged item is accepted only by its id and with a note. Accepting refreshes each photo's check from `photos.json`, so run it after the photo review.

## 4. The editor: import into the site data

On a branch in the repo:

```
node scripts/import-facility-observations.js D:/gusii-review/pv-2026-12.json          # dry run: lists what would be added
node scripts/import-facility-observations.js D:/gusii-review/pv-2026-12.json --write
node scripts/import-road-conditions.js D:/gusii-review/rc-2026-12.json --write
npm test
```

The import takes only accepted items and copies only public fields: the observation itself, `verificationStatus`, `observedAt`, `wardId`, `locationPrecision` (with the point only when exact), and `photoIds` (only photos that passed the check). A sensitive category is forced back to `ward_only` whatever the review file says. Re-importing the same file adds nothing; a changed record is refused. Commit `src/data/facility-observations.json` or `road-conditions.json`; the site shows the new observation with its evidence label after the next deploy. Mapper and reviewer codes are never published (owner decision, 2 Dec 2026): they stay in the review file outside the repo, so no one can trace one mapper's visits through the public data.

## 5. The owner: load into Neon

When online, with the database URL in a dotenv file outside the repo (`docs/CIVIC_DB.md`):

```
node scripts/db/migrate.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local   # once: applies 0008_ground_verification.sql
node scripts/db/load.mjs --dry-run
node scripts/db/load.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
node scripts/db/load.mjs --check --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

The load is idempotent: run it again and unchanged rows are not rewritten. Facility observations go to `observation`, road reports to `road_condition_observation`, with `observed_at`, `location_precision`, `photo_ids`; `entered_by` and `reviewed_by` stay empty because the codes are never published. Public reads go through `public_observation` and `public_road_condition_observation`, which hide the point and the photos of a sensitive record.

If Neon is asleep or the laptop is offline, nothing is lost: the site data in the repo is the record, and the next load catches up.

## Budget beside the ground

`db/queries/budget_vs_ground.sql` sets the official records for one place or road (county budget lines, NG-CDF projects, contracts and Auditor-General findings, each with its own amount and source document) beside the latest ground observation. It never sums anything, never compares counties and computes no blame. Roads link to money through their project ids; places have no project ids in the data yet, so an editor passes the confirmed links. Shape and parameters: `db/README.md`.

## What never leaves Kobo or the restricted store

Names, usernames, phone numbers, device ids, notes, the institution's contact, raw submissions, original photos and any photo with a face or a number plate. The review files (GPS points) stay outside the repository and are deleted once the import is committed.
