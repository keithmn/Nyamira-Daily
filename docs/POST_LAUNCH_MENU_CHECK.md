# Post-launch menu check (first four weeks)

Owner decision (29 Nov 2026): build the new menu first, test after launch. From the website brief, section 6.9, and decision #157. The menu is Gusii · Counties · Stories · About, with a phone tab bar of Home · Gusii · Counties · Stories · About.

## Weeks 1 to 4: watch (privacy-respecting analytics, no user IDs)

Record these weekly, from the analytics already configured for the site (`src/config.js`):
- clicks per menu item and per tab
- clicks on each Counties group and tile
- internal-search terms (what people look for and don't find)
- the share of visits that arrive on an old address and are redirected (shows which old links are still shared)
- back-to-menu loops (someone opens a page and goes straight back)
- how many people use the Home ward picker against tapping the map

If no analytics provider is configured yet, set one up first (a cookieless one is recommended; check its terms against Kenya's Data Protection Act).

## Week 2 to 3: a short tree test

- **Who:** about 30 people, recruited through WhatsApp and the YouTube community tab so that Kenyan phone users take part: residents, diaspora, a few students, and some of the team's own contacts who haven't seen the site.
- **How:** an unmoderated online tree test (a plain list of the menu, no pages), about 15 minutes. Nielsen Norman Group describes success, first click and directness as the measures.
- **Ten tasks** (one per person's goal; wording in plain English):
  1. Find the 2025/26 budget.
  2. Find tea prices.
  3. Find a clinic in your ward.
  4. Find an Ekegusii word.
  5. Find the licence for a download.
  6. Find the rain alert.
  7. Find who your MCA is.
  8. Find how clans are handled (expect "not yet").
  9. Find how to report a wrong figure.
  10. Find the Kisii County page.
- **Also test** two things: alternative labels for "Counties" ("Kisii and Nyamira", "Our counties"), and whether the Home picker beats the map tap.

## Decide before the test

Set the pass line in advance. Proposal: a task passes at **70% success**, and first clicks should go to the wrong section **less than a third** of the time.

## Adjust (in this order)

1. Rename a group.
2. Move a page.
3. Add a link on the landing page.
4. Only last, change a menu item.

## Record

A one-page note after week 4: results per task, what changed, what stays. Add a decision to `docs/DECISIONS.md`. If the Home picker clearly beats the map (the owner sets the threshold after the first 30 days), switch the Home layout to list-first.
