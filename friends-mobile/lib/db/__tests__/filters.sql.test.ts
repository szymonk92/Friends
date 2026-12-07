import { describe, it, expect, beforeEach } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { addOtherUser, addPerson, freshDb } from './helpers/seed';
import { activePeople, archivedPeople, visiblePeople } from '../filters';
import { db } from '../index';
import { people } from '../schema';

let userId: string;
const names = async (where: ReturnType<typeof activePeople>) =>
  (await db.select({ name: people.name }).from(people).where(where)).map((r) => r.name).sort();

beforeEach(async () => {
  userId = await freshDb();
  await addPerson(userId, 'Active');
  await addPerson(userId, 'Archived', { status: 'archived' });
  await addPerson(userId, 'Merged', { status: 'merged' });
  await addPerson(userId, 'Deleted', { deletedAt: new Date() });
  await addPerson(userId, 'DeletedArchived', { status: 'archived', deletedAt: new Date() });
  await addPerson(userId, 'Expected', { status: 'expected' });
  const other = await addOtherUser();
  await addPerson(other, 'OtherUsers');
});

describe('people filters on a real database', () => {
  it('activePeople: not deleted, not merged, this user (archived included, "Me" included)', async () => {
    expect(await names(activePeople(userId)!)).toEqual(['Active', 'Archived', 'Expected', 'Me']);
  });

  it('visiblePeople: activePeople minus the archive', async () => {
    expect(await names(visiblePeople(userId)!)).toEqual(['Active', 'Expected', 'Me']);
  });

  it('archivedPeople: only archived and not deleted', async () => {
    expect(await names(archivedPeople(userId)!)).toEqual(['Archived']);
  });

  it('visible and archived never overlap and together make up the active people', async () => {
    const all = await names(activePeople(userId)!);
    const visible = await names(visiblePeople(userId)!);
    const archived = await names(archivedPeople(userId)!);
    expect([...visible, ...archived].sort()).toEqual(all);
    expect(visible.filter((n) => archived.includes(n))).toEqual([]);
  });
});
