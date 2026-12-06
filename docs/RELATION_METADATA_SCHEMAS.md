# Relation Metadata

`relations.metadata` (and `pending_extractions.metadata`) is a **free-form JSON string**. The schema does not validate it; each feature that reads it defines its own keys. Always store it as a single `JSON.stringify` result (issue 15 fixed a double-encoding bug).

There is no per-relation-type metadata schema. The earlier design with one schema for each of 20 types was never implemented.

## Keys in use

| Feature | Relation | Keys | Code |
|---|---|---|---|
| Gifts | `WANTS` with `category = 'gift_idea'` | `notes`, `priority` (default `medium`), `priceRange`, `occasion`, `purchased` | `hooks/useGifts.ts` |
| Important dates | `HAS_IMPORTANT_DATE` | precision of a partial date ("2019-06" must not become June 1st) | `lib/utils/dates.ts` (`metadataPrecision`) |
| AI extraction | any | optional type-specific object returned by the model, saved as-is | `hooks/useExtraction.ts`, `hooks/useAIExtraction.ts` |

Gift state is derived: `status: past` means *given*, `metadata.purchased` means *purchased*, otherwise *idea*.

## Rules

- Read with a guard (`r.metadata ? JSON.parse(r.metadata) : {}`) and tolerate unknown keys.
- Do not put anything sensitive in metadata; use the encrypted `secrets` table.
- Prefer a real column when a value is queried or filtered (`status`, `intensity`, `category`, `validFrom`, `validTo`).
- If a new feature needs structured metadata, document its keys in this table.
