# Decision 164: Ekegusii fieldwork forms through the Kobo API, the language review queue and the source...

**Decision.** **Ekegusii fieldwork forms through the Kobo API, the language review queue and the source register** (9 Dec 2026). (1) Kobo forms are created from their CSV definitions through the API (scripts/fieldwork/create-forms.mjs), because the import endpoint rejected uploaded spreadsheets; a form is created as a draft and deployed only on request. (2) Submissions from the free-sentences and translate-prompt forms are pulled into a review queue (scripts/language/sync-kobo.mjs) that keeps the contributor code, the Ekegusii text, meanings and consent answers and drops names, contacts and notes; nothing there publishes. (3) A source register of published Ekegusii material (data-src/language/sources.json) marks each source citable, leads-only or excluded; an unlicensed scan is excluded. (4) Candidate facility coordinates come from OpenStreetMap's geocoder into a review file and are never written to the facility records directly (scripts/geo/candidate-coordinates.mjs).

**Why.** Collection had to start on phones without waiting for the AI repository, and nothing collected or geocoded may reach the site without a person checking it.

[Back to the decisions index](../DECISIONS.md)
