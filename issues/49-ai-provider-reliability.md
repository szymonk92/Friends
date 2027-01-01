# 49 — AI calls: stacked retries, no timeouts, wrong labels

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P2 · **Effort:** S

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
An AI call ends in reasonable time, and the UI says what is really used.

## Tasks
- [ ] `lib/ai/ai-service.ts:362`: the SDK retries twice inside the app's own retries: up to 12 requests of 60 s each. Set `maxRetries: 0`.
- [ ] No timeout for Gemini (`:464`) and Ollama (`:423`).
- [ ] `app/story/addStory.tsx:354`: cost is always "$0.02", also for free Ollama.
- [ ] The default model is Anthropic in the store, Gemini in docs and UI text. Pick one.
- [ ] The default Ollama URL `localhost` is the phone itself.
- [ ] `app/story/[id].tsx:358`: extraction is blocked while any other story has pending reviews.
- [ ] `activeSessions` is never cleared and each session is used once; replace it with a plain call.

## Out of scope
New providers.

## Open questions
Which provider should be the default?
