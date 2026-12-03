-- Whether vector search has anything to search: 1 when text_chunk holds at least one embedded row, else 0.
-- Fails with "relation does not exist" when the optional pgvector migration was never applied; callers treat
-- that as 0 and skip vector search. No parameters.
SELECT count(*)::int AS ready FROM (SELECT 1 FROM text_chunk WHERE embedding IS NOT NULL LIMIT 1) x;
