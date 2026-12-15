# 35 — Conflict review never resolves the old fact

- **Status:** `done`
- **Depends on:** 26
- **Priority:** P2 · **Effort:** S

> **2026-12-15:** The model gets short refs (r1, r2…) that are mapped back to real ids. Tested with Jest, not yet on a phone (issue 40).

## Goal
"Accept new" replaces the old fact.

## Tasks
- [x] (R) Relation ids are never sent to the AI, so `conflictingRelationId` is empty and "Accept new" leaves both facts current. Include short ids in the context and validate the returned one.
- [x] The main add-story flow passes no existing relations and only counts conflicts, so it never queues any.
- [x] `useEditAndApprovePendingExtraction` does not check the review status, so a double tap inserts twice.

## Out of scope
None.

## Open questions
None.
