# Review queue (local only)

Working folder for the ingestion agent (`scripts/ingest/ingest.py`). Nothing in here is public and, apart from this README and `.gitkeep`, nothing in here is committed.

- `inbox/<doc-id>/<batch>.json`: candidate rows from `ingest.py extract`, waiting for a reviewer.
- `approved/<doc-id>/<batch>.json`: rows a reviewer approved, with `reviewed_by` and `reviewed_on`.
- `rejected/<doc-id>/<batch>.json`: rows a reviewer rejected, with the reason.
- `log.jsonl`: every extract, fix, approval and rejection, including any solo-founder self-review.

Approved rows reach `src/data` only through `ingest.py merge BATCH --write`, and Neon only through `scripts/db/load.mjs`. Steps: `docs/INGEST.md`.
