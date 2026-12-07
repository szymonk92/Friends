import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { people, type Person } from '@/lib/db/schema';
import { archivedPeople, activePeople } from '@/lib/db/filters';

/** Why someone left the everyday lists. Matches `people.archive_reason`. */
export const ARCHIVE_REASONS = [
  'no_longer_in_touch',
  'moved_away',
  'breakup',
  'deceased',
  'other',
] as const;
export type ArchiveReason = (typeof ARCHIVE_REASONS)[number];

export class ArchiveError extends Error {
  constructor(
    public code: 'not_found' | 'is_self' | 'already_archived' | 'not_archived',
    message: string
  ) {
    super(message);
    this.name = 'ArchiveError';
  }
}

async function loadPerson(userId: string, personId: string): Promise<Person | undefined> {
  const [row] = await db
    .select()
    .from(people)
    .where(and(activePeople(userId), eq(people.id, personId)))
    .limit(1);
  return row as Person | undefined;
}

/**
 * Move a person to the archive. Nothing is deleted: connections, relations, stories and
 * photos stay, they just stop showing in the everyday lists until the person is restored.
 */
export async function archivePerson(
  userId: string,
  personId: string,
  reason: ArchiveReason,
  now: Date = new Date()
): Promise<Person> {
  const person = await loadPerson(userId, personId);
  if (!person) throw new ArchiveError('not_found', 'Person not found');
  if (person.personType === 'self') throw new ArchiveError('is_self', 'Cannot archive yourself');
  if (person.status === 'archived') {
    throw new ArchiveError('already_archived', 'Person is already archived');
  }
  const [updated] = (await db
    .update(people)
    .set({ status: 'archived', archiveReason: reason, archivedAt: now, updatedAt: now })
    .where(and(eq(people.id, personId), eq(people.userId, userId)))
    .returning()) as Person[];
  return updated;
}

/** Bring a person back to the everyday lists. Clears the reason and the archive date. */
export async function unarchivePerson(
  userId: string,
  personId: string,
  now: Date = new Date()
): Promise<Person> {
  const person = await loadPerson(userId, personId);
  if (!person) throw new ArchiveError('not_found', 'Person not found');
  if (person.status !== 'archived') {
    throw new ArchiveError('not_archived', 'Person is not archived');
  }
  const [updated] = (await db
    .update(people)
    .set({ status: 'active', archiveReason: null, archivedAt: null, updatedAt: now })
    .where(and(eq(people.id, personId), eq(people.userId, userId)))
    .returning()) as Person[];
  return updated;
}

/** Archived people, most recently archived first. */
export async function listArchivedPeople(userId: string): Promise<Person[]> {
  return (await db
    .select()
    .from(people)
    .where(archivedPeople(userId))
    .orderBy(sql`${people.archivedAt} DESC`, people.name)) as Person[];
}

export async function countArchivedPeople(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(people)
    .where(archivedPeople(userId));
  return Number(row?.n ?? 0);
}
