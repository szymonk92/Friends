import { beforeEach, describe, expect, it } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { eq } from 'drizzle-orm';
import { listConnections, listPersonConnections } from '@/lib/connections/queries';
import { archivePerson } from '@/lib/people/archive';
import { cancelReminders, softDeletePerson } from '@/lib/people/delete';
import { assertNameFree, checkNameExists } from '@/lib/people/names';
import { searchPeopleByName } from '@/lib/people/search';
import { db, getCurrentUserId, initializeDatabase } from '../index';
import { people, reminders } from '../schema';
import { addConnection, addPerson, freshDb } from './helpers/seed';
import { rawDb } from './helpers/expo-sqlite-shim';
import { count, rows } from './helpers/testDb';

let userId: string;
beforeEach(async () => {
  userId = await freshDb();
});

describe('names in any script', () => {
  it.each([
    ['Łukasz', 'łukasz '], ['Ürsula', 'ÜRSULA'], ['Zoë', 'Zoë'], ['田中', '田中'], ['דוד', 'דוד'],
  ])('%s is taken by %s', async (stored, typed) => {
    await addPerson(userId, stored);
    expect(await checkNameExists(userId, typed)).toBe(true);
  });

  it.each([['Łukasz', 'lu'], ['Łukasz', 'ŁU'], ['Jürgen', 'jurg'], ['田中太郎', '太郎'], ['李雷', '李']])(
    'mention search finds %s by %s',
    async (stored, typed) => {
      await addPerson(userId, stored);
      expect((await searchPeopleByName(userId, typed)).map((p) => p.name)).toEqual([stored]);
    }
  );

  it('says so when the name belongs to someone in the archive', async () => {
    await archivePerson(userId, await addPerson(userId, 'Ola'), 'other');
    await expect(assertNameFree(userId, 'ola')).rejects.toThrow('archive');
    await expect(assertNameFree(userId, 'Ala')).resolves.toBeUndefined();
  });
});

describe('archive', () => {
  it("shows links on the archived person's own profile, not elsewhere", async () => {
    const ola = await addPerson(userId, 'Ola');
    const mark = await addPerson(userId, 'Mark');
    await addConnection(userId, ola, mark);
    await archivePerson(userId, ola, 'other');
    expect(await listPersonConnections(userId, ola)).toHaveLength(1);
    expect(await listPersonConnections(userId, mark)).toHaveLength(0);
    expect(await listConnections(userId)).toHaveLength(0);
  });

  it('cancels reminders of that person only', async () => {
    const ola = await addPerson(userId, 'Ola');
    const mark = await addPerson(userId, 'Mark');
    for (const [personId, notificationId] of [[ola, 'n1'], [mark, 'n2']]) {
      await db.insert(reminders).values({ id: `${notificationId}`, userId, personId, notificationId, title: 't', reminderType: 'contact', scheduledFor: new Date() });
    }
    expect(cancelReminders(ola)).toEqual(['n1']);
    expect(count('reminders', "status = 'cancelled'")).toBe(1);
  });
});

describe('me', () => {
  it('cannot be deleted, and comes back if an older version deleted it', async () => {
    const [me] = await db.select().from(people).where(eq(people.personType, 'self'));
    await expect(softDeletePerson(me.id)).rejects.toThrow('yourself');
    await db.update(people).set({ deletedAt: new Date() }).where(eq(people.id, me.id));
    await initializeDatabase();
    expect(rows("SELECT id, deleted_at FROM people WHERE person_type = 'self'")).toEqual([
      { id: me.id, deleted_at: null },
    ]);
  });
});

describe('a broken database', () => {
  it('is reported instead of inventing a user', async () => {
    rawDb().exec('DROP TABLE users');
    await expect(getCurrentUserId()).rejects.toThrow();
  });

  it('stops start-up', async () => {
    rawDb().close();
    await expect(initializeDatabase()).rejects.toThrow();
    // freshDb() in the next beforeEach needs an open handle to close.
    rawDb().open();
  });
});
