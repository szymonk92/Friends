# 28 — Private data reaches Sentry and the AI provider

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

> **2026-12-15:** Session replay and log capture removed, not made opt-in. Tested with Jest, not yet on a phone (issue 40).

## Goal
`docs/SECURITY.md` says only people named in a story are sent, and does not mention Sentry. Both are wrong.

## Tasks
- [x] (R) `useExtractRelations` sends **every** stored relation of everyone to the AI, including health facts and, as "Unknown", those of deleted people. Fix: only relations of the people relevant to the story.
- [x] `app/_layout.tsx`: `sendDefaultPii: true`, `enableLogs: true` (console capture is on by default) and session replay (10%, 100% on error; text is masked by default). `parseExtractionResponse` logs 200 characters of the AI reply with `console.error`, so story facts reach Sentry. `peopleLogger.warn` logs names. Fix: turn PII off, set `enableAutoConsoleLogs: false`, drop replay or make it opt-in, stop logging content.
- [x] `handleShowPrompt` in `app/story/addStory.tsx` lists deleted people; use `activePeople`.
- [x] Correct `docs/SECURITY.md`.

## Out of scope
None.

## Open questions
Keep session replay at all?
