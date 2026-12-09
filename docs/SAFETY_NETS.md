# Safety nets: the automated checks

Small, free, offline checks that stop common mistakes. Each runs locally and in `.github/workflows/quality.yml`.

## Secrets scan

`node scripts/check-secrets.mjs` (also `npm run check:secrets`) scans every tracked file for high-signal secret shapes: Postgres URLs with a password, `API_KEY`, `TOKEN`, `SECRET` and `PASSWORD` assignments with long values, private key headers, AWS, Google, Cloudflare, Neon, Kaggle, Resend, Hugging Face, GitHub and Slack token shapes, and tracked `.env*` files, `.dev.vars` or `kaggle.json`. It prints the file, line and pattern name only, never the value, so its output is safe to paste anywhere.

- Placeholders are ignored: `.invalid` hosts, `example` values, `<angle>` and `${VAR}` references, and Postgres passwords shorter than six characters (test values such as `u:p`). Anything else documented goes in `scripts/secrets-allowlist.txt` with a comment.
- `--staged` checks only staged files (for a pre-commit hook); `FILE ...` checks named files.
- `--history` scans the added lines of `git log -p --all` within a time limit (default 120 seconds, `--seconds N`) and reports counts and locations only. Run it before making a repository public. A hit in history means the secret must be rotated at the provider; rewriting history alone is not enough.
- It runs as part of `npm test` (`scripts/check-secrets.test.js`) and as its own step in `quality.yml`.
- The workflows use no secrets except the deploy hook in `daily-rebuild.yml`.

## Dist size guard

`npm run check:dist` (after `npm run build`) counts files and bytes in `dist/` against Cloudflare Pages' limits: 20,000 files per deployment and 25 MiB per file. It warns at 18,000 files, fails at 19,500 files or when any file is over 24 MiB, and reports the biggest directories and how many files are redirect stubs (tiny meta-refresh pages, each of which counts as a file). If it warns, look at the redirect stub count first: old addresses that are redirected one by one each cost a file, while a family can be one pattern rule (see `scripts/redirect-rules.js` and decision 146).

## npm audit

`quality.yml` keeps the blocking `npm audit` and adds `npm audit --omit=dev`, a production-only report that never blocks. There is no automated dependency update bot on purpose.

## Decisions log split

`docs/DECISIONS.md` is an index; each decision is a record in `docs/decisions/NNN-title.md`. `scripts/split-decisions.mjs --check` re-joins the records and verifies them against the SHA-256 of the original table in `docs/decisions/_manifest.json`; `scripts/split-decisions.test.js` runs the same check. New decisions get the next number above the highest existing one, a new record file, and a row in the index; they are not part of the hash.

## Docs index

`docs/INDEX.md` lists every doc with purpose, owner role and status. `scripts/docs-index.test.js` fails if a doc is missing from it.
