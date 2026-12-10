# Recipe imports

Raw recipe exports waiting to be merged into `src/recipes/catalog.json`. Nothing here is read by the app.

## mancare-2026-12-10.json

291 entries from Radu's Instagram saved collection "Mâncare" (124 posts) and the YouTube
playlist "Cooking" (167 videos), built on his PC in `~/Claude Code/mancare/` (SQLite `recipes.db`).

- 38 entries are already in the catalog (`catalog_id` is set; matched by video URL).
- 192 more are cookable (`kind = "recipe"`), 17 partial, 10 with no recipe; the rest are tips, ideas,
  reviews, drinks or non-cooking videos.
- `ingredients` and `method` are plain text (one line per item/step), in the original language.
  Converting to the catalog's structured `ingredients` (qty/unit/item) and adding `macros` is still to do.
  Only some entries state macros (`kcal`, `protein_g`).
- Text sources: captions, YouTube descriptions, carousel slides, audio transcripts (whisper) or YouTube
  subtitles, author comments, and three creators' websites (see `recipe_source` and `notes`).

`mancare-incomplete.md` lists the 27 entries still missing a full recipe, with links.

## Status (2026-12-10)

Converted and added to `src/recipes/catalog.json`: 178 recipes (collection and status `saved`),
following `CONVERSION-SPEC.md`. Left out: the 38 already in the catalog, 11 held back because they
can't be cooked from what's given yet and 2 duplicates (both listed in `held-during-conversion.md`),
plus everything not marked `recipe`. Names stay in the original language; caption-style titles got a
plain dish name. `macrosBy` is `stated`, `partly-stated` (creator's kcal/protein kept, the rest
estimated) or `claude-estimate`; `stepsBy` is `source` or `video` (written from the voice-over).
Recipes whose source gives few or no amounts carry the tag `no-amounts`.

