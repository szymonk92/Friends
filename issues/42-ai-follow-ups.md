# 42 — AI follow-ups

- **Status:** `in-progress`
- **Depends on:** 26, 34
- **Priority:** P3 · **Effort:** M

## Goal
Improvements left over from the audit.

## Tasks
- [x] (2026-12-17; bundles for iOS+Android build, **needs one Gemini extraction on a phone**) Move from `@google/generative-ai` (old SDK) to `@google/genai`.
- [x] (2026-12-18) "Extract again" on a processed story (`redo` in `extractStory`): known facts are skipped, no extra mention count, rejected items stay rejected. Facts that are no longer in the text are NOT removed (relations don't record their story).
- [x] (2026-12-18) Menu → "Tidy up facts" (`lib/people/dedupeFacts.ts`): keeps the oldest copy, others go to the trash (`deletedAt`). Not run on a real phone's data yet.
- [x] Deleted the unused session analytics in `lib/ai/ai-service.ts`.

## Out of scope
On-device Gemma. Kept on branch `archive/gemma-local` (old October code, `expo-ai-kit`); not planned.

## Open questions
None. Decided 2026-12-18: no Gemma. Ollama covers "local and free"; Gemma is Android arm64 only, a large download, weaker extraction.
