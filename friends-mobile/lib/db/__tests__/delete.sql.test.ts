import { eq } from 'drizzle-orm';
import { describe, it, expect, beforeEach } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { addConnection, addPerson, freshDb, getPerson } from './helpers/seed';
import { count } from './helpers/testDb';
import { rawDb } from './helpers/expo-sqlite-shim';
import { softDeletePerson } from '@/lib/people/delete';
import { archivePerson, listArchivedPeople } from '@/lib/people/archive';
import { activePeople } from '../filters';
import { db } from '../index';
import { people } from '../schema';

let userId: string;
beforeEach(async () => {
  userId = await freshDb();
});

const addReminder = (personId: string, notificationId: string | null) =>
  rawDb().exec(
    `INSERT INTO reminders (id, user_id, person_id, title, reminder_type, scheduled_for, notification_id, created_at, updated_at)
     VALUES ('rem-${personId}-${notificationId}', '${userId}', '${personId}', 'Call', 'custom', 1, ${
       notificationId ? `'${notificationId}'` : 'NULL'
     }, 1, 1)`
  );

const addContactEvent = (personId: string) =>
  rawDb().exec(
    `INSERT INTO contact_events (id, user_id, person_id, event_type, event_date, created_at)
     VALUES ('ce-${personId}', '${userId}', '${personId}', 'phone', 1, 1)`
  );

const addPending = (personId: string, status: string) =>
  rawDb().exec(
    `INSERT INTO pending_extractions (id, user_id, subject_id, subject_name, relation_type, object_label, confidence, review_status, created_at, updated_at)
     VALUES ('pe-${personId}-${status}', '${userId}', '${personId}', 'x', 'LIKES', 'tea', 0.7, '${status}', 1, 1)`
  );

describe('softDeletePerson', () => {
  it('soft-deletes the person and everything that hangs off them', async () => {
    const ola = await addPerson(userId, 'Ola');
    const mark = await addPerson(userId, 'Mark');
    const zed = await addPerson(userId, 'Zed');
    await addConnection(userId, ola, mark);
    await addConnection(userId, zed, ola);
    await addConnection(userId, mark, zed);
    addReminder(ola, 'n1');
    addReminder(ola, null);
    addReminder(mark, 'n2');
    addContactEvent(ola);
    addContactEvent(mark);
    addPending(ola, 'pending');
    addPending(ola, 'approved');
    addPending(mark, 'pending');

    const notificationIds = await softDeletePerson(ola);

    expect(notificationIds).toEqual(['n1']);
    expect((await getPerson(ola)).deletedAt).not.toBeNull();
    // both directions of links to Ola are gone, Mark-Zed is untouched
    expect(count('connections', 'deleted_at IS NULL')).toBe(1);
    expect(count('reminders', `person_id = '${ola}'`)).toBe(0);
    expect(count('reminders', `deleted_at IS NULL AND person_id = '${mark}'`)).toBe(1);
    expect(count('contact_events', 'deleted_at IS NULL')).toBe(1);
    // Ola's proposals go with the rest of Ola; other people's stay
    expect(count('pending_extractions', `subject_id = '${ola}'`)).toBe(0);
    expect(count('pending_extractions', "review_status = 'pending'")).toBe(1);
  });

  it('keeps nothing personal, so "cannot be undone" is true', async () => {
    const ola = await addPerson(userId, 'Ola');
    await db.update(people).set({ phone: '600', notes: 'private' }).where(eq(people.id, ola));

    await softDeletePerson(ola);

    expect(await getPerson(ola)).toMatchObject({ name: '', phone: null, notes: null });
    expect(count('relations', `subject_id = '${ola}'`)).toBe(0);
  });

  it('also drops what waits for review and what the reminders said', async () => {
    const ola = await addPerson(userId, 'Ola');
    addPending(ola, 'approved');
    addReminder(ola, 'n1');

    expect(await softDeletePerson(ola)).toEqual(['n1']);

    expect(count('pending_extractions', `subject_id = '${ola}'`)).toBe(0);
    expect(count('reminders', `person_id = '${ola}'`)).toBe(0);
  });

  it('removes the person from active lists and from the archive', async () => {
    const ola = await addPerson(userId, 'Ola');
    await archivePerson(userId, ola, 'other');
    await softDeletePerson(ola);
    expect(await listArchivedPeople(userId)).toEqual([]);
    const active = await db.select({ id: people.id }).from(people).where(activePeople(userId));
    expect(active.map((r) => r.id)).not.toContain(ola);
  });

  it('does not touch anyone else', async () => {
    const ola = await addPerson(userId, 'Ola');
    const mark = await addPerson(userId, 'Mark');
    await softDeletePerson(ola);
    expect((await getPerson(mark)).deletedAt).toBeNull();
  });

  it('returns no notification ids for a person without reminders', async () => {
    const ola = await addPerson(userId, 'Ola');
    expect(await softDeletePerson(ola)).toEqual([]);
  });
});
