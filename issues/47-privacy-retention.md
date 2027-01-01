# 47 — Privacy: deleted data stays, AI payloads kept, logs hold user data

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P2 · **Effort:** M

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
Data the user deletes is gone, and private text is not copied where nobody expects it.

## Tasks
- [ ] `lib/ai/story-extraction.ts:276`: every processed story keeps the full prompt and raw response, including facts about other people. It goes into the JSON backup and survives deleting those people. Store only what `lib/graph/suggestions.ts` needs (`people`), and strip old rows.
- [x] Deleting a person says "cannot be undone", but only sets a flag; name, phone, email, notes and photo files stay forever. Really delete, or clear the personal fields and photo files.
- [x] `hooks/useDataExport.ts`: plaintext exports stay in `cache/exports`. Delete old ones at the next export or app start.
- [x] Failed queries throw `DrizzleQueryError`, whose message contains all values (notes, phone). `devLogger.error` can write it to the log file, and an uncaught one can reach Sentry. Strip `params:` in both (`app/_layout.tsx:25` has no `beforeSend`).
- [ ] No notice in story extraction that text and facts go to the AI provider. The brain dump has one, but it says "Google Gemini" when Ollama is selected (`components/person/BrainDumpSection.tsx:276`).
- [x] `app/menu.tsx:191`: developer tools ("Clear all data", seed, playground) are open in release builds, also via `friendz://dev`. Gate with `__DEV__`. Same for the AI debug view.

Left (AI only, off in the first release): stored prompts/responses on stories, notice wording. Deleted people are not recoverable; rows deleted before this change are not scrubbed.

## Out of scope
Encrypting the database.

## Open questions
Should a deleted person be recoverable for some days before the real delete?
