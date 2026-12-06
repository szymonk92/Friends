# AI Extraction Strategy

How a story becomes structured data. Source of truth: `friends-mobile/lib/ai/` (`extraction.ts`, `prompts.ts`, `ai-service.ts`, `brain-dump*.ts`) and the hooks `hooks/useExtraction.ts`, `hooks/useAIExtraction.ts`, `hooks/usePendingExtractions.ts`.

## Pipeline

```
story text
  → filter people (names that appear in the story)
  → system prompt + context (people, tagged people, forced-new names, existing relations)
  → provider call (retry on transient errors)
  → parse JSON → { people, relations, conflicts, ambiguousMatches }
  → create new people, bump mention counts
  → per relation: skip exact duplicate │ auto-accept │ queue for review
  → conflicts → queued for review with isConflict = true
```

### Lightweight context
Only people whose full name, first name or last name (longer than 2 characters) occurs in the story are sent (`filterRelevantPeople`). Names and IDs only, not full profiles. This keeps the prompt small and reduces false matches.

### People resolution
| Input in the story | Behaviour |
|---|---|
| Person picked in the UI | "Confirmed present", the model must use that ID |
| `@Name` | Existing person, the `@` is stripped |
| `@+Name` | New person, created on the fly |
| Name the user forced to NEW | Created as new; if the name is taken it becomes `Name (2)` |
| Plain unique name | Matched to the existing person |
| Plain common name with several matches | Returned in `ambiguousMatches`, the user chooses |
| Unknown name | New person |

New people get `addedBy = 'ai_extraction'`, `personType` of `primary`, `mentioned` or `placeholder`, and `potentialDuplicates` when the model suspects a match.

### Providers
`AIServiceConfig.model` is one of `anthropic`, `gemini`, `gemini-2.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-1.5-flash`, `gemini-1.5-pro`, `ollama` (`store/useSettings.ts`). Model IDs live only in `lib/ai/ai-service.ts` (Anthropic: `claude-haiku-4-5-20251001`). API keys are stored with `expo-secure-store`. The system prompt is passed as a real system instruction (Gemini `systemInstruction`, Anthropic `system`). Responses are parsed as plain JSON first, then from a fenced code block.

Errors and retries: see [AI_ERROR_HANDLING.md](AI_ERROR_HANDLING.md).

## Auto-accept thresholds

`shouldAutoAccept` in `extraction.ts`:

| Group | Types | Auto-saved at confidence |
|---|---|---|
| Low stakes | `LIKES`, `DISLIKES`, `DOES`, `HAS`, `CAN`, `WANTS`, `KNOWS` | ≥ 0.85 |
| Sensitive | `IS`, `LIVES_IN`, `DID`, `AVOIDS`, `STRUGGLES_WITH` | ≥ 0.90 |
| Anything else | | always reviewed |

Everything below its threshold goes to `pending_extractions` (`reviewStatus = 'pending'`) and shows up on the review screen (`app/review-extractions.tsx`), where the user approves, edits or rejects it. The prompt tells the model to be conservative: 0.7 to 0.85 for clear facts, 0.5 to 0.7 for implied ones.

Exact duplicates (same subject, type and label, case-insensitive) are skipped silently.

## Conflicts

The model reasons about ingredient and dietary implications (see [CONFLICT_DETECTION.md](CONFLICT_DETECTION.md)). Each conflict is stored as a pending extraction with `isConflict`, `conflictType`, `conflictingRelationId` and a human-readable `conflictDescription`.

## Duplicate people

`calculateDuplicateConfidence(newName, existingPerson)` adds four signals, capped at 1.0: exact name 0.5, nickname 0.4, substring 0.3, same first name 0.2. Merge state is tracked on `people` (`canonicalId`, `mergedFrom`, `status = 'merged'`).

## Brain dump

`lib/ai/brain-dump.ts` is a second path for "dump everything you know about this person" on the person screen. It uses 11 relation types (all except `LIVES_IN`, because residence is the structured `homeLocation` field, and the reserved `HAS_IMPORTANT_DATE`), supports the `assertion` axis, and `brain-dump-diff.ts` compares the result with what is already stored so the user reviews only the differences.

## Cost

`calculateCost` in `ai-service.ts` estimates the USD cost of a call from total tokens (assumes two thirds input, one third output) using a per-model price table (Haiku 4.5 at $1/$5 per million tokens, Gemini Flash Lite at $0.10/$0.40). It is shown in the debug info only. The unused `estimateExtractionCost` helper (stale Claude 3.5 Sonnet prices) was removed.

## Dev tooling

`lib/ai/dev-tools/` holds test corpora and runners for prompt variants (`run-tests.ts`, `run-brain-dump-tests.ts`, `prompt-variants.ts`). They call the real APIs and are not part of `npm run test`.
