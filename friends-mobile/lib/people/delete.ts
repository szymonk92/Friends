import { and, eq, isNull, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  connections,
  contactEvents,
  pendingExtractions,
  people,
  reminders,
} from '@/lib/db/schema';

/**
 * Soft-delete a person and retire everything that hangs off them. SQLite foreign-key
 * cascades never fire (soft delete, and `PRAGMA foreign_keys` is off), so each dependent
 * table is handled here. Returns the scheduled-notification ids the caller must cancel.
 */
export async function softDeletePerson(personId: string, now: Date = new Date()): Promise<string[]> {
  const personReminders = await db
    .select({ notificationId: reminders.notificationId })
    .from(reminders)
    .where(and(eq(reminders.personId, personId), isNull(reminders.deletedAt)));
  const notificationIds = personReminders
    .map((r) => r.notificationId)
    .filter((id): id is string => !!id);

  await db
    .update(reminders)
    .set({ deletedAt: now, status: 'cancelled' })
    .where(and(eq(reminders.personId, personId), isNull(reminders.deletedAt)));
  await db
    .update(connections)
    .set({ deletedAt: now })
    .where(
      and(
        or(eq(connections.person1Id, personId), eq(connections.person2Id, personId)),
        isNull(connections.deletedAt)
      )
    );
  await db
    .update(contactEvents)
    .set({ deletedAt: now })
    .where(and(eq(contactEvents.personId, personId), isNull(contactEvents.deletedAt)));
  await db
    .update(pendingExtractions)
    .set({ reviewStatus: 'rejected', reviewedAt: now })
    .where(
      and(eq(pendingExtractions.subjectId, personId), eq(pendingExtractions.reviewStatus, 'pending'))
    );
  await db.update(people).set({ deletedAt: now }).where(eq(people.id, personId));
  return notificationIds;
}
