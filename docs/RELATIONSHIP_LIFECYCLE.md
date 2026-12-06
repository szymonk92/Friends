# Relationship & Person Lifecycle

What happens when a link ends, a person drifts away or dies. The **schema** supports a full lifecycle; the **UI** implements only a small part. This page separates the two so nobody assumes a feature exists.

Sources: `friends-mobile/lib/db/schema.ts` (`people`, `connections`, `relationship_history`), `app/person/edit.tsx`, `app/person/connection-form.tsx`, `hooks/usePeople.ts`.

## Connection lifecycle

| Field | Values |
|---|---|
| `status` | `active`, `inactive`, `ended`, `complicated` |
| `endDate` | when it ended |
| `endReason` | `divorce`, `breakup`, `falling_out`, `death`, `lost_touch`, `other` |
| `startDate` | when it began |

**Implemented**
- The connection form has a status picker (`CONNECTION_STATUSES`). `describeConnection` shows non-active status next to the label ("friend • inactive").
- Brain dump: when the user says the partner changed, the old partner link is set to `ended` with `endDate = now` and `endReason = 'breakup'` (`app/person/edit.tsx`), and a new partner and link are created.
- Deleting a person soft-deletes all their connections.

**Not implemented**
- A dedicated "Mark relationship as ended" flow asking for reason and date.
- Writing to `relationship_history`; the table exists but no code inserts into it.
- Reactivating an ended link as its own action (edit the status in the form instead).
- Event or party planning that avoids seating ex-partners together. The party planner reads only `LIKES` / `DISLIKES`.

## Person lifecycle

| Field | Values |
|---|---|
| `status` | `active`, `archived`, `deceased`, `placeholder`, `merged`, `expected` |
| `archiveReason` | `no_longer_in_touch`, `moved_away`, `deceased`, `breakup`, `other` |
| `archivedAt`, `dateOfDeath`, `hideFromActiveViews` | timestamps and a privacy flag |

**Implemented**
- `merged` is a tombstone excluded everywhere by `activePeople(userId)`.
- Soft delete (`deletedAt`) with cleanup of connections, contact events, reminders and pending extractions.
- The columns above are exported and imported (`hooks/useDataExport.ts`).

**Not implemented (columns only)**
- Archiving a person from the UI, the archived-people list, memorial mode for `deceased`, hiding via `hideFromActiveViews`.
- Note that `activePeople` does **not** filter `archived` or `deceased`; if archiving is built, decide there whether those people stay in lists.

## Three levels of removal, as designed

1. **Archive / end**: keep everything, drop from active views. *(schema only)*
2. **Soft delete**: `deletedAt`, hidden everywhere, data still in the database. *(implemented)*
3. **Permanent erase**: remove rows and files for GDPR-style requests. *(not implemented; there is no restore or purge UI either)*

## If you build the rest

- Reuse `status`/`endReason` rather than adding fields.
- Write a `relationship_history` row inside the same transaction as the change.
- Filter `archived` and `deceased` in `activePeople` or add a sibling predicate in `lib/db/filters.ts`, so every screen agrees.
- Keep reminders and birthday notifications off for `deceased` (see issue 11 for how notifications are rescheduled).
