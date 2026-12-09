# Decision 26: Phase 2: community reporting front ends

**Decision.** **Phase 2: community reporting front ends** (24 Oct 2026). Reports are written in the browser and sent by WhatsApp (`contact.whatsapp`) or a form link (`reportFormUrl`); nothing is stored by the site (`TODO(service)`). Only checked reports are published, as the latest status per place, with a 90-day "may be out of date" flag; clinic checks are shown only as totals per facility. Projects get stable IDs (`scripts/project-ids.py`, deterministic from ward and normalised name, manual overrides) and their own pages, where Adopt a project photo logs appear. The three tools stay Planned until their channels are set.

**Why.** Static and private by default: no personal data passes through the site, nothing unchecked is published, and the pages are ready the day a WhatsApp number or form exists.

[Back to the decisions index](../DECISIONS.md)
