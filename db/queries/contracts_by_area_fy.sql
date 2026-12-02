-- Contracts and awards by area, year and money stream. A contract may name several wards.
-- $1 county_id, $2 constituency_id, $3 ward_id, $4 financial_year, $5 money_stream
-- ('county', 'ngcdf', 'national'), $6 row limit (default 100). NULL means any.
SELECT c.id, c.money_stream, c.group_key, c.title, c.agency, c.classification, c.contractor,
       c.amount_kes, c.amount_label, c.financial_year, c.ward_ids, c.constituency_id,
       c.verification_status, c.source_document_id, c.source_page
FROM contract c
WHERE ($1::text IS NULL OR c.county_id = $1::text)
  AND ($2::text IS NULL OR c.constituency_id = $2::text
       OR EXISTS (SELECT 1 FROM ward w WHERE w.id = ANY (c.ward_ids) AND w.constituency_id = $2::text))
  AND ($3::text IS NULL OR $3::text = ANY (c.ward_ids))
  AND ($4::text IS NULL OR c.financial_year = $4::text)
  AND ($5::text IS NULL OR c.money_stream = $5::text::money_stream)
ORDER BY c.financial_year DESC NULLS LAST, c.amount_kes DESC NULLS LAST, c.id
LIMIT COALESCE($6::int, 100);
