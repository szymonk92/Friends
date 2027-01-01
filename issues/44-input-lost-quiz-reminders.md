# 44 — Input silently lost: dates, food quiz, reminders

- **Status:** `done`
- **Depends on:** none
- **Priority:** P1 · **Effort:** M

From the audit of 2026-12-24. Paths are relative to `friends-mobile/`.

## Goal
The app never drops what the user typed or asked for without saying so.

## Tasks
- [x] `components/person/PersonForm.tsx:239`: birthday and met date are free text and are not validated. `15.06.1990` saves as no date, and on edit wipes the existing birthday; `1990/06/15` saves as the year 1990. Reproduced. Reject bad input, or reuse `FlexibleDatePicker`.
- [x] `app/party-planner.tsx:211`: an invalid party date silently becomes today.
- [x] `app/food-quiz.tsx:205`: the question list shrinks after each saved answer and the index also advances. Simulated with 8 questions: asks 0, 2, 4, 6, then sticks on an empty card and never completes. Freeze the list at start.
- [x] `app/food-quiz.tsx:194`: a failed save is only logged and the quiz moves on.
- [x] `hooks/useReminders.ts:46`: with permission denied or a scheduling error, the row is still saved and nothing is shown. There is also no success message and no screen that lists or cancels reminders.
- [x] `app/person/edit.tsx:43`: a person without a relationship type becomes `friend` on any edit.
- [x] `app/person/edit.tsx`, `app/modal.tsx`, `app/person/note.tsx`: no warning when leaving with unsaved changes (only `app/story/addStory.tsx` has one).
- [x] `components/person/PersonQuickActions.tsx:74`: the dialog closes before saving, so the note is lost on failure.
- [x] `lib/utils/confirm.ts:44`: `void onConfirm()` hides errors; callers without try/catch (delete person, date, photo, event) fail silently. Catch once here and show an error.
- [x] `hooks/useContactsImport.ts:191`: birthdays without a year are dropped without a message.

## Out of scope
Drafts and autosave.

## Open questions
None.
