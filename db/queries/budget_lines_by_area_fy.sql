-- County budget lines by area and financial year. County money only (NG-CDF and NGAAF are in
-- their own tables). Lines from different source documents describe different stages (budget,
-- contract, spending) and must not be added together.
-- $1 county_id, $2 constituency_id, $3 ward_id, $4 financial_year ('2025/26'), $5 measure
-- ('budgeted', 'contract', 'spent', 'total_budget' ...), $6 row limit (default 200). NULL means any.
SELECT b.id, b.county_id, w.constituency_id, b.ward_id, b.financial_year, b.period_text,
       b.department, b.item, b.measure, b.amount_kes,
       b.verification_status, b.source_document_id, b.source_page,
       d.title AS source_title, d.url AS source_url
FROM budget_line b
LEFT JOIN ward w ON w.id = b.ward_id
LEFT JOIN source_document d ON d.id = b.source_document_id
WHERE ($1::text IS NULL OR b.county_id = $1::text)
  AND ($2::text IS NULL OR w.constituency_id = $2::text)
  AND ($3::text IS NULL OR b.ward_id = $3::text)
  AND ($4::text IS NULL OR b.financial_year = $4::text)
  AND ($5::text IS NULL OR b.measure = $5::text)
ORDER BY b.financial_year DESC NULLS LAST, b.ward_id NULLS FIRST, b.amount_kes DESC NULLS LAST, b.id
LIMIT COALESCE($6::int, 200);
