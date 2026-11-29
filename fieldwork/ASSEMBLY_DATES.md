# Assembly dates: plan and draft letters

DRAFT for the owner's review and signature (decision #158). Nothing here has been sent. The letters carry no name and no signature until the owner adds them.

## 1. Why

The `/calendar/` page shows no assembly sitting date. The assembly watcher (`scripts/assembly/watch.mjs`, data in `src/data/living/assembly.json`, last run 28 Nov 2026) checks both assemblies' own websites. **It found 20 public participation notices, all on the Kisii assembly's site, and none of them states a date.** On the Nyamira assembly's site its three public participation pages held nothing when it looked. The calendar rule is that a date appears only when the source states it (decision #156), so the calendar is empty of sittings. We are not allowed to guess, and we will not.

The fix is not on our side. Only the assemblies can publish dates and venues. So we ask, politely, in writing.

## 2. The plan

1. **Owner reads and edits** the two letters below. Fill in each `[placeholder]`. Sign.
2. **Send each letter two ways:** by email to the assembly's published address, and a printed signed copy delivered to the Clerk's office, with a receipt stamp if the office will give one.
3. **Check the details first.** Open each assembly's contact page (links in section 3) and confirm the address, email and phone are still as printed. Use only what the assembly publishes. Do not use anyone's personal email or number.
4. **Wait for the date you set** in the letter. Two to three weeks is reasonable. Owner's choice.
5. **Follow up once**, politely, by phone to the published number, and note it in the log.
6. **Keep watching.** The watcher runs on its own schedule. If an assembly starts publishing dates, the calendar fills itself. Run it by hand to check: `node scripts/assembly/watch.mjs --dry-run` (prints, writes nothing).
7. **Log every reply** (section 5), including "no reply".

**What a reply can and cannot do.** A letter or an email is not a published source. The calendar only uses the assemblies' own website documents (`assembly.json` takes nothing from anywhere else). If the Clerk replies with a calendar, thank them and ask them to publish it on the assembly's website. Then the watcher can pick it up. Record the reply in the log either way.

**Non-partisan.** The letters ask for dates and documents, nothing else. They say nothing about any member, party or vote. Keep it that way in any follow-up call.

## 3. The assemblies' public contact details

From the assemblies' own contact pages, read on 29 Nov 2026. **Check each one again before sending; websites change.**

| | County Assembly of Kisii | County Assembly of Nyamira |
|---|---|---|
| Contact page | https://kisiiassembly.go.ke/contact-us/ | https://nyamiraassembly.go.ke/index.php/contact-us1.html |
| Office of the Clerk page | https://kisiiassembly.go.ke/clerk-of-the-county-assembly/ | https://nyamiraassembly.go.ke/index.php/about-us/leaders/office-of-the-clerk.html |
| Postal address | P.O. Box 4552 – 40200, Kisii. Addressed to the Assembly Clerk | P.O. Box 590 – 40500, Nyamira |
| Email printed on the page | clerk@kisiiassembly.go.ke (the Clerk), info@kisiiassembly.go.ke (general) | info26@nyamiraassembly.go.ke (**reconstructed from the page's formatting: confirm on the page before use**) |
| Phone printed on the page | +254-0208029160 | 0701 967 200 |
| Street address | Not printed | Not printed |
| The Clerk's name | Not used here. Address the letter to "The Clerk". | Not printed on the page. Address the letter to "The Clerk". |

If the Nyamira email cannot be confirmed, deliver the printed letter by hand and phone the published number.

## 4. Draft letters

### Letter A: Kisii County Assembly (DRAFT)

```
[Underdawgs Rising Group letterhead, with the publisher's address and one contact
 email and phone from the founder]

[Date]

The Clerk
County Assembly of Kisii
P.O. Box 4552 – 40200
Kisii

Dear Clerk,

Request to publish sitting dates, venues and public participation details

I write on behalf of Gusii Daily, a civic information service for readers in Kisii
and Nyamira counties. We are published by Underdawgs Rising Group. We are
independent and non-partisan. We take no side in any political matter.

Gusii Daily has a public calendar page. Many of our readers use basic phones and
pay for their data. They tell us they want to attend public participation
meetings and to follow the Assembly's work, but they cannot always find out when
and where. We have read the notices on the Assembly's website. We found that
those we looked at do not state a date. We do not want to guess a date, and we
will not publish one that the Assembly has not given.

We respectfully ask the Assembly to:

1. Publish, on its website, the dates and venues of its sittings, as soon as they
   are known.
2. State in every public participation notice the date, the time, the venue,
   the subject and how people may send written views, and the last day for views.
3. Publish each order paper before the sitting it is for, and, if possible, share
   it with us at [email address], so that readers can follow the business.

What we offer in return:

- We will link every date to the Assembly's own document, name the Assembly as the
  source, and mark it as the Assembly's own statement. We will not change it.
- We will correct our pages quickly if the Assembly tells us that a date has changed.
- Under our public-interest licence, the Assembly may use our published records of
  its notices and dates free of charge, with credit to Gusii Daily. [Owner: confirm
  the wording against the Data and licences page, which is still a draft.]
- We will thank the Assembly publicly for what it publishes. We will say what is
  published and what is not. We will not comment on the Assembly's decisions.

We would be grateful for a reply by [date], and would welcome the chance to meet
the Clerk's office for ten minutes if that would help.

Yours faithfully,

[Signature]
[Name of owner or signatory], [title]
Gusii Daily, published by Underdawgs Rising Group
[Email] · [Phone]
```

### Letter B: Nyamira County Assembly (DRAFT)

The same text, with these differences:

```
The Clerk
County Assembly of Nyamira
P.O. Box 590 – 40500
Nyamira
```

and in the second paragraph, replace "We have read the notices on the Assembly's website. We found that those we looked at do not state a date." with: "We have looked for public participation notices on the Assembly's website and did not find any dated notices when we last checked [date of the last watcher run: owner to confirm]." The rest is the same. Keep the two letters level: the same asks, the same offer, the same tone.

(The wording in letter B depends on what the watcher finds the day you send. Re-run it first. If Nyamira has begun publishing dates by then, thank them instead and ask for the same three things.)

### Do not put in either letter
- Any named member, party, vote or complaint.
- Any claim that the Assembly has failed in its duty.
- Anything we have not read ourselves on their website.

### Note for the signatory
The letters say the Data and licences page is still a draft (it says so on the page, and counsel has not reviewed it). Do not promise terms that are not final. If counsel has not yet reviewed them, change the licence bullet to "we will offer the Assembly free use of our published records, on terms we will share".

## 5. Reply log

Keep this table in a shared sheet or in a file kept outside the public site. It holds no personal data. Official public contacts only. Never log a private person's number.

| Date sent | Assembly | How sent (email, hand) | Receipt (stamp, reply email) | Date followed up | Reply date | Reply in one line | Asked to publish? | Dates now on their site? | Next step | Logged by |
|---|---|---|---|---|---|---|---|---|---|---|
| | Kisii | | | | | | | | | |
| | Nyamira | | | | | | | | | |

Check "Dates now on their site?" by running `node scripts/assembly/watch.mjs --dry-run` and by opening the assembly's public participation page. Write what you saw. If dates appear, the calendar will show them after the next run and build, with the Assembly named as the source.

If there is no reply after the follow-up, write "no reply" and the date. Tell the founder. Do not nag. Try again in the next quarter, or ask through a public route the assembly itself offers (for example its public petitions or complaints address, if it publishes one).
