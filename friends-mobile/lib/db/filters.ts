import { and, eq, isNull, ne } from 'drizzle-orm';
import { people } from './schema';

/**
 * The standard "real person" predicate: owned by this user, not soft-deleted, not a
 * merge tombstone. **Includes archived people**, because they still exist: name checks,
 * AI extraction (a story may mention someone you archived), export and the archive
 * screen itself must see them. Compose with `and(...)` for extra constraints,
 * e.g. `and(activePeople(userId), eq(people.personType, 'primary'))`.
 */
export const activePeople = (userId: string) =>
  and(eq(people.userId, userId), isNull(people.deletedAt), ne(people.status, 'merged'));

/**
 * People shown in the everyday app: lists, search, the graph, party planning, birthday
 * reminders. Same as `activePeople` minus anyone moved to the archive.
 */
export const visiblePeople = (userId: string) =>
  and(activePeople(userId), ne(people.status, 'archived'));

/** Only the archive: people moved there and not deleted since. */
export const archivedPeople = (userId: string) =>
  and(activePeople(userId), eq(people.status, 'archived'));
