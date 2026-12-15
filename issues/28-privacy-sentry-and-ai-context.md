# 28 — Private data reaches Sentry and the AI provider

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

## Goal
`docs/SECURITY.md` says only people named in a story are sent, and does not mention Sentry. Both are wrong.

## Tasks
- [ ] (R) `useExtractRelations` sends **every** stored relation of everyone to the AI, including health facts and, as "Unknown", those of deleted people. Fix: only relations of the people relevant to the story.
- [ ] `app/_layout.tsx`: `sendDefaultPii: true`, `enableLogs: true` (console capture is on by default) and session replay (10%, 100% on error; text is masked by default). `parseExtractionResponse` logs 200 characters of the AI reply with `console.error`, so story facts reach Sentry. `peopleLogger.warn` logs names. Fix: turn PII off, set `enableAutoConsoleLogs: false`, drop replay or make it opt-in, stop logging content.
- [ ] `handleShowPrompt` in `app/story/addStory.tsx` lists deleted people; use `activePeople`.
- [ ] Correct `docs/SECURITY.md`.

## Out of scope
None.

## Open questions
Keep session replay at all?
