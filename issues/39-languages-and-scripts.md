# 39 — Full support for other languages and scripts

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P1 · **Effort:** L

## Goal
Names and notes work the same in Polish, German and Japanese now, and in Hebrew and Chinese later.

Done 2026-12-15 (`lib/utils/text.ts`, tests for Polish, German, Japanese, Chinese, Hebrew): duplicate-name check, search in the main lists, @mention suggestions, contact matching, finding people in a story, minimum lengths (a one-character name or a short Chinese story is accepted), CSV opens correctly in Excel.

## Tasks
- [x] (2026-12-17, `extractMentions(text, known)`, test added) `@田中さんと…`: a mention ends at a space, so in Japanese and Chinese it swallows the rest of the sentence. Match against known names instead (`lib/utils/mentions.ts`).
- [x] (2026-12-18) Japanese: 田中 / たなか / タナカ. No new field: the nickname doubles as the reading (placeholder says so); `foldText` turns katakana into hiragana, so タナカ finds たなか. Sorting by reading is not done.
- [x] (2026-12-18) `lib/people/relevant.ts`: German -s endings and Hebrew prefixes already worked; added Müller/Mueller (ä/ö/ü ↔ ae/oe/ue) and more tests. German names are barely declined, so nothing else is needed.
- [ ] Right-to-left layout for Hebrew: about 44 left/right styles in `app/` and `components/` need start/end, icons need mirroring, and mixed-direction names need checking.
- [ ] Fonts: InstrumentSans and Space Grotesk may lack Japanese, Chinese and Hebrew letters; check the system fallback on both phones, including bold.
- [x] German (`de.json`, "du" form, picker entry "Deutsch", plural rules, parity test for pl and de). **Machine-written: have a German speaker read it.**
- [x] (2026-12-18) Japanese (`ja.json`, polite form, picker entry 日本語, single plural form). **Machine-written: have a Japanese speaker read it.** Not checked: hardcoded English strings that never went through keys.
- [x] (2026-12-18) `LANGUAGE_RULES` in `lib/ai/prompts.ts` (used by both extraction prompts and the brain-dump prompt): free text in the story's language, enums in English, names in base form, languages returned by English name. Prompt text is tested; **real model output in Polish/German/Japanese is not checked yet.**
- [x] Places (`hooks/usePeople.ts`), shared interests, relationship comparison, contradiction check and connection form now use `foldText`/`sameText`. `LanguagesEditor`, location input, tags, brain-dump diff and important-date names (`lib/utils/dateKeywords.ts`: German, Japanese, Chinese, Hebrew words too) done 2026-12-18.

## Out of scope
Machine translation of the user's notes.

## Open questions
Order after German: Japanese, Hebrew or Chinese?
