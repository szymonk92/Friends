# 35 — Conflict review never resolves the old fact

- **Status:** `todo`
- **Depends on:** 26
- **Priority:** P2 · **Effort:** S

## Goal
"Accept new" replaces the old fact.

## Tasks
- [ ] (R) Relation ids are never sent to the AI, so `conflictingRelationId` is empty and "Accept new" leaves both facts current. Include short ids in the context and validate the returned one.
- [ ] The main add-story flow passes no existing relations and only counts conflicts, so it never queues any.
- [ ] `useEditAndApprovePendingExtraction` does not check the review status, so a double tap inserts twice.

## Out of scope
None.

## Open questions
None.
