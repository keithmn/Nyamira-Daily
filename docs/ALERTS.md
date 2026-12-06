# Assembly alerts

The first service people can use: notices of the next public participation sittings, and plain breakdowns of county assembly sessions, for Kisii and Nyamira counties equally. It costs nothing to run and holds no subscriber data.

## What it is

- **Alert kinds:** public participation notice, sitting breakdown, weekly roundup (each county listed separately, Kisii first), and deadline (budget dates under the Public Finance Management Act).
- **Facts only.** Every sentence comes from a recorded fact: a document title, a date the title states, an upload date, a venue only where the notice says "Venue: ...". Every alert cites its official source. The label is always `OFFICIAL_RECORD`.
- **Neutral.** No praise, no blame, no ranking, no names of people. A county with no sitting reads "No sitting recorded." and is never compared with the other.
- **Draft by default.** Nothing is public until an editor approves it.

## Where things are

| What | Where |
| --- | --- |
| Generator | `scripts/alerts/build-alerts.mjs` writes `src/data/alerts.json` |
| Review | `scripts/alerts/review-alerts.mjs` (approvals go to `C:\Users\Master_007\GusiiData\alerts\approvals.json`, outside the repo) |
| Apply decisions | `scripts/alerts/import-alerts.mjs` (dry run, then `--write`) |
| Post text | `scripts/alerts/export-posts.mjs` writes to `C:\Users\Master_007\GusiiData\alerts\outbox\` |
| Public page | `/alerts/`, `/alerts/kisii/`, `/alerts/nyamira/` (per-alert anchors `#id`) |
| Feeds | `/alerts.xml` (RSS), `/alerts.json`, `/alerts/participation.ics` |
| Daily draft job | `.github/workflows/alerts-draft.yml` (uploads a draft file only) |

Set `ALERTS_DATA_DIR` or `ALERTS_OUTBOX` to use another folder. The scripts refuse any folder inside the repo.

## Weekly review routine (owner)

1. Pull the latest assembly record: download the `assembly-watch` artefact, check the diff, commit `src/data/living/assembly.json` by hand (as before).
2. Build drafts: `node scripts/alerts/build-alerts.mjs` (or download the `alerts-draft` artefact and copy `alerts.json` to `src/data/`). Add `--records <file>` to include a Neon export of assembly records: `{ "sittings": [{ "county": "kisii", "date": "2026-12-03", "agenda": ["..."], "source": { "title": "...", "url": "https://..." } }] }`. Use only agenda text copied from the record; never add names.
3. List drafts: `node scripts/alerts/review-alerts.mjs list`.
4. For each: `show <id>`, open the source link, and check every sentence against the document. Dates in titles such as `10.7.2025` are read day first.
5. Decide: `accept <id> --editor ed-ana` or `reject <id> --editor ed-ana --note "why"`. An editor cannot accept an alert they drafted by hand. If the founder works alone, add `--solo-founder`; this is written in the log.
6. Apply: `node scripts/alerts/import-alerts.mjs C:\Users\Master_007\GusiiData\alerts\approvals.json` (dry run), then add `--write`. An alert whose text changed after the editor read it is skipped, so review it again.
7. Commit `src/data/alerts.json` and deploy. The page, feeds and calendar file update.
8. Make post text: `node scripts/alerts/export-posts.mjs`. Open the files in the outbox, ask a native speaker to fill the Kiswahili slot, and paste by hand into the WhatsApp Channel, X and Facebook. Nothing is ever posted automatically.

## Why there is no sign-up list

We keep no phone numbers or email addresses, so there is nothing to leak, sell or be ordered to hand over. People follow in ways that keep their details with them: a feed reader, a calendar, or a WhatsApp Channel (followers of a Channel are not visible to us).

## How people can follow

- RSS: `https://gusiidaily.org/alerts.xml`
- Calendar: `https://gusiidaily.org/alerts/participation.ics` (upcoming notices that state a date)
- Data: `https://gusiidaily.org/alerts.json`
- WhatsApp Channel: follow link to be added to `src/components/AssemblyAlertsPage.astro` once the Channel exists (placeholder: "link coming soon").

## What we will never do

- Collect phone numbers, emails or any subscriber list.
- Post automatically, or publish an alert no editor has checked.
- Invent a date or a venue, or machine-write Kiswahili or Ekegusii text.
- Name a private person, or name an MCA or officer except as an office holder listed in the official record of a sitting, and then never characterise or rank them.
- Compare Kisii and Nyamira, or give one county fewer alerts than the other for the same kind of event.
- Use praise or blame words about any office or person, in an election period or any other.

## Known limits

- Sitting breakdowns are built from document titles and dates (order papers, Hansard, votes and proceedings). They say which documents were posted, not what was decided, unless a Neon records file supplies the recorded business.
- The deadline source link points to Kenya Law's home page until the exact section link is confirmed against the Act.
- Alerts about sittings only exist when an assembly posts the document; a county may have no alert simply because its website posted nothing.
