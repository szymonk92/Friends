# 29 — User input silently lost

- **Status:** `todo`
- **Depends on:** none
- **Priority:** P1 · **Effort:** S

## Goal
Nothing the user typed or confirmed disappears without an error.

## Tasks
- [ ] `addStory.tsx`: after a failed extraction the story id is kept. Editing the text and pressing Save only goes back without saving the edit; Save + extract analyses the new text but leaves the old text stored. Fix: update the story first when `currentStoryId` is set.
- [ ] `app/modal.tsx`: if the brain-dump partner already exists, `createPerson` throws and all remaining facts and diet chips are dropped with only a log line. Fix: link the existing person, isolate each step, show an alert. Same partner case in `app/person/edit.tsx`.
- [ ] `addStory.tsx` "Add another" keeps the tagged people and forced new names, so the next story is tagged with the wrong people. Reset them.
- [ ] The unsaved-changes dialog only covers Android's hardware back, not the app bar or the iOS swipe.

## Out of scope
None.

## Open questions
None.
