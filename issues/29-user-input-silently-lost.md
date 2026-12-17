# 29 — User input silently lost

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

> **2026-12-15:** Also found and fixed: a brain-dump partner was saved as *your* partner. Tested with Jest, not yet on a phone (issue 40).

## Goal
Nothing the user typed or confirmed disappears without an error.

## Tasks
- [x] `addStory.tsx`: after a failed extraction the story id is kept. Editing the text and pressing Save only goes back without saving the edit; Save + extract analyses the new text but leaves the old text stored. Fix: update the story first when `currentStoryId` is set.
- [x] `app/modal.tsx`: if the brain-dump partner already exists, `createPerson` throws and all remaining facts and diet chips are dropped with only a log line. Fix: link the existing person, isolate each step, show an alert. Same partner case in `app/person/edit.tsx`.
- [x] `addStory.tsx` "Add another" keeps the tagged people and forced new names, so the next story is tagged with the wrong people. Reset them.
- [x] The unsaved-changes dialog only covers Android's hardware back, not the app bar or the iOS swipe.

## Out of scope
None.

## Open questions
None.
