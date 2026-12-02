-- Hybrid search over unstructured text (needs db/migrations-optional/0101_pgvector.sql).
-- Structured filters first, then nearest text by meaning. Every row keeps its source document.
-- $1 county_id or NULL, $2 financial_year or NULL, $3 table_name or NULL,
-- $4 query embedding as a vector literal ('[0.1, 0.2, ...]', 384 numbers), $5 row limit (default 10)
SELECT t.id, t.table_name, t.row_id, t.county_id, t.ward_id, t.financial_year, t.chunk,
       t.embedding <=> $4::vector AS distance,
       t.verification_status, t.source_document_id, t.source_page
FROM text_chunk t
WHERE ($1::text IS NULL OR t.county_id = $1::text)
  AND ($2::text IS NULL OR t.financial_year = $2::text)
  AND ($3::text IS NULL OR t.table_name = $3::text)
  AND t.embedding IS NOT NULL
ORDER BY t.embedding <=> $4::vector
LIMIT COALESCE($5::int, 10);
