# Place photos: review checklist and queue (decision #153)

Brief 7.8 and 9. The subject of a place photo is the building, road or sign. Never people.

## The pipeline

1. **Field reporter** takes the photo in the Kobo place-visit form (v2026112902 or later) and ticks two boxes: nobody identifiable is in it, and they took it (or have written permission) and Gusii Daily may publish it with a credit. They add a caption and a plain-words description.
2. **Sync** (`npm run living:sync`) adds a record to `src/data/living/photos.json` with `status: pending`, a pseudonymous `reporter_id` (`rep-` and 8 hex characters, a hash; never the Kobo username) and `reviewed_by` empty. The sync never changes a reviewer's decision. If the submission is later un-approved in Kobo, it marks a still-`pending` record `rejected` (`rejected_by_sync`, with a note); an `approved` record is left alone and the sync warns. A visit to a place not on the list is held in `new-places.json` (photo references included) until the place is in the registry (decision #159). The photo file itself stays in Kobo.
3. **Download** the original from Kobo into the restricted folder, outside the repository: `<PLACE_PHOTOS_DIR>/<place_id>/<file>`. Never put originals in Git (the script refuses a folder inside the repo).
4. **Reviewer** opens the original and goes through the checklist below, then edits the record: fills in `alt` (plain words, written by the reviewer, whatever the reporter drafted), checks `caption` and `credit`, sets `reviewed_by` (initials), `reviewed_on`, and `status` to `approved` or `rejected`. `consent_ok` and `no_identifiable_people_confirmed` stay `true` only if the reviewer agrees; set them to `false` otherwise.
5. **Process:** `PLACE_PHOTOS_DIR=<folder> npm run photos:process`. It publishes only approved records, re-encodes to WebP (1200 px and 640 px wide, at most 120 KB for the 1200 px copy), drops all EXIF including GPS, writes `public/places/<place_id>/hero-1200.webp` and `hero-640.webp`, writes the sizes back into `photos.json`, and deletes published copies of any place whose photo is no longer approved. Needs `sharp` (comes with Astro; otherwise `npm i --no-save sharp`).
6. Commit `photos.json` and the two WebP files. The build stops if an approved record breaks a rule (the same validator runs in `npm test`).

One approved photo per place is published for now (the hero). A second approved photo for a place is refused until a gallery is built.

## Checklist (all must be true to approve)

- [ ] No identifiable person: no face of a resident, no one recognisable by clothing or a school uniform in a group.
- [ ] No child in any frame. If one appears, reject or crop; do not approve.
- [ ] No vehicle number plates.
- [ ] No name, phone number, ID number or document readable in the frame (a public signboard naming the institution is fine; a notice naming a person is not).
- [ ] It shows the place it is filed under (`place_id` is right).
- [ ] Date taken is right and the photo is not older than the place's current state (a building since rebuilt needs a new photo).
- [ ] Alt text describes what is seen in plain words, without a name or number.
- [ ] Caption and credit are filled (credit: Gusii Daily field team, or the resident who gave permission).
- [ ] The field reporter's two attestations are on record in Kobo.
- [ ] If a person appears and the photo is kept: written express consent with the right to withdraw is on file, and the reviewer notes it. Default is to reject.
- [ ] Size: the 1200 px copy is within 120 KB after `photos:process`.

## Takedown

Anyone can ask for a photo to be removed (the corrections route, `/about/corrections/`). Set `status: rejected`, run `photos:process` (the published copies are deleted), commit. Remove the original from the restricted folder if the request is about a person.

## Review queue

Pending photos are the records in `photos.json` with `status: pending`: `node -e "console.log(JSON.parse(require('fs').readFileSync('src/data/living/photos.json')).filter(p=>p.status==='pending').map(p=>p.place_id+'/'+p.file).join('\n'))"`. Route: field reporter, then a reviewer with this checklist (brief 9). A person other than the reporter reviews. A legal check on the journalism exemption and on number plates is still open (brief O20).

## Share images

`npm run share:places` (`scripts/build-place-cards.mjs`, decision #160) draws a 1200x630 share image for each place with an approved, processed photo: the 1200 px hero cropped to fit, the v5 logo, the place name, the ward and the county, written to `public/brand/share/place-<id>.png`. Run it after `photos:process` and commit the PNGs. Place pages use the card as `og:image` only when it exists (otherwise the default share image); a card whose photo is no longer approved is deleted on the next run. With no approved photos it writes nothing and exits 0. It needs Playwright; set `CHROME_PATH` to a local Chrome or Chromium if Playwright's own browser is not installed. A YouTube thumbnail from a place photo is still a follow-up.
