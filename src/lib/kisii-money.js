// Kisii County's money year by year, FY2013/14 to FY2025/26, from src/data/counties/kisii/money.json (decision #161).
// Same shape as src/lib/county-money.js so the one MoneyPage component draws both. KSh million; a value the Controller
// of Budget report does not print is null, never 0. Each year keeps its source, page and note as stored.
import years from '../data/counties/kisii/money.json' with { type: 'json' };

const money = {
  updated: '2026-11-27',
  unit: 'KSh million',
  note: 'County totals for Kisii County as printed in the Controller of Budget (CoB) annual County Governments Budget Implementation Review Report for each year, converted to KSh million and kept at the report\'s own rounding. The budget is the approved or revised budget the report gives. Source notes for each year are in data-src/kisii/money.md.',
  caveats: [
    'Some years are printed rounded to the nearest 10 million, so parts may not add to the total. Each value is kept as printed.',
    'Where a report does not print a value it shows as "Not printed", never as zero. Total spending and recurrent spending are not printed for FY2020/21.',
    'From FY2023/24 own-source revenue includes hospital fees (Facility Improvement Financing), so later years cannot be compared directly with earlier ones; read the note for each year.',
    'Pending bills are counted differently from report to report, and some reports do not print them. Treat them as reported figures, not a settled total.',
    'The FY2025/26 figures come from the national registry extract of the Controller of Budget report. Their check status is not recorded yet, so read them as reported figures; the note for the year says where each came from.',
    'Department and programme budgets for Kisii County are not yet collected, so this page has the county totals only.',
    'Do not add up spending across years without adjusting for unspent cash carried forward and re-budgeted the next year. These figures are never added to Nyamira County\'s.',
  ],
  years: years.map((y) => ({ ...y })),
};
export default money;
