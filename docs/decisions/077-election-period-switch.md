# Decision 77: Election-period switch

**Decision.** **Election-period switch** (31 Oct 2026). `electionPeriod` in `src/config.js` (from 10 Feb 2027 to 24 Aug 2027 for the 10 Aug 2027 General Election; check against the IEBC timetable). In a build inside the period, `ElectionNotice.astro` shows on Government, Elections, Leaders and NY Watch: no paid political content, equal treatment for candidates for the same seat. The site is static, so rebuild when the period starts and ends.

**Why.** The IEBC's campaign finance rules treat paid digital content as campaign spending; we take none, and say so.

[Back to the decisions index](../DECISIONS.md)
