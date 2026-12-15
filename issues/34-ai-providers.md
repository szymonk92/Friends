# 34 — AI providers: retired models, Ollama, errors

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P2 · **Effort:** M

## Goal
Every selectable model works and failures are readable.

## Tasks
- [ ] `gemini-3.1-flash-lite` maps to `…-preview`, reported as shut down 2026-05-25; Gemini 1.5 is also still offered. Check https://ai.google.dev/gemini-api/docs/deprecations and remove or remap.
- [ ] Ollama key, URL and model load only in `app/settings.tsx`, so after a restart Ollama looks unconfigured. Load them in `app/_layout.tsx`.
- [ ] `BrainDumpSection.tsx` asks for a Gemini key when Ollama is selected; use `getActiveApiKey()`.
- [ ] Story extraction (`callAISession`) has no retry and no friendly errors; only `callAI` does. Share the wrapper.
- [ ] `classifyError` reports every message containing `400` as a bad API key. Use the HTTP status.
- [ ] Claude replies cut off at `max_tokens: 4000` surface as "invalid JSON"; check `stop_reason`.
- [ ] AI error texts are hardcoded English.
- [ ] `@google/generative-ai` is the old SDK; plan a move to `@google/genai`.

## Out of scope
On-device Gemma (stash@{0}, 2026-10-05).

## Open questions
Still want the Gemma stash?
