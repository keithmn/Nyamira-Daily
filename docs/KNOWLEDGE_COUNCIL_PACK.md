# Knowledge Council: pack to seat it

DRAFT (decision #158, 29 Nov 2026). **For the owner's review, and then for the elders' review. Nothing here is agreed.** Every number, rule and format below is a starting proposal that the Council, once seated, may change. Where a choice belongs to the owner, it says so. No names, no amounts and no Ekegusii text appear in this pack.

Why now: the website's review routes for the Ekegusii language, people and culture, and land and nature all end at the Knowledge Council (`docs/REVIEW_ROUTES.md`). Until it is seated, no clan, culture or nature entry can be published. The site's code already refuses to show such an entry without a Council approval reference.

## 1. Purpose

The Knowledge Council decides what Gusii Daily may publish about the language, the people and culture, and land and nature knowledge of the Abagusii. Elders and culture-holders decide. Gusii Daily's team does not. The Council exists so that:

- what is published is true to the community's own account;
- the people who share knowledge agree to how it is used, and can take it back;
- nothing sacred, secret or harmful is published;
- no clan, group or place is ranked, favoured or put above another.

The Council is independent of Gusii Daily on content. Gusii Daily can decide not to publish something the Council approved (for example for legal reasons) but **cannot publish what the Council has declined or not approved.** (Owner to confirm this wording.)

## 2. The mandate

What the Council is asked to decide, taken from the existing rules.

**People and culture** (`docs/PEOPLE_TREE.md`)
- Approve any detail about a clan group, clan, lineage or family before it shows. The site shows history, traits, totem and tales only when the Council approves it, a reference is recorded and consent is on file.
- Confirm the levels (clan group, clan, lineage or branch, family) and their labels.
- Confirm the names, count and spellings of the clan groups (section 8).
- Confirm any Ekegusii term used for a level.
- A family entry also needs that family's own consent.
- Never to rank, map or compare clans. The Council protects this rule.

**Land and nature** (`docs/NATURE_ENTRIES.md`)
- Approve each entry on plants and trees, seeds and farming, animals and practices.
- Give a **separate** approval for any medicinal use.
- Make sure the traditional-knowledge check is done, consent is recorded and benefit-sharing is settled (or not applicable).
- Nothing is mapped. No "where to find it". No plant material is collected, bought or sold by Gusii Daily.

**Language** (`docs/LANGUAGE_ENTRIES.md`)
- Linguists and fluent speakers check spelling and meaning. **The Council sees only the cultural entries:** proverbs, names, customs, and anything that touches clan, family or ceremony.
- The Council decides what is `council` level when a contributor is unsure (`sensitivity_hint` of `unsure`, `docs/TEXT_SHARING.md`).

**Other**
- Ceremonies on the calendar need a Council approval reference (`docs/REVIEW_ROUTES.md`).
- Withdrawals: the Council records them and sees that the entry comes down.
- The Council's own working rules (this pack, once changed and agreed).

**What the Council does not do.** It does not approve money pages, maps, prices or news. It does not decide Gusii Daily's business. It does not speak for the Abagusii as a whole in politics.

## 3. Proposed composition

A proposal. The Council may change it at its first meeting.

**Eleven members, one vote each:**

| Seats | How many | Who |
|---|---|---|
| Clan-group seats | 7 | One member from each of the seven clan groups as the sources name them, listed alphabetically: Bassi, Kitutu, Majoge, North Mugirango, Nyaribari, South Mugirango, Wanjare. **If the Council confirms six groups or another count, the number of these seats follows.** |
| Linguist | 1 | A linguist of the Ekegusii language from Kisii University |
| Woman elder | 1 | A woman elder recognised in her community. She is in addition to any women in the clan-group seats |
| Youth member | 1 | A person under 35 who is active in language or culture |

This makes 11. Land and nature knowledge needs a holder at the table too: a seed-keeper, farmer, healer or similar. Either ask that at least one of the clan-group members is such a holder, or add a seat. If that makes the number even, the Council agrees a rule for a tied vote. The elders should choose.

**Equal seats.** Every seat has one vote and the same standing. Seats are listed alphabetically wherever they are written. No clan group has more seats than another, a chair seat, or a veto. No seat is "first". The Council never records where a clan group lives, and members are not asked to speak for a territory. They speak from inside their group's tradition.

**How members are found.** The owner does not choose members alone.
- Ask for **nominations** through the community's own routes: existing elders' bodies in either county, churches, women's groups, youth groups, Kisii University, school and cultural groups. Each clan group may choose its member in its own way.
- Seats should be drawn from **both counties**, in line with the way the site treats both counties equally.
- The owner checks only for conflicts (section 6) and willingness.
- At least three of the eleven should be women, counting the woman elder. The Council may raise this.
- Members must agree in writing to the terms and to confidentiality.

**Non-voting people.** A **secretary** from Gusii Daily (the data steward) keeps the register, the consent log and the minutes. The secretary has no vote. A **legal adviser** can be called for traditional-knowledge and licence questions. The producer-editor and developer attend only when asked.

**Chair.** Chosen by the members at the first meeting. The chair rotates every year. No clan group's member chairs two years running.

**Meeting language.** The members choose. Interpreters are provided if wanted. Minutes are kept in English and read back.

## 4. Terms of service (proposed)

- **Term:** two years. Renewable once. Start dates are staggered so not all seats end together (the Council decides how).
- **Time:** one meeting a month in the first six months, then as the queue needs (the Council's choice). A member may be asked to read entries before meetings.
- **Quorum:** seven of eleven, **including the chair or a deputy**.
- **Decisions:** the Council tries for agreement first. If it cannot agree, two-thirds of members present decide. A member may ask that a decision wait one meeting. For clan and family entries, if the clan group concerned has a member on the Council, that member's view is heard first. They do not vote on it alone, and recusal rules (section 6) apply.
- **Leaving:** a member may resign at any time by telling the secretary. A seat that falls vacant is filled by the same route, from the same group or description.
- **Removal:** only by a two-thirds vote of the other members, for breach of confidentiality or the conflict rules.
- **Candidates in the 2027 election:** a member who is a candidate in the 10 August 2027 election should step aside from the Council until the result is declared. (Dates as reported; to confirm against the IEBC gazette.) This keeps the Council out of party politics. The Council may change it.
- **No staff of Gusii Daily or its publisher may be a voting member.**

## 5. How decisions and approval references are recorded

Today the site accepts any non-empty reference. The formats below match the examples already used in the repository (`docs/PEOPLE_TREE.md`, `docs/NATURE_ENTRIES.md`). **The Council should adopt or change them at its first meeting.**

| What | Proposed format | Meaning |
|---|---|---|
| Council approval | `KC-YYYY-NNN` | Year and a running number from the Council's own register |
| Medicinal-use approval | `KC-YYYY-NNN` (its own number, never the same as the entry's) | A separate decision, recorded as `medicinalApprovedRef` |
| Consent record | `CONSENT-YYYY-NNN` | Points to where the consent is kept (a reference, never the document) |
| Benefit-sharing agreement | `BS-YYYY-NNN` | Points to the agreement, or `not-applicable` is recorded |

**The register.** Kept by the secretary, outside the public repository, on a restricted drive. One line per decision:

- the reference
- the date of the meeting
- the entry (its file name on the site) and the version of the text approved (a date and a short note of what it said)
- the decision: approved, approved with changes, declined, deferred
- any conditions (for example "no mention of the family name")
- which members were present, who recused themselves, and the vote if one was taken
- the consent reference
- the next review date, if any
- later changes: withdrawn (with date), corrected

**On the site** only the reference goes in the entry (`approved_ref`, `approvedRef`), plus the status. The register is never published. An approval applies to the **text as it was approved**. If the text changes in a way that matters, it goes back to the Council with a new reference.

**Withdrawal.** The person who shared the knowledge can withdraw it at any time. The secretary records it. The entry is marked withdrawn and comes down from the site, the search and every export. The Council does not need to meet. The register keeps the reference with the word "withdrawn". The website tells the truth about what cannot be undone: a model already trained cannot unlearn.

**Turnaround.** The Council decides how long a decision should take and how Gusii Daily is told. `docs/REVIEW_ROUTES.md` says a turnaround is to be agreed and published.

**What the Council sees** (from `docs/REVIEW_ROUTES.md`): a queue of entries marked pending, with the entry, the contributor's consent, and a place to record the decision and its reference.

## 6. Conflict of interest and confidentiality (proposed)

**Conflict of interest**
- Every member signs a short declaration when they join and updates it when things change: family ties, clan group, business, publications, political roles, and any link to a product or project that uses the knowledge.
- A member **steps out of the room and does not vote** when the entry concerns their own family, their own lineage, their own publication or work, or an organisation they are paid by.
- A linguist does not vote on the spelling of their own work.
- No member accepts a gift or payment from anyone in connection with an entry.
- The conflict is recorded in the register.
- Nobody is penalised for declaring one.

**Confidentiality**
- What members read before a meeting, what is said in it, and what it decides about unpublished entries is **confidential**. This includes family accounts, details of restricted entries, medicinal preparations and consent records.
- The Council's decisions become public only as an approved entry with its reference.
- Anything a speaker said is not used outside the Council's purpose.
- Notes are kept by the secretary, not taken away by members.
- A member who sees knowledge that should never be published (sacred or secret) says so. Such knowledge is not recorded in minutes at all.
- Members do not talk to the media on behalf of the Council unless the Council agrees.
- Confidentiality continues after a member leaves.

## 7. Compensation (a decision for the owner)

This pack proposes principles only. **No amounts appear because none have been decided.**

- The strategy report says elders and knowledge holders receive an honorarium per session plus credit, as agreed with the Council, and that this is not a purchase of knowledge (`reports/Gusii Daily strategy.md`).
- Costs of attending (travel, meals, a quiet venue) should be covered.
- The rate should be agreed openly with the Council and written down. It is the same for every member of the same kind (it does not vary by clan group).
- **Pay must never depend on the decision.** A member is paid for their time, whether they approve or decline.
- Credit by name only with the member's consent. A public list of members is the owner's and the members' decision.
- Benefit-sharing for knowledge holders (for example for nature entries) is separate, and is settled entry by entry (`BS-YYYY-NNN`). It is not this payment.
- Owner to decide: the honorarium, who pays, how it is accounted for, and whether the secretary's time is also costed.

## 8. What the Council will review first

In this order. From `docs/PEOPLE_TREE.md` and `src/data/people-tree.json` (the names are exactly as the sources give them; they are marked to confirm).

1. **The clan-group names, as listed alphabetically:** Bassi, Kitutu, Majoge, North Mugirango, Nyaribari, South Mugirango, Wanjare. Are these the right names to show?
2. **The count.** Wikipedia lists six; the eHRAF summary and Hakansson list seven. Which is right?
3. **The spellings.** Kitutu or Getutu; Wanjare or Nchari; Majoge or Abamachoge; and the Mugirango groups.
4. **The label "clan group".** The sources also say "clan cluster" and "clan". Is there a better word?
5. **The terms** egesaku and abaamate (as Mayer gives them, via eHRAF) against riiga and eamaate (Hakansson), and omochie for the homestead. These appear only as quoted from a source, cited and marked to confirm. Which, if any, are current? Which should the site use? (**The pack gives no Ekegusii of its own and does not guess.**)
6. The levels: is "sub-clan" a real level, or is "lineage or branch" the right single level? Is the mourning group in Mayer's account a level?
7. The colonial-era names and administrative divisions that overlap the seven groups: which, if any, to show?
8. Which families, if any, want their own entry, and who speaks for them?

**Then the language entry route** (`docs/LANGUAGE_ENTRIES.md`):
- Confirm the route: speaker, then fluent speaker, then linguist, then Council for cultural entries.
- Decide what counts as cultural (proverbs, names, customs, anything that touches clan, family or ceremony).
- Confirm the status flow (submitted, reviewed, approved, published) and how the Council gives its reference on a cultural entry.
- Agree how a contributor's "unsure" is settled.
- Agree the spelling guide the linguists will use (the orthography is not yet agreed, and the site has no standard one).

**Then, in a later meeting:** the first land and nature entries and the rule for medicinal content. (Whether a Medicine page should ever exist is the Council's view to give.)

## 9. Invitation letter (template, DRAFT, one page)

```
[Underdawgs Rising Group letterhead]

[Date]

[Title and name of invitee, to be added by hand]
[Place, to be added by hand]

Invitation to serve on the Gusii Daily Knowledge Council

Dear [Title and name],

Gusii Daily keeps the Gusii language and story, with the community. We publish
information about the language, the people and culture, and the land and nature
of the Abagusii. We do not want to publish anything about these things without the
agreement of those who hold the knowledge.

We are forming a Knowledge Council of elders, culture-holders, a linguist, a
woman elder and a young member, drawn from the clan groups and from both
Kisii and Nyamira counties. All seats are equal. The Council will decide what
may be published about the language, the people and culture, and land and
nature knowledge. Nothing in these areas will be published without its approval.

You have been suggested by [the group or person who nominated you] for [the seat
for ... clan group / as a linguist / as a woman elder / as a youth member].

What we ask:
- to serve for two years, renewable once;
- to meet about once a month at first, at a place and in a language you choose;
- to read entries and give a decision, and to keep what you hear confidential;
- to tell us of any conflict of interest.

What we offer:
- a say that is final on what is published in these areas;
- your costs of attending covered [and an honorarium: owner to confirm];
- credit by name, only if you want it;
- the right to resign at any time.

The Council's rules are a draft. At the first meeting you and the other members
will change them as you see fit. Nothing is agreed until you agree it.

If you are willing, please reply by [date] to [contact]. If you are not, we thank
you, and we would be glad of your suggestion of someone else.

With respect,

[Signature]
[Name of owner], [title]
Gusii Daily, published by Underdawgs Rising Group
```

Enclose the Council's draft rules (sections 1 to 7 of this pack).

## 10. First meeting agenda (about three hours; DRAFT)

1. **Welcome and opening** (10 min). Said in the language the members choose.
2. **Introductions** (15 min). Who each person is and where they speak from. Members may say what name, if any, they want listed.
3. **Why we are here** (20 min). What Gusii Daily is and does. What the Council decides. What it does not. The owner explains, and listens.
4. **The draft rules** (50 min). Go through sections 1 to 7 together. Change what members want to change. Confirm: the number of seats, how seats are filled, the term, the quorum, how decisions are made, the conflict and confidentiality rules.
5. **Chair and deputy** (10 min). The members choose.
6. **Break** (15 min).
7. **References and the register** (15 min). Agree the reference formats (`KC-`, `CONSENT-`, `BS-` or others). Agree where the register lives and who can see it.
8. **Turnaround and how entries reach the Council** (10 min). How long a decision should take. How members are told of new entries.
9. **Pay and costs** (10 min). The owner announces the decision and answers questions. Members raise their own views.
10. **The first items** (20 min). Walk through section 8. Decide which to take first and who prepares.
11. **Next meeting and close** (10 min). Date, place, what to read. Minutes are read back and agreed at the start of the next meeting.

After the meeting, the secretary writes up what was agreed, sends it to every member, and changes this pack to match. Only then is it called the Council's, not Gusii Daily's. The secretary also updates `docs/REVIEW_ROUTES.md` ("To set up", item 1).

## 11. Questions for the owner

1. Is eleven the right number, and where should the land and nature holder sit?
2. How should seats be filled: nominations as in section 3, or another way?
3. Is "the Council's refusal is final for publication" right? (It is the strongest form of the veto the strategy report describes.)
4. Compensation (section 7): the honorarium, the source, the accounting.
5. Is the member list public, with consent?
6. Who from Kisii University should be approached, and by whom? (`docs/REVIEW_ROUTES.md`, the strategy report's partnership plan.)
7. Who is the secretary (the data steward, or someone else)?
8. Do you want a legal adviser on the traditional-knowledge rules in place before the first meeting?
