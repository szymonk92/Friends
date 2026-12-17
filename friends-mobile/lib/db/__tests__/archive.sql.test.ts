import { describe, it, expect, beforeEach } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { addConnection, addOtherUser, addPerson, addRelation, freshDb, getPerson } from './helpers/seed';
import { count } from './helpers/testDb';
import {
  ArchiveError,
  archivePerson,
  countArchivedPeople,
  listArchivedPeople,
  unarchivePerson,
} from '@/lib/people/archive';
import { listPersonConnections } from '@/lib/connections/queries';
import { checkNameExists } from '@/lib/people/names';
import { db } from '../index';
import { people } from '../schema';
import { eq } from 'drizzle-orm';

let userId: string;
beforeEach(async () => {
  userId = await freshDb();
});

const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as ArchiveError).code;
  }
  return 'no error';
};

describe('archivePerson', () => {
  it('marks the person archived with reason and date', async () => {
    const id = await addPerson(userId, 'Ola');
    const at = new Date('2026-03-04T10:00:00Z');
    const updated = await archivePerson(userId, id, 'moved_away', at);
    expect(updated.status).toBe('archived');
    expect(updated.archiveReason).toBe('moved_away');
    expect(updated.archivedAt?.getTime()).toBe(at.getTime());
    const stored = await getPerson(id);
    expect(stored.status).toBe('archived');
    expect(stored.archiveReason).toBe('moved_away');
  });

  it('keeps everything attached to the person', async () => {
    const ola = await addPerson(userId, 'Ola');
    const mark = await addPerson(userId, 'Mark');
    await addConnection(userId, ola, mark);
    await addRelation(userId, ola, 'LIKES', 'ice cream');
    await archivePerson(userId, ola, 'no_longer_in_touch');
    expect(count('connections', 'deleted_at IS NULL')).toBe(1);
    expect(count('relations', 'deleted_at IS NULL')).toBe(1);
    expect((await getPerson(ola)).deletedAt).toBeNull();
  });

  it('only touches the archived person', async () => {
    const ola = await addPerson(userId, 'Ola');
    const mark = await addPerson(userId, 'Mark');
    await archivePerson(userId, ola, 'other');
    expect((await getPerson(mark)).status).toBe('active');
  });

  it('refuses unknown, deleted, self and already archived people', async () => {
    const gone = await addPerson(userId, 'Gone', { deletedAt: new Date() });
    const [me] = await db.select().from(people).where(eq(people.personType, 'self'));
    const ola = await addPerson(userId, 'Ola');
    await archivePerson(userId, ola, 'other');

    expect(await code(archivePerson(userId, 'nope', 'other'))).toBe('not_found');
    expect(await code(archivePerson(userId, gone, 'other'))).toBe('not_found');
    expect(await code(archivePerson(userId, me.id, 'other'))).toBe('is_self');
    expect(await code(archivePerson(userId, ola, 'other'))).toBe('already_archived');
    expect((await getPerson(me.id)).status).toBe('active');
  });

  it("cannot archive another user's person", async () => {
    const other = await addOtherUser();
    const theirs = await addPerson(other, 'Theirs');
    expect(await code(archivePerson(userId, theirs, 'other'))).toBe('not_found');
    expect((await getPerson(theirs)).status).toBe('active');
  });

  it('refuses a merged person', async () => {
    const merged = await addPerson(userId, 'Old Ola', { status: 'merged' });
    expect(await code(archivePerson(userId, merged, 'other'))).toBe('not_found');
  });
});

describe('unarchivePerson', () => {
  it('restores to active and clears reason and date', async () => {
    const id = await addPerson(userId, 'Ola');
    await archivePerson(userId, id, 'breakup');
    const restored = await unarchivePerson(userId, id);
    expect(restored.status).toBe('active');
    expect(restored.archiveReason).toBeNull();
    expect(restored.archivedAt).toBeNull();
    const stored = await getPerson(id);
    expect(stored.status).toBe('active');
    expect(stored.archiveReason).toBeNull();
    expect(stored.archivedAt).toBeNull();
  });

  it('refuses people who are not archived, unknown or deleted', async () => {
    const id = await addPerson(userId, 'Ola');
    const gone = await addPerson(userId, 'Gone', { deletedAt: new Date() });
    expect(await code(unarchivePerson(userId, id))).toBe('not_archived');
    expect(await code(unarchivePerson(userId, 'nope'))).toBe('not_found');
    expect(await code(unarchivePerson(userId, gone))).toBe('not_found');
  });

  it("cannot restore another user's person", async () => {
    const other = await addOtherUser();
    const theirs = await addPerson(other, 'Theirs', { status: 'archived' });
    expect(await code(unarchivePerson(userId, theirs))).toBe('not_found');
    expect((await getPerson(theirs)).status).toBe('archived');
  });

  it('archive then restore leaves data as it was', async () => {
    const ola = await addPerson(userId, 'Ola', { notes: 'likes jazz' });
    await archivePerson(userId, ola, 'other');
    await unarchivePerson(userId, ola);
    const p = await getPerson(ola);
    expect(p.name).toBe('Ola');
    expect(p.notes).toBe('likes jazz');
    expect(p.personType).toBe('primary');
  });
});

describe('listArchivedPeople / countArchivedPeople', () => {
  it('lists only archived, non-deleted people of this user, newest first', async () => {
    const a = await addPerson(userId, 'Anna');
    const b = await addPerson(userId, 'Bartek');
    const c = await addPerson(userId, 'Celina');
    await addPerson(userId, 'Active');
    const d = await addPerson(userId, 'Deleted');
    const other = await addOtherUser();
    const theirs = await addPerson(other, 'Theirs');
    await archivePerson(userId, a, 'other', new Date('2026-01-01T00:00:00Z'));
    await archivePerson(userId, b, 'other', new Date('2026-03-01T00:00:00Z'));
    await archivePerson(userId, c, 'other', new Date('2026-02-01T00:00:00Z'));
    await archivePerson(userId, d, 'other');
    await db.update(people).set({ deletedAt: new Date() }).where(eq(people.id, d));
    await archivePerson(other, theirs, 'other');

    const listed = await listArchivedPeople(userId);
    expect(listed.map((p) => p.name)).toEqual(['Bartek', 'Celina', 'Anna']);
    expect(await countArchivedPeople(userId)).toBe(3);
  });

  it('is empty on a fresh database', async () => {
    expect(await listArchivedPeople(userId)).toEqual([]);
    expect(await countArchivedPeople(userId)).toBe(0);
  });

  it('drops people from the archive once restored', async () => {
    const a = await addPerson(userId, 'Anna');
    await archivePerson(userId, a, 'other');
    await unarchivePerson(userId, a);
    expect(await countArchivedPeople(userId)).toBe(0);
  });
});

describe('names stay reserved while archived', () => {
  it('an archived name still counts as taken, so a restore can never collide', async () => {
    const a = await addPerson(userId, 'Anna');
    await archivePerson(userId, a, 'other');
    expect(await checkNameExists(userId, 'anna')).toBe(true);
    expect(await checkNameExists(userId, 'Anna', a)).toBe(false);
  });
});

describe('listPersonConnections', () => {
  it('hides links to archived people, also when the viewed person is on the first end', async () => {
    const ola = await addPerson(userId, 'Ola');
    const kasia = await addPerson(userId, 'Kasia');
    const gone = await addPerson(userId, 'Gone');
    await addConnection(userId, ola, kasia);
    await addConnection(userId, ola, gone);
    await addConnection(userId, gone, ola);
    await archivePerson(userId, gone, 'other');
    const shown = await listPersonConnections(userId, ola);
    expect(shown).toHaveLength(1);
    expect(shown[0].person2Id).toBe(kasia);
    // an archived person's own profile still lists the visible people they know
    expect(await listPersonConnections(userId, gone)).toHaveLength(2);
  });
});
