# 26 — AI extraction duplicates facts and people

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** M

> **2026-12-15:** All facts go through `lib/ai/story-extraction.ts` (one transaction). Tests: `story-extraction.sql.test.ts`, `relevant.test.ts`. Tested with Jest, not yet on a phone (issue 40).

## Goal
Extracting a story never writes the same fact or person twice. Items marked (R) were reproduced 2026-12-15 by running the real hooks on in-memory SQLite.

## Tasks
- [x] (R) `hooks/useExtraction.ts` writes people/relations and marks the story processed **before** `app/story/addStory.tsx` checks `ambiguousMatches`; resolving the ambiguity reruns everything, so each fact is saved twice. Fix: return early when there are ambiguous matches, before step 3.
- [x] (R) `filterRelevantPeople` (`lib/ai/extraction.ts`) is a plain substring match: "z Anną" does not match `Anna`, so the AI creates her again as "Anna (2)". Nicknames are ignored too. Fix: include nicknames and match on a name stem, or send all names.
- [x] `useExtractStory` should link a "new" person to an exact existing name unless the user chose NEW; `useExtractRelations` inserts without any name check.
- [x] (R) A person id invented by the AI (`isNew: false`) is trusted: the relation is counted as saved but belongs to nobody. Fix: check ids against the people list.
- [x] `useExtractStory` has no duplicate check; `useExtractRelations` has one. Merge both into one function in `lib/` with SQL tests.
- [x] Validate the AI JSON with Zod (idea from the unmerged February branch): drop unknown relation types, clamp confidence.

## Out of scope
Cleaning up duplicates already stored on devices.

## Open questions
Should a one-off duplicate finder be added?
