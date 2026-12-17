# 42 — AI follow-ups

- **Status:** `todo`
- **Depends on:** 26, 34
- **Priority:** P3 · **Effort:** M

## Goal
Improvements left over from the audit.

## Tasks
- [ ] Move from `@google/generative-ai` (old SDK) to `@google/genai`.
- [ ] Extract again after editing a story: today a processed story can't be processed again, so corrections never reach the facts.
- [ ] Clean up duplicates that the old extraction already saved on phones.
- [ ] Delete or move the unused session analytics in `lib/ai/ai-service.ts`.

## Out of scope
On-device Gemma (stash@{0}).

## Open questions
Still want the Gemma stash?
