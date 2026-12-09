# Kisii: NG-CDF allocations and Auditor-General findings (9 Dec 2026)

## NG-CDF allocations (`ngcdf.json`)
- All nine Kisii constituencies were confirmed against the NG-CDF Board feed: Bonchari (261), South Mugirango (262),
  Bomachoge Borabu (263), Bobasi (264), Bomachoge Chache (265), Nyaribari Masaba (266), Nyaribari Chache (267),
  Kitutu Chache North (268), Kitutu Chache South (269). Their IDs sit next to the Nyamira constituencies (270 to 273).
- 126 allocation rows, financial years 2013/14 to 2026/27, as the feed prints them. The raw responses are saved in
  `ngcdf-feed/constid-<id>.json`.
- NG-CDF is national money. It is never added to county totals.
- The 2026/27 row is a published allocation, not a spend figure; the feed does not say what has been spent.
- Caveat: the feed's constituency ID lookup returns the last name it knows for some IDs when the service is under load.
  The nine names above were confirmed by repeated direct queries; re-check any single figure against the feed before use.

## Auditor-General (`audit.json`)
- Source: Report of the Auditor-General on County Executive of Kisii for the year ended 30 June 2024 (FY2023/24),
  123 pages, PDF saved in `audit-source/` with its checksum.
- Opinion: qualified (PDF p.33).
- Nine findings captured with page numbers (pp.34–36). Finding 3 carries a note: the scanned figure needs checking
  against the printed page.

## Missing
- Kisii County Assembly, Kisii Municipality and the County Revenue Fund reports for the same year.
- Earlier years of the County Executive report.
- NG-CDF audit reports for Kisii constituencies (none found in this search).
- Kisii's own ward-level budget lines (no primary source yet; see `budget-gaps.md`).

## Source file

- `audit-source/kisii-ce-2024.pdf` (County Executive of Kisii, FY2023/24 Auditor-General report), sha256 `f83a5c03e27b884d460a1eef548bd1017d7f29e42e578715bf6f631cb461c95d`. Kept outside Git (decision #27); the folder is in `.gitignore`.
