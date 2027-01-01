import { and, eq, isNull, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  connections,
  contactEvents,
  pendingExtractions,
  people,
  relations,
  reminders,
  secrets,
} from '@/lib/db/schema';

type Writer = Pick<typeof db, 'select' | 'update'>;

/**
 * Cancel a person's reminders (on delete and on archive). Returns the scheduled
 * notification ids the caller must cancel with the OS.
 */
export function cancelReminders(personId: string, now: Date = new Date(), tx: Writer = db): string[] {
  const open = and(eq(reminders.personId, personId), isNull(reminders.deletedAt));
  const ids = tx.select({ id: reminders.notificationId }).from(reminders).where(open).all();
  tx.update(reminders).set({ deletedAt: now, status: 'cancelled' }).where(open).run();
  return ids.map((r) => r.id).filter((id): id is string => !!id);
}

/**
 * Delete a person's data and retire everything that hangs off them. SQLite foreign-key
 * cascades never fire (soft delete, and `PRAGMA foreign_keys` is off), so each dependent
 * table is handled here, all or nothing. Returns the scheduled-notification ids the
 * caller must cancel.
 */
export async function softDeletePerson(personId: string, now: Date = new Date()): Promise<string[]> {
  return db.transaction((tx) => {
    const person = tx.select().from(people).where(eq(people.id, personId)).get();
    if (person?.personType === 'self') throw new Error('Cannot delete yourself');

    const notificationIds = cancelReminders(personId, now, tx);
    tx.update(connections)
      .set({ deletedAt: now })
      .where(
        and(
          or(eq(connections.person1Id, personId), eq(connections.person2Id, personId)),
          isNull(connections.deletedAt)
        )
      )
      .run();
    tx.update(contactEvents)
      .set({ deletedAt: now })
      .where(and(eq(contactEvents.personId, personId), isNull(contactEvents.deletedAt)))
      .run();
    tx.update(pendingExtractions)
      .set({ reviewStatus: 'rejected', reviewedAt: now })
      .where(
        and(
          eq(pendingExtractions.subjectId, personId),
          eq(pendingExtractions.reviewStatus, 'pending')
        )
      )
      .run();
    // "Cannot be undone": what was written about them goes, only an empty row stays.
    tx.delete(relations).where(eq(relations.subjectId, personId)).run();
    tx.delete(secrets).where(eq(secrets.personId, personId)).run();
    tx.update(connections)
      .set({ notes: null, qualifier: null })
      .where(or(eq(connections.person1Id, personId), eq(connections.person2Id, personId)))
      .run();
    tx.update(contactEvents).set({ notes: null, location: null }).where(eq(contactEvents.personId, personId)).run();
    tx.update(people)
      .set({
        deletedAt: now,
        name: '',
        nickname: null,
        photoId: null,
        phone: null,
        email: null,
        socialLinks: null,
        notes: null,
        tags: null,
        metDate: null,
        metLocation: null,
        homeLocation: null,
        languages: null,
        gender: null,
        species: null,
        dateOfBirth: null,
        dateOfBirthPrecision: null,
        dateOfDeath: null,
        lifeMilestones: null,
        extractionContext: null,
        potentialDuplicates: null,
        mergedFrom: null,
      })
      .where(eq(people.id, personId))
      .run();
    return notificationIds;
  });
}
