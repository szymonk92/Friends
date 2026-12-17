# 39 — Full support for other languages and scripts

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P1 · **Effort:** L

## Goal
Names and notes work the same in Polish, German and Japanese now, and in Hebrew and Chinese later.

Done 2026-12-15 (`lib/utils/text.ts`, tests for Polish, German, Japanese, Chinese, Hebrew): duplicate-name check, search in the main lists, @mention suggestions, contact matching, finding people in a story, minimum lengths (a one-character name or a short Chinese story is accepted), CSV opens correctly in Excel.

## Tasks
- [x] (2026-12-17, `extractMentions(text, known)`, test added) `@田中さんと…`: a mention ends at a space, so in Japanese and Chinese it swallows the rest of the sentence. Match against known names instead (`lib/utils/mentions.ts`).
- [ ] Japanese: 田中 / たなか / タナカ are one person. Add a reading (furigana) field, or use the nickname.
- [ ] German and other case endings beyond -s, and Hebrew prefixes plus vowel points, in `lib/people/relevant.ts`; add real examples as tests.
- [ ] Right-to-left layout for Hebrew: about 44 left/right styles in `app/` and `components/` need start/end, icons need mirroring, and mixed-direction names need checking.
- [ ] Fonts: InstrumentSans and Space Grotesk may lack Japanese, Chinese and Hebrew letters; check the system fallback on both phones, including bold.
- [ ] App translations: only `en.json` and `pl.json` exist. Add German, then Japanese; move remaining hardcoded English strings to keys first.
- [ ] Prompts ask in English; check that facts come back in the story's language, and that the app's own labels (diets) still match.
- [x] Places (`hooks/usePeople.ts`), shared interests, relationship comparison, contradiction check and connection form now use `foldText`/`sameText`. Still open: `LanguagesEditor.tsx`, important dates.

## Out of scope
Machine translation of the user's notes.

## Open questions
Order after German: Japanese, Hebrew or Chinese?
