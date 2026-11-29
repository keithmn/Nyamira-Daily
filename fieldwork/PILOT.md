# Field pilot: four weeks to real data

DRAFT for the owner's review (decision #158, 29 Nov 2026). Everything here is a suggestion. The numbers are starting targets, not facts. Change them.

The site is built, but it has no content in these places yet: no price observations, no approved place photos, no dated assembly sittings, no place profiles. This pilot is a small, careful first run to fill them. Small is the point. We learn what breaks before we send more people out.

Read with: `fieldwork/FIELD_GUIDE.md` (for reporters), `fieldwork/KOBO_SETUP.md` (for the data steward), `fieldwork/ASSEMBLY_DATES.md`, `docs/REVIEW_ROUTES.md`, `docs/PLACE_PHOTOS.md`.

## 1. Goals

1. Get the first real, reviewed records onto the site: place visits, market prices, road checks and approved photos.
2. Prove the whole chain works with real people: phone, then review, then sync, then page.
3. Find out how long review takes, and what reporters get wrong, so we can fix the form and the guide.
4. Ask both county assemblies for dates and venues (a letter each).

We do not aim for coverage in the pilot. Six wards is a test, not a map.

## 2. What "done" looks like after four weeks

All counts come from things the team can count: Kobo's data table, `src/data/living/`, the page itself. These are **suggested targets for the owner to confirm**.

| Count | Target at week 4 | Where to count it |
|---|---|---|
| Wards with at least one approved place visit | 6 of 6 | Kobo, filter by ward and Approved |
| Place visits approved, per ward | 8 or more (48 or more in all) | Kobo; `events.json` after the sync |
| Road checks approved, per ward | 2 or more (12 or more in all) | Kobo |
| Markets with prices, per ward | 1 market in each ward (6 in all) | `prices.json` |
| Dated price visits per market | 4 (one a week) | `prices.json` (count the `observed_on` dates) |
| Items priced per market visit | 5 or more, each with 2 or more sellers | `prices.json` |
| Place photos approved | 20 or more in all, none rejected for a rule broken twice | `photos.json`, `status: approved` |
| Submissions waiting for review for more than 3 working days | 0 at the end of each week | Kobo (the turnaround is an owner decision, see section 8) |
| Price charts on the site (a market, item and unit with 2 or more dated prices) | At least one per ward that has a market | `/counties/economy/prices/` |
| Letters sent to the two assemblies | 2 of 2 | `ASSEMBLY_DATES.md` reply log |
| Replies logged | Count them. Zero is an answer too. | Reply log |
| Corrections needed on pilot records after publication | Count them, and write down why | `/about/corrections/` and the weekly note |

The pilot **passes** if the first six rows are met, the sync ran at least three times without an error nobody could explain, and nothing was published that broke a photo or privacy rule. It **fails safely** if we find a problem, stop, fix it and say so. Stopping is allowed. Publishing a bad photo is not.

## 3. Suggested pilot area (the owner decides)

**This is a suggestion for the owner to change.** Wards come from the IEBC ward register (`src/data/ward-register.json`). Voter numbers are 2022 registered voters, not population.

| County | Constituency | Ward | Registered voters 2022 | Places already listed in the registry |
|---|---|---|---|---|
| Nyamira | Borabu | Kiabonyoru | 22,625 | 20 facilities, 12 from OpenStreetMap, 2 markets |
| Nyamira | Kitutu Masaba | Manga | 19,212 | 15 facilities, 5 from OpenStreetMap, 2 markets |
| Nyamira | West Mugirango | Bosamaro | 20,028 | 9 facilities, none from OpenStreetMap, no market |
| Kisii | Nyaribari Chache | Kisii Central | 24,550 | None listed yet |
| Kisii | Bomachoge Borabu | Bokimonge | 18,795 | None listed yet |
| Kisii | Bonchari | Riana | 18,356 | None listed yet |

Why these:

- **Both counties get the same: three wards each.** Neither county is treated as the "main" one. The same form, the same guide and the same review apply in both.
- **Six different constituencies.** No two wards share one.
- **Wards of similar size** (about 18,000 to 25,000 voters), so the workload is comparable. Kisii Central and Kiabonyoru are the largest in their counties, which is a fair test of volume.
- **A ward with OpenStreetMap places (Kiabonyoru) and a ward without (Bosamaro).** This tests two paths: visiting a place that is already on the list, and adding a place that is not.
- **Markets already listed** in Kiabonyoru and Manga, so the price form can be tested with a market on the list. Bosamaro has none listed, and all three Kisii wards have none, so those test "Market: Not on the list".

What the Kisii wards mean in practice. The registry has no Kisii places yet (`AGENTS.md`, decision #134). So in Kisii, a place visit can only record a **new place** (name, kind, location), which the sync writes to `src/data/living/new-places.json` for a person to add to the registry. A new place's status, condition and photos are **not** carried by the sync yet (see `scripts/living/sync.mjs`: a `new` place is written to `new-places.json` and nothing else). So for Kisii, week 1 and 2 are a **listing round**: record the places. Once the developer has added them to the registry, the reporter returns for the full visit. Market prices are different: a new market name works straight away, in both counties.

**Replace any ward with one a reporter lives in or can reach by foot or matatu in a day.** A reporter who knows the ward will do better work than one in a "better" ward. Keep three and three, and keep the constituencies different.

If a bigger team is available, the next step is one more ward in each remaining constituency. Do not add wards until week 4 is reviewed.

## 4. Weekly rhythm

| Week | Focus | Notes |
|---|---|---|
| **0** (before the first field day) | Setup | Data steward uploads the forms and tests with a dummy submission (`KOBO_SETUP.md`, first-run checklist). Founder sends the two letters. Reporters install KoboCollect and do one practice visit each, near home, marked as a test and deleted. A short training meeting, about one hour, using `FIELD_GUIDE.md`. |
| **1** | First visits | Each reporter: 3 place visits, 1 road check, 1 market price visit. Kisii reporters: listing round (new places). Reviewer approves daily. Data steward runs the first real sync at the end of the week. |
| **2** | Photos and the first review of photos | Visits continue. Photos come off the phones into the restricted folder. First photo review. Run `npm run photos:process`. Weekly price visit 2 (the first chart needs two dates). |
| **3** | Full visits in Kisii; fill gaps | Developer adds the Kisii new places to the registry (open question for the owner). Reporters return for full visits. Price visit 3. |
| **4** | Finish and count | Price visit 4. Last review. Count the table in section 2. Write the one-page pilot note (what worked, what did not, what to change). Owner decides: stop, repeat, or widen. |

**Every working day:** reporters upload when they have a signal. The reviewer clears the Kobo queue.
**Every Friday:** the data steward runs the sync, checks the diff, runs the tests, and sends the founder the weekly count (new approved visits, prices, photos, waiting items). The founder replies with one line: go on, or stop.
**Every Monday:** a 15-minute call or message round. What was hard? What should change in the form or the guide? Write it down.

## 5. Roles

These match `docs/REVIEW_ROUTES.md`. The same person can hold two roles in a small team, with one rule: **nobody reviews their own work.** A reporter never approves their own submission or photo.

| Role | In the pilot | Never |
|---|---|---|
| **Field reporter** | Records place visits, road checks, prices and photos in KoboCollect. Introduces themselves, asks permission, keeps people out of photos. Uploads when they have a signal. | Publishes anything. Records a name, a face or a person's phone number. Approves their own work. |
| **Reviewer** | Reads each submission in Kobo and marks it **Approved** or **Not approved**. Opens each photo and goes through the checklist in `docs/PLACE_PHOTOS.md`. Writes the plain-words alt text. Returns questions to the reporter. | Approves a submission they made. Approves a photo that breaks a rule to "save" it. |
| **Data steward** | Owns Kobo, the tokens, the sync, the restricted photo folder, the consent log, the weekly count. Checks sources and evidence labels. | Edits an old event by hand. Commits a token. Puts an original photo in Git. |
| **Founder** | Sends the letters, decides the pilot area, the turnaround, any pay for reporters, and the final yes on anything sensitive. Reads the weekly count. | |
| **Developer** (called in as needed) | Adds new places to the registry; fixes sync errors; runs the build. | |

Two things reviewers should know about names. The Kobo username of whoever clicks Approved is copied into `reviewed_by` in the data files (`scripts/living/sync.mjs`, `reviewerOf`). Give each reviewer a Kobo account whose username is **initials or a code, not a full name**, because those files are in the repository. And the reviewer's initials go in `photos.json` too.

## 6. What to do when something goes wrong

| Problem | What to do |
|---|---|
| A reporter recorded a name, a face or a person's phone number | Reviewer marks the submission **Not approved**. Data steward deletes the submission in Kobo (and the photo from the phone and the restricted folder). Tell the reporter, kindly, what the rule is. If anything already reached the site, run the sync (it drops un-approved events) and use the takedown steps in `docs/PLACE_PHOTOS.md`. Note it in the weekly note. |
| A photo shows a child, a number plate or a readable name | Reject it. Do not crop and approve unless a second person agrees the crop is clean. |
| A resident objects to a visit or a photo | Stop. Apologise. Delete the photo from the phone, from Kobo and from the restricted folder. Tell the founder the same day. |
| A reporter is refused entry | Thank the person and leave. Record nothing about the place that you did not see from the public road. Never argue or insist. |
| A reporter feels unsafe | Leave at once. Tell the reviewer or founder. No data is worth it. |
| No signal | KoboCollect works offline. Save the form as finalised and send it later. |
| Wrong ward, or a place is missing from the list | Pick the right ward. If the place is not on the list, choose **Not on the list** and type its name as written on the sign. Never put it under a different place. |
| A wrong submission was already approved | Mark it **Not approved** in Kobo, run the sync again. Each run replaces that channel's events in full, so the record disappears. Add a note to the weekly record. One exception: a photo reference already in `photos.json` is never removed by the sync. Set its `status` to `rejected` and run `npm run photos:process`. |
| The sync stops with an error | Do not edit the data files. Read the message (it names the record). The common cause is a ward that does not match its constituency or county. Fix or reject that submission in Kobo and run again. If still stuck, ask the developer. |
| The build or tests fail after a sync | Do not commit. `git checkout -- src/data/living` puts the last good data back. Ask the developer. |
| A reviewer is away | The founder names a stand-in. The queue must not grow past the turnaround. If it does, stop sending reporters out. |
| A price looks wrong (very high or very low) | The reviewer asks the reporter to confirm the unit and quantity. A wrong unit is the usual cause. Reject if it cannot be confirmed. Never "fix" a number. |
| A phone is lost | Tell the data steward. Forms on the phone may hold unsent submissions. The steward changes the reporter's Kobo password. |

## 7. Pay, safety and respect

- Whether reporters are paid, and how, is the owner's decision. This pack invents no amounts.
- Reporters carry an introduction letter or card from Gusii Daily with a contact for the founder. The founder writes it (a short template is a follow-up).
- Reporters work in daylight and in pairs where they can. They tell the reviewer where they are going.
- Reporters never record a place they were not allowed into.

## 8. Decisions for the owner

1. The pilot wards (section 3), or your replacements.
2. The targets in section 2.
3. The review turnaround. The suggestion in this pack is 3 working days for submissions and 5 for photos; `docs/REVIEW_ROUTES.md` says the turnaround is still to be agreed and published.
4. Who the reviewer and the data steward are, and who stands in for each.
5. Whether and how reporters are paid.
6. How Kisii places get into the registry (a developer task: today a new place only goes to `new-places.json`).
7. The legal check on the journalism exemption and number plates (brief O20) is still open. Until it is answered, the pilot uses the strict photo rule in the guide: no people, no children, no plates.
8. Who signs the two assembly letters.

## 9. After the pilot

Write one page: what we counted, what went wrong, what we changed. Put it in `docs/STATUS.md`. If the pilot passed, add one more ward per remaining constituency, keeping the counties level. If it did not, repeat the four weeks with the fixes.
