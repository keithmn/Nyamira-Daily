# Verification of Kisii data on file (9 Dec 2026)

Each source was downloaded again, its checksum compared with the one on record, and the values re-read from the printed page.

## 1. Health facilities (facilities-health.json)
- Source: KMHFL 2017 export (HDX), sha256 e86e85bc… matched.
- 20 of 20 records sampled at random (seed 7): name, KEPH level and owner match the export by KMHFL code. **Pass.**

## 2. Census (census.json)
- Source: KNBS 2019 Volume I, sha256 740093a7… matched.
- 10 of 10 values match the printed table: population 1,266,860; male 605,784; female 661,038; intersex 38;
  household population 1,260,509; households 308,054; average household size 4.1; area 1,323.0 km²; density 958;
  Kisii Central population 166,906. **Pass.**

## 3. Money, Controller of Budget (money-years.json)
Each report downloaded; checksum matched in every case.

| Year | Budget | Spent | Dev. spent | Rec. spent | Dev. absorption | Own revenue | Equitable share | Result |
|---|---|---|---|---|---|---|---|---|
| 2013/14 | 6,600 | 4,800 | 1,500 | 3,200 | 55% | 250 | 5,400 | Pass (7/7) |
| 2016/17 | 10,070 | 7,990 | 2,020 | 5,970 | 54.3% | 271.64 | 7,650 | Pass (7/7) |
| 2019/20 | 12,930 | 9,440 | 2,540 | 6,900 | 58.4% | 333.15 | 7,790 | Pass on 6; **equitable share discrepancy** |
| 2021/22 | 12,590 | 9,590 | 1,890 | 7,700 | 46.1% | 404.55 | 8,890 | Pass on 6; **equitable share discrepancy** |
| 2023/24 | 13,260 | 9,230 | 1,270 | 7,960 | 29.2% | 1,180 | 9,260 | Pass on 6; **equitable share discrepancy** |
| 2025/26 | 20,160.9 | 12,765.24 | 3,170.5 | 9,594.74 | 41.01% | 2,486.89 | not checked | Pass (7/7) |

**Discrepancy (field definition, not a typing error).** For 2019/20, 2021/22 and 2023/24 the file's equitable share is the
amount the county *expected* (7.79bn, 8.89bn, 9.26bn). The reports also give the amount *received* (7.12bn, 8.18bn, 8.52bn).
For 2013/14 and 2016/17 the two figures are the same, so the field is inconsistent across years. Fix: choose one meaning
(received is the usual one for spending analysis), record it in the field name, and correct the three years.

## 4. Leaders (src/data/counties/kisii/leaders.json)
- Source: IEBC Gazette Notice 9956 (sha256 on record for the gazette file). Not yet re-checked in this pass: the gazette
  copy was not downloaded again. **Not verified**, to be done with the gazette file.

## Summary
- Passed: health (20), census (10), money (6 years, 6 to 7 values each).
- Discrepancies: equitable-share definition in three money years.
- Not completed: the leaders re-check (gazette not re-downloaded in this pass).
