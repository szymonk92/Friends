# Relationship & Person Lifecycle

What happens when a link ends, a person drifts away or dies. The **schema** supports a full lifecycle; the **UI** implements archive and restore, soft delete, and ending a partner link through brain dump. This page separates the two so nobody assumes a feature exists.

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
| `archiveReason` | `no_longer_in_touch`, `moved_away`, `breakup`, `deceased`, `other` |
| `archivedAt`, `dateOfDeath`, `hideFromActiveViews` | timestamps and a privacy flag |

### Archive (implemented)

Moves someone out of the everyday app without deleting anything. Code: `lib/people/archive.ts`; hooks `useArchivePerson`, `useUnarchivePerson`, `useArchivedPeople` in `hooks/usePeople.ts`; screen `app/archive.tsx`.

- **Archive:** profile menu, "Move to archive", then pick a reason (`ARCHIVE_REASONS`). Sets `status = 'archived'`, `archiveReason`, `archivedAt`. Not allowed for the "Me" person, deleted or merged people, or someone already archived.
- **Restore:** from the archive screen (More options, then Archive) or from the person's profile (banner or menu). Sets `status = 'active'` and clears the reason and date.
- **Hidden while archived** (`visiblePeople` in `lib/db/filters.ts`): people lists and search, the network graph, party planner guests, shared interests, tags, birthday reminders, and connections that touch the person (they come back on restore).
- **Still seen while archived** (`activePeople`): name uniqueness (so a restore can never collide), AI extraction (a story that mentions them links to the right person instead of creating a duplicate), @mention autocomplete, export, and the archive screen. An archived profile opens normally and shows a banner.
- Nothing attached to the person is changed: connections, relations, stories and photos stay as they were.
- "Passed away" is an archive reason, not a separate status; `status = 'deceased'` and a memorial mode are not built.

### Other person lifecycle

- `merged` is a tombstone excluded everywhere by `activePeople(userId)`.
- Soft delete (`deletedAt`) retires connections, contact events, reminders and pending extractions (`lib/people/delete.ts`).
- The columns above are exported and imported (`hooks/useDataExport.ts`).

**Not implemented:** memorial mode, `hideFromActiveViews`, a "mark relationship as ended" flow, writing to `relationship_history`.

## Three levels of removal

1. **Archive** (implemented): keep everything, hide from everyday views, restorable.
2. **Soft delete** (implemented): `deletedAt`, hidden everywhere, data still in the database, no restore UI.
3. **Permanent erase**: remove rows and files for GDPR-style requests. *(not implemented)*

## If you build the rest

- Reuse `status`/`endReason` rather than adding fields.
- Write a `relationship_history` row inside the same transaction as the change.
- Use `visiblePeople` / `archivedPeople` from `lib/db/filters.ts` so every screen agrees about who is hidden.
- Keep reminders and birthday notifications off for `deceased` (see issue 11 for how notifications are rescheduled).
