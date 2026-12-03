# The Ekegusii dictionary pages

`/gusii/language/dictionary/` lists checked Ekegusii words A to Z, with a search box that works in the browser. Each
word has its own page at `/gusii/language/dictionary/<id>/` (the id looks like `guz-lex-000001`): the headword large,
the meanings, kind of word, singular and plural, dialect, examples, how it was checked, the spelling status, the
credit, the licence line and a "suggest a correction" link to the corrections form.

The pages read only `src/data/dictionary.json`. That file is made on the owner's laptop by the AI repo
(`gusii-ai seed publish-dictionary`, its docs/DICTIONARY.md), which publishes an entry only when it is the
contributor's own writing, approved by a second fluent speaker, covered by the contributor's consent to dictionary
publication, not Knowledge Council material without the Council's approval, and free of personal data. The site checks
the file again (`src/lib/dictionary.js`): unknown fields, personal data, contributor codes, a wrong licence line or a
wrong verification label stop the import and fail `npm test`.

While the file has no entries the index shows "Coming soon: the first words are being checked" and no word pages are
built. The menu is unchanged; the page sits under Gusii, Language (the language page links to it) and in search.

## Owner steps (laptop)

1. In the AI repo, with `GUSII_DATA_ROOT` set and the settings file in place (`dictionary/publish.json`, see its
   docs/DICTIONARY.md):

   ```
   gusii-ai seed publish-dictionary --dry-run
   gusii-ai seed publish-dictionary --out C:\Users\<you>\gusii-dictionary\dictionary.json
   ```

   The first line shows counts only. The second writes the file outside both repositories.
2. In this repo, check the file, then copy it in:

   ```
   node scripts/knowledge/import-dictionary.mjs C:\Users\<you>\gusii-dictionary\dictionary.json
   node scripts/knowledge/import-dictionary.mjs C:\Users\<you>\gusii-dictionary\dictionary.json --write
   ```

   Without `--write` nothing changes. A file that fails the check is refused whole.
3. Run `npm test`.
4. Read two or three word pages in `npm run dev` if you like, then commit `src/data/dictionary.json` and push.

## Rules for this page

- Never machine-translate Ekegusii, and never type Ekegusii into the page or the data by hand: every word comes
  through the AI repo's review.
- Spellings read "to confirm" until the partner linguists sign off the spelling rules.
- A person's name appears only as the display credit they chose, and only if they said yes to credit; otherwise the
  credit reads "Gusii Daily contributors".
- When someone withdraws, run the steps again: their words leave the file and the pages at the next deploy.
