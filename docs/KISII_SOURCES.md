# Kisii County: public source register (civic money documents)

Built 6 December 2026 for Kisii and Nyamira parity (the counties are equal on this site; Kisii had no NG-CDF, contracts, audit or ward-project data). Research used only public pages and public downloads. Nothing was fetched behind a login. Downloaded files sit **outside the repo** in `C:\Users\Master_007\GusiiData\civic-pdfs\kisii\` and are never committed. Hashes are SHA-256 of the file as downloaded.

How to read the status column: **found** (downloaded), **found, not extractable** (downloaded but the page has no text layer or the layout does not fit a template), **not found** (searched, nothing public located), **site down** (the official site did not answer at the time).

## 1. County budget and planning documents

| Document | Issuer | Date | URL | Status | What it holds |
|---|---|---|---|---|---|
| Kisii County Programme Based Budget 2025/2026 | County Government of Kisii (copy in the KIPPRA repository) | 2025 | Item: https://repository.kippra.or.ke/items/54c27961-0bab-4eb7-a505-d14a1ec125fb/full  File: https://repository.kippra.or.ke/server/api/core/bitstreams/ed51c066-66cf-4108-9057-5567876a3dfb/content | found. File `Kisii_PBB_2025-2026.pdf`, 92 pages, sha256 `214f40d2b278c28bf4eea4c05177fa10e97d27f405384ca34084a9dc2bd23663` | Revenue budget, recurrent and development summaries by department (pp.3-4), a vote-by-vote programme table for 14 votes. **No ward project list**: the word "ward" appears on only a handful of pages and never in a project table. |
| Kisii County Programme Based Budget 2024/2025 | County Government of Kisii (KIPPRA copy) | 2024 | Item: https://repository.kippra.or.ke/items/ee1186b3-339d-40d9-bf0b-5d944b0eb850/full | found. `Kisii_PBB_2024-2025.pdf`, 87 pages, sha256 `3a4b21809003b31fdc878c460224f4bf5d6917e4e56e27554a456075d6fbdbf5` | Same structure as 2025/26. No ward project list. |
| Kisii County Annual Development Plan 2025/2026 | County Government of Kisii (KIPPRA copy) | 2025 | Item: https://repository.kippra.or.ke/items/bb3e3764-2f0e-46b8-ad3e-308e4a5e946f/full | found. `Kisii_ADP_2025-2026.pdf`, 166 pages, sha256 `af8efab1ac093b77032db627aee2d595ea3e89b79235ee2a7ede91dcbbc786c2` | Annex (pp.149-166) lists proposed projects by department with a ward or sub-county, mostly **without amounts**; some pages are headed "FY 2018/19" (copied forward). Proposals, not budgets. |
| Kisii County Annual Development Plan 2024/2025 | County Government of Kisii (KIPPRA copy) | 2023 (as catalogued) | Item: https://repository.kippra.or.ke/items/cf7b7fb7-a254-48f9-b96e-2502b3adeede/full | found. `Kisii_ADP_2024-2025.pdf`, 166 pages, sha256 `a4f440c502fd97c479d1f96a99fe20c5209ce7c8d5080c64951902b8cdd9799b` | Same plan family; ward population table (p.21). Not run through extraction. |
| Kisii County websites (kisii.go.ke downloads, County Assembly site) | County Government of Kisii | n/a | https://kisii.go.ke/kdsp-ii/ | not found there for the PBB 2025/26 or ADP 2025/26 (the county's own pages list older documents; the KIPPRA repository holds the copies above). The county's own PBB page was not located by search. | Owner action: ask the Finance, Economic Planning and ICT department for the signed approved PBB and any ward-level project schedule. |
| Kisii County Fiscal Strategy Paper 2025, Budget Review and Outlook Paper 2024, CIDP 2023-2027 | County Government of Kisii (KIPPRA copies) | 2024-2025 | https://repository.kippra.or.ke/items/d71aef1a-e924-4a55-8b48-6ad67341df03 , .../ce20c10a-df31-4f0c-9e22-3e8c05994bb6 , .../9d754d8c-3640-4701-8403-251bc1da1e7f | listed, not downloaded | Ceilings, outlook and the five-year plan. Useful later for department context. |

## 2. Controller of Budget

| Document | Issuer | Date | URL | Status | What it holds |
|---|---|---|---|---|---|
| County Governments Budget Implementation Review Report FY 2024/25 | Office of the Controller of Budget | publication date not printed on the download page | Page: https://cob.go.ke/download/county-governments-budget-implementation-review-report-fy-2024-25/ (file link `?wpdmdl=16263`) | found. `CoB_county_report_FY2024-25.pdf`, 607 pages, sha256 `825edf1e1a347016a61477002471761e5f826e540ac153d74764087bb920b213` | Table 2.5 on PDF p.53 gives every county's budget, expenditure and absorption: Kisii 15,155.35 / 9,963.15 / 66 per cent; Nyamira 8,102.90 / 5,656.74 / 70 per cent (KSh million). Kisii's own section starts later (3.16, PDF pp.225-229, already cited in `src/data/counties/kisii/money.json`). |
| County Governments Budget Implementation Review Report FY 2025/26 | Office of the Controller of Budget | publication date not printed on the download page | Page: https://cob.go.ke/download/county-governments-budget-implementation-review-report-for-the-financial-year-2025-26/ (file link `?wpdmdl=16482`) | found. `CoB_county_report_FY2025-26.pdf`, 935 pages, sha256 `919930622bc9fbc0c0b5cdcb566219e4f1432e7c9a3329dfd5bb23616cd33c20` | Table 2.5 on PDF p.43: Kisii 20,160.90 / 12,765.24 / 63.32 per cent; Nyamira 8,646.30 / 7,009.26. One figure is printed without a comma (3170.50). |
| County Governments Budget Implementation Review Reports FY 2013/14 to 2023/24 | Office of the Controller of Budget | various | cited per year in `src/data/counties/kisii/money.json` | already in the site data; not re-downloaded | Kisii county totals, 13 years. |

## 3. Office of the Auditor-General

oagkenya.go.ke answered with an error (HTTP 503) when tried, so the copies tabled in Parliament and held in the Parliament library repository were used. They are the same reports, with the "Papers laid" stamp on the cover. Parliament library item pages are public; no login.

| Document | Issuer | Date tabled | URL | Status | What it holds |
|---|---|---|---|---|---|
| Report of the Auditor-General on County Executive of Kisii, year ended 30 June 2023 (FY 2022/23) | Office of the Auditor-General | 2024-03-21 | https://libraryir.parliament.go.ke/items/7d7e87f3-5fac-4fba-b2a1-8eb316e36b23/full | found. `OAG_Kisii_Executive_2022-23.pdf`, 96 pages, sha256 `bca2c1599d3773530ac79d3f2720e28e413105fbe9ceb72c04a1a5a495e0f9c9` | Qualified opinion; auditor's report on PDF pp.27-39 is prose in numbered paragraphs, then the county's financial statements. |
| Report of the Auditor-General on County Executive of Kisii, year ended 30 June 2024 (FY 2023/24) | Office of the Auditor-General | 2025-03-06 | https://libraryir.parliament.go.ke/items/d55d98ba-705a-4374-ad46-d047a3821de0/full | found. `OAG_Kisii_Executive_2023-24.pdf`, 123 pages, sha256 `f83a5c03e27b884d460a1eef548bd1017d7f29e42e578715bf6f631cb461c95d` | Qualified opinion; findings on pp.33-46 (voided transactions Kshs 232,358,841, unsupported expenditure, pending bills Kshs 2,178,167,188 and more). Text layer is noisy. |
| Report of the Auditor-General on County Executive of Kisii, year ended 30 June 2025 (FY 2024/25) | Office of the Auditor-General | 2026-02-18 | https://libraryir.parliament.go.ke/items/6a419bed-9533-4052-8e7f-b1b5e20cc056/full | found, not extractable. `OAG_Kisii_Executive_2024-25.pdf`, 128 pages, sha256 `8c2767b7db17288c74ee8ea6e1ed3ca0a2791624915238b71d691214db824aeb` | A scan with no text layer. Needs OCR (Tesseract is not installed on this computer). |
| Report of the Auditor-General on County Assembly of Kisii, year ended 30 June 2023 | Office of the Auditor-General | 2024-03-19 | https://libraryir.parliament.go.ke/items/1912e0e0-319d-48c6-99f7-a172af3e80d9/full | found. `OAG_Kisii_Assembly_2022-23.pdf`, 92 pages, sha256 `df364d56c2bbb4b32054613affddda7c6cae8cf0207d789e132ae23977af4c2c` | Qualified opinion; prose findings on pp.24-36. |
| Report of the Auditor-General on County Assembly of Kisii, year ended 30 June 2024 | Office of the Auditor-General | 2025-03-06 | https://libraryir.parliament.go.ke/items/6d6436b7-4e22-4d2b-82fc-470ad80627ca/full | found. `OAG_Kisii_Assembly_2023-24.pdf`, 77 pages, sha256 `9e24e957899090a38d23a7c4905255055ceec15ee974bbd9b7ebba22d30b735e` | Qualified opinion; prose findings on pp.25-37. |
| Report of the Auditor-General on County Assembly of Kisii, year ended 30 June 2025 | Office of the Auditor-General | 2026-02-24 | https://libraryir.parliament.go.ke/items/4160d06f-a6d5-4a57-ba5b-ba64f7ad17c8/full | found, not extractable. `OAG_Kisii_Assembly_2024-25.pdf`, 130 pages, sha256 `2d29c4737775000aa8071095c2f02ff07b2498849b89aa107878a09f3c73db4d` | Scan with no text layer. |
| OAG reports on the Kisii County Revenue Fund (2022 to 2025), Kisii Municipality, level 4 hospitals, funds (bursary, emergency, alcoholic drinks, demonstration farm) | Office of the Auditor-General | 2023 to 2026 | listed in the Parliament library, e.g. https://libraryir.parliament.go.ke/items/aeac09c6-2839-4238-80a6-cddbe736ba1e/full (County Revenue Fund 2025) | listed, not downloaded | More Kisii entities audited separately. A later round. |
| Auditor-General's Performance Audit Report on Provision of Bursaries by the County Government of Kisii | Office of the Auditor-General | 2026-07-16 | https://libraryir.parliament.go.ke/items/48fa2ff4-a499-48e2-8d91-a6f6b32c9352 (catalogued; item page not opened) | listed, not downloaded | A performance audit, not a financial one. |

## 4. NG-CDF (national money, kept apart from county money)

| Document | Issuer | Date | URL | Status | What it holds |
|---|---|---|---|---|---|
| NG-CDF Board allocations feed, one per constituency (9 files) | National Government Constituencies Development Fund Board (the data behind the Allocations table at https://ngcdf.go.ke/allocations/) | retrieved 2026-12-06 | `https://crm.ngcdf.go.ke/api/bootstrap?n=mobile-allocations&constid=N` with N = 261 Bonchari, 262 South Mugirango, 263 Bomachoge Borabu, 264 Bobasi, 265 Bomachoge Chache, 266 Nyaribari Masaba, 267 Nyaribari Chache, 268 Kitutu Chache North, 269 Kitutu Chache South | found. `NGCDF_allocations_<name>_constid<N>.json` (JSON, not PDF; the same source and method the Nyamira file already uses). Hashes are in each batch under review/inbox. | Allocation per financial year, 2013/14 to 2026/27, 14 rows per constituency. Allocations only: **no NG-CDF project lists, bursary figures or constituency audit opinions for Kisii were found** in public form. |
| NG-CDF project lists, bursaries, audit reports for the nine Kisii constituencies | NG-CDF Board / Auditor-General | n/a | n/a | not found | Not located in public downloads. Parliament library holds some NG-CDF audit reports; Kisii ones were not searched constituency by constituency. A later round. |

## 5. Roads (KeRRA, KURA, KeNHA)

| Document | Issuer | Date | URL | Status | What it holds |
|---|---|---|---|---|---|
| Kisii road-by-road lists from KeRRA, KURA or KeNHA | KeRRA, KURA, KeNHA | n/a | n/a | not found as a standalone list | No Kisii-specific public road list was found (the Kenya Roads Board programme below is the nearest). The county profile gives totals only (1,132.598 km classified, 435 km rural access). KeNHA, KURA and KeRRA road names for Kisii appear only in news items and tender notices. |
| Kenya Roads Board Annual Public Roads Programme 2024/25 | Kenya Roads Board | 2024 | https://krb.go.ke/our-downloads/aprp24-25.pdf | found (downloaded, 24.9 MB, sha256 `22ac61e88404a3e193cf88b9bcf3d63a7a5bc73b98459f9af6fe965c3b9c564a`); 12 of its pages name Kisii (KeNHA Annual Roads Works Programme, PDF pp.39, 40 and 52; KeRRA detailed work plan, pp.72, 74, 77 and 125, among others) | A national programme by agency, with planned road works by region and constituency. This is the closest public source to a Kisii road list. Not run through a template (there is no roads template yet); a person can read those pages by hand. |
| KeRRA Annual Report 2022/23 | Kenya Rural Roads Authority | 2024 | https://kerra.go.ke/wp-content/uploads/2024/09/KeRRA-Annual-Report-2022-2023.pdf | listed, not downloaded | National report. |

## 6. Public procurement (PPIP, tenders.go.ke)

| Document | Issuer | Date | URL | Status | What it holds |
|---|---|---|---|---|---|
| Published contracts, procuring entity "Kisii County Government" (PE-005350) | Public Procurement Regulatory Authority | retrieved 2026-12-06 | https://tenders.go.ke/api/contract?pe%3Aname=Kisii+County+Government&perpage=50&page=1..5 | found. `PPIP_contracts_Kisii_County_Government_PE-005350.json`, 214 contracts, sha256 `fc774682064672ece0d733059203e402b3d957f7531b77f2cc8c2ddd65c4a18f` | Contract number, supplier, amount, award, start and end dates. |
| Published contracts, procuring entity "County Assembly Of Kisii" | Public Procurement Regulatory Authority | retrieved 2026-12-06 | https://tenders.go.ke/api/contract?pe%3Aname=county+assembly+of+kisii&perpage=50&page=1..5 | found. `PPIP_contracts_County_Assembly_of_Kisii.json`, 222 contracts, sha256 `d68cc332b457cf4dd7d067b2a9f9ec285c2d12de43f1915833661a26abc05114` | Same fields. |

The PPIP site rate-limits (HTTP 429, "Too Many Requests"); the download was paced. There is no ingest template for PPIP contracts yet (the Nyamira contracts file was built by a separate script from the same API), so these two files are **downloaded, not extracted**.

## What could not be found

- A Kisii ward-by-ward project budget. Neither PBB has one, and the ADP annex lists proposals without amounts. Until the county publishes a ward schedule, `src/data/counties/kisii/wardspend.json` stays empty.
- Kisii NG-CDF project lists, bursaries and audits.
- A Kisii road list from KeRRA, KURA or KeNHA.
- The signed original PBB on the county's own website.
- Readable text for the FY 2024/25 Auditor-General reports (scans).

## Extraction run (nothing approved)

See `docs/INGEST.md` (Kisii supported) and the per-document report in the hand-over note. Candidate batches wait in `review/inbox` (not in Git). Every OAG batch is flagged as not reviewable: those reports are prose, not tables.
