// The Ekegusii entry status flow (decision #154; docs/LANGUAGE_ENTRIES.md): submitted, reviewed (fluent speaker),
// approved (linguist), published. Pure, so the tests can run it.
export const STATUSES = ['submitted', 'reviewed', 'approved', 'published'];
// Shown only when published: a named linguist approved it, consent to publish is recorded, and it is not withdrawn.
export const isPublished = (d) => !!d.consentPublish && !d.withdrawn && d.status === 'published' && !!String(d.approvedBy ?? '').trim();
