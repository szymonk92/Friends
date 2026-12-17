# Conflict Detection

Three layers catch contradictory facts about a person. Only the first two exist in code; there is no food database or rule engine. (An earlier design with `food-knowledge.ts`, `conflict-detection.ts` and `conflict-resolution.ts` was never built.)

| Layer | Where | Catches | Needs network |
|---|---|---|---|
| 1. Direct contradiction on manual entry | `findDirectContradiction` in `lib/constants/relations.ts`, called from `hooks/useRelations.ts` | `LIKES` x vs current `DISLIKES` / `AVOIDS` x (and the reverse) | no |
| 2. Brain-dump diff | `lib/ai/brain-dump-diff.ts` | A proposed fact that is opposite to a stored one: class `CONFLICT` (others: `NEW`, `MATCH`, `UPDATE`) | no (the diff itself), the proposals come from the AI |
| 3. AI reasoning during story extraction | extraction prompt in `lib/ai/prompts.ts` | Ingredient and dietary implications | yes |

Past relations (`status: past`) never conflict: "used to like X, now dislikes X" is a status change, not a contradiction.

## Layer 3: what the model is asked to do

The prompt gives the model the person's existing relations and tells it to look for:

1. **Direct contradictions**: `LIKES ice cream` vs `DISLIKES ice cream`; `IS vegan` vs `IS meat-eater`.
2. **Ingredient conflicts**: `AVOIDS potatoes` vs `LIKES fries`; `AVOIDS dairy` vs `LIKES ice cream`; `AVOIDS peanuts` vs `LIKES peanut butter`.
3. **Dietary implications**: vegan vs cheese, eggs; vegetarian vs fish, bacon; lactose intolerant vs milk; kosher/halal vs pork.
4. **Derivatives**: potato → fries, chips; dairy → milk, cheese, butter, cream; pork → bacon, ham; wheat → bread, pasta, beer; nuts → peanut butter, Nutella.

Output is a `conflicts[]` array. Each item has a `type` (`ingredient_conflict`, `dietary_conflict`, `direct_contradiction`, `logical_implication`), a description, the model's reasoning and the new relation. For ambiguous cases ("vegan" vs "pizza") the model should flag a *potential* conflict.

The model can be wrong or miss one. That is why conflicts are always shown to the user rather than resolved silently.

## What happens to a detected conflict

`lib/ai/story-extraction.ts` stores each conflict as a `pending_extractions` row:

```
isConflict = true
conflictType, conflictDescription   ← from the model
conflictingRelationId               ← existing relation, if the model gave an id
```

`app/review-extractions.tsx` shows these as warning cards with three actions:
- **Accept new**: save the new relation (`useAcceptNewConflict`); the conflicting old one gets `status: past` and `validTo: now`
- **Accept both**: keep both (`useAcceptBothConflict`)
- **Reject**: drop the new one

A normal (non-conflict) pending item is only approve / edit / reject.

## Known limits

- Ingredient reasoning exists only in the AI path. Manual entry and the brain-dump diff do not know that fries contain potatoes.
- `AVOIDS`-vs-`LIKES` is checked by exact label match (case-insensitive), so "Peanuts" vs "peanut butter" is not caught locally.
- Conflicts are per person; nothing compares people to each other. The party planner (`app/party-planner.tsx`) only reads `LIKES` and `DISLIKES`; it does not cross-check `AVOIDS` or conflicts.
