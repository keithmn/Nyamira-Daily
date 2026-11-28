# Drafts for editors

Generated drafts, never published as they are (decision #138). The generated files are not kept in Git.

- `assembly/<year>-W<week>.md`: the weekly county assembly digest, from `node scripts/assembly/watch.mjs` (or `--digest-only` to rebuild it from `src/data/living/assembly.json`). Built from document titles and dates only. An editor reads the documents and writes the text; an Ekegusii version comes from a fluent writer (`TODO(guz-reviewer)`).
- `episodes/<id>/`: a YouTube publishing pack, from `node scripts/publish/episode-pack.mjs data-src/episodes/<id>.json`. Read `caption-check.md` first: it says whether the pack is ready.
