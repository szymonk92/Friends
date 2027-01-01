# 43 — Brain dump and AI links change the wrong data

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
Accepting an AI suggestion changes only what the user accepted.

## Tasks
- [x] `components/person/BrainDumpSection.tsx:212`: chips drop MATCH items, but `apply()` looks up `diff.attributes[i]` by chip index. After one MATCH, accepting "programmer in Java" retires the unrelated fact "studied chemistry" and keeps "programmer in PHP". Reproduced with the real `diffBrainDump`. Keep the existing relation id on the chip.
- [x] Same place: an accepted CONFLICT never retires the old fact, so LIKES and DISLIKES are both current.
- [x] `lib/social/socialLinks.ts:165`: one invalid link (unknown platform, or URL without `https://`) makes the whole list parse as empty. All links vanish from the profile, and the next save of the edit form writes the empty list. Reproduced. Validate per link, and validate before saving.
- [x] `lib/social/socialLinks.ts:28`: accept only http/https URLs (`javascript:` currently passes).
- [x] `lib/people/dedupeFacts.ts:7`: the key ignores `category`, so "Tidy up facts" can remove a gift idea in favour of a plain WANTS. It also runs without a confirmation.
- [x] One test per fixed rule.

## Out of scope
New brain-dump features.

## Open questions
None.
