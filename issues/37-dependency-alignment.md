# 37 — Align dependencies with Expo SDK 58

- **Status:** `in-progress`
- **Depends on:** none
- **Priority:** P3 · **Effort:** S

## Goal
`npx expo-doctor` is clean.

## Tasks
- [x] Packages aligned (`expo install --fix`, `expo-doctor` 20/20, ci green).
- [x] Sentry back to ~8.28.1 (Expo pin). Native build on both phones still to test.
- [ ] `npm audit --omit=dev`: 9 moderate, in build tooling (minimatch/glob). No forced fix.
- [x] `.github/agents/friendz.agent.md` still lists expo-sqlite 16, Drizzle 0.44 and Testing Library.

## Out of scope
None.

## Open questions
Not done on 2026-12-15: it changes native code, no phone was connected, and the Mac had under 3 GB free, too little for a native build.
