import { beforeEach, describe, expect, it } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { eq } from 'drizzle-orm';
import { collectBackup, restoreBackup } from '@/lib/export/json-backup';
import { softDeletePerson } from '@/lib/people/delete';
import { db } from '../index';
import { contactEvents, events, people, pendingExtractions, stories } from '../schema';
import { addConnection, addPerson, addRelation, freshDb } from './helpers/seed';
import { count, rows } from './helpers/testDb';

let userId: string;
beforeEach(async () => {
  userId = await freshDb();
});

/** One of everything, with "Me" renamed and Łukasz archived. */
async function fill() {
  await db.update(people).set({ name: 'Szymon' }).where(eq(people.personType, 'self'));
  const ewa = await addPerson(userId, 'Ewa', { dateOfBirth: new Date('1990-05-06') });
  const lukasz = await addPerson(userId, 'Łukasz', { status: 'archived', archiveReason: 'other' });
  const fact = await addRelation(userId, ewa, 'LIKES', 'herbata');
  await addConnection(userId, ewa, lukasz);
  await db.insert(stories).values({ id: 'st', userId, content: 'Ewa', peopleIds: JSON.stringify([ewa]) });
  await db.insert(events).values({ id: 'ev', userId, name: 'Grill', guestIds: JSON.stringify([ewa, lukasz]) });
  await db.insert(contactEvents).values({ id: 'ce', userId, personId: ewa, eventType: 'phone', eventDate: new Date() });
  await db.insert(pendingExtractions).values({
    id: 'pe', userId, storyId: 'st', subjectId: ewa, subjectName: 'Ewa', relationType: 'IS',
    objectLabel: 'lekarka', confidence: 0.5, conflictingRelationId: fact,
  });
  return ewa;
}
const TABLES = ['people', 'relations', 'connections', 'stories', 'events', 'contact_events', 'pending_extractions'];
const counts = () => TABLES.map((t) => count(t));

describe('JSON backup', () => {
  it('restores everything on a new phone, with one "me"', async () => {
    await fill();
    const before = counts();
    const json = JSON.stringify(await collectBackup(userId));
    userId = await freshDb();
    const result = restoreBackup(userId, json);
    expect(result.errors).toEqual([]);
    expect(counts()).toEqual(before);
    expect(count('people', "person_type = 'self'")).toBe(1);
    expect(rows("SELECT date_of_birth AS d FROM people WHERE name = 'Ewa'")[0].d).toBe(
      new Date('1990-05-06').getTime() / 1000
    );
  });

  it('adds nothing when restored twice', async () => {
    await fill();
    const json = JSON.stringify(await collectBackup(userId));
    const before = counts();
    expect(restoreBackup(userId, json)).toEqual({ imported: 0, errors: [] });
    expect(counts()).toEqual(before);
  });

  it('attaches stories, guests and facts to a person who already exists here', async () => {
    const oldId = await fill();
    const json = JSON.stringify(await collectBackup(userId)).split(oldId).join('old-ewa');
    userId = await freshDb();
    const ewa = await addPerson(userId, 'ewa ');
    const other = await addPerson(userId, 'ŁUKASZ');
    restoreBackup(userId, json);
    expect(count('people')).toBe(3);
    expect(rows('SELECT people_ids AS p FROM stories')[0].p).toBe(JSON.stringify([ewa]));
    expect(rows('SELECT guest_ids AS g FROM events')[0].g).toBe(JSON.stringify([ewa, other]));
    expect(count('relations', `subject_id = '${ewa}'`)).toBe(1);
  });

  it('brings back someone deleted after the backup', async () => {
    const ewa = await fill();
    const json = JSON.stringify(await collectBackup(userId));
    await softDeletePerson(ewa);
    restoreBackup(userId, json);
    expect(count('people', "name = 'Ewa' AND deleted_at IS NULL")).toBe(1);
    expect(count('connections', 'deleted_at IS NULL')).toBe(1);
  });

  it('skips damaged rows, refuses other files', async () => {
    const good = { id: 'a', name: 'Ala', createdAt: '2026-01-01', updatedAt: '2026-01-01' };
    const file = { version: '1.0', people: [good, { ...good, id: 'b', name: 5 }, { ...good, id: 'c', createdAt: 'x' }, null] };
    const result = restoreBackup(userId, JSON.stringify(file));
    expect(result.imported).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(() => restoreBackup(userId, 'nope')).toThrow('backup');
    expect(() => restoreBackup(userId, '{"a":1}')).toThrow('backup');
  });
});
