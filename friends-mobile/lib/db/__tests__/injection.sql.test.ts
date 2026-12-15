import { describe, it, expect, beforeEach } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { addOtherUser, addPerson, freshDb, getPerson } from './helpers/seed';
import { count, rows, tableNames } from './helpers/testDb';
import { archivePerson, listArchivedPeople } from '@/lib/people/archive';
import { checkNameExists } from '@/lib/people/names';
import { escapeLike, searchPeopleByName } from '@/lib/people/search';

/** Classic payloads: stacked statements, tautologies, UNION, comments, blind and time based. */
const PAYLOADS = [
  "'; DROP TABLE people;--",
  "Robert'); DROP TABLE people;--",
  "' OR '1'='1",
  "' OR 1=1--",
  "\" OR \"\"=\"",
  "'; DELETE FROM people WHERE '1'='1",
  "' UNION SELECT id, user_id, name FROM people--",
  "' UNION SELECT sql, NULL, NULL FROM sqlite_master--",
  "x' AND (SELECT COUNT(*) FROM users) > 0--",
  "x'; UPDATE people SET status='archived';--",
  "x' AND randomblob(500000000) --",
  "admin'/*",
  "'||(SELECT name FROM people LIMIT 1)||'",
  '\\',
  "%' ESCAPE '\\' OR 1=1 --",
  '🙂 \'; --',
];

let userId: string;
let otherUserId: string;
let baselineTables: string[];

beforeEach(async () => {
  userId = await freshDb();
  otherUserId = await addOtherUser();
  await addPerson(userId, 'Ola Kowalska');
  await addPerson(userId, 'Mark Nowak', { nickname: 'Marky' });
  await addPerson(otherUserId, 'Secret Other User');
  baselineTables = tableNames();
});

const intact = () => {
  expect(tableNames()).toEqual(baselineTables);
  expect(count('people', 'user_id = (SELECT id FROM users LIMIT 1)')).toBeGreaterThanOrEqual(3);
  expect(count('users')).toBe(2);
};

describe('SQL injection through the real queries', () => {
  it.each(PAYLOADS)('stores a hostile name verbatim and breaks nothing: %s', async (payload) => {
    const id = await addPerson(userId, payload);
    expect((await getPerson(id)).name).toBe(payload);
    intact();
  });

  it.each(PAYLOADS)('name check treats it as plain text: %s', async (payload) => {
    expect(await checkNameExists(userId, payload)).toBe(false);
    await addPerson(userId, payload);
    expect(await checkNameExists(userId, payload)).toBe(true);
    intact();
  });

  it.each(PAYLOADS)('@mention search matches literally and leaks nothing: %s', async (payload) => {
    const found = await searchPeopleByName(userId, payload);
    expect(found).toEqual([]);
    expect(found.map((p) => p.name)).not.toContain('Secret Other User');
    intact();
  });

  it('a NUL byte truncates the stored text (SQLite behaviour) but never runs what follows it', async () => {
    const id = await addPerson(userId, 'Ola\u0000; DROP TABLE users');
    expect((await getPerson(id)).name.startsWith('Ola')).toBe(true);
    intact();
  });

  it('search never crosses users even when the query looks like SQL', async () => {
    const found = await searchPeopleByName(userId, "' OR user_id != '");
    expect(found).toEqual([]);
    expect((await searchPeopleByName(userId, 'Secret')).map((p) => p.name)).toEqual([]);
  });

  it('archiving a person whose name is a payload only changes that person', async () => {
    const evil = await addPerson(userId, "x'; UPDATE people SET status='archived';--");
    await archivePerson(userId, evil, 'other');
    expect((await listArchivedPeople(userId)).map((p) => p.id)).toEqual([evil]);
    intact();
  });

  it('a payload that is also a real name part still finds only that person', async () => {
    await addPerson(userId, "O'Brien");
    expect((await searchPeopleByName(userId, "O'Br")).map((p) => p.name)).toEqual(["O'Brien"]);
  });
});

describe('LIKE wildcards are literal in @mention search', () => {
  it('"%" and "_" do not match everybody', async () => {
    expect(await searchPeopleByName(userId, '%')).toEqual([]);
    expect(await searchPeopleByName(userId, '_')).toEqual([]);
    expect(await searchPeopleByName(userId, '_la')).toEqual([]);
  });

  it('finds a name that really contains a wildcard character', async () => {
    await addPerson(userId, '100% Anna');
    await addPerson(userId, 'a_b');
    expect((await searchPeopleByName(userId, '100%')).map((p) => p.name)).toEqual(['100% Anna']);
    expect((await searchPeopleByName(userId, 'a_b')).map((p) => p.name)).toEqual(['a_b']);
    expect(await searchPeopleByName(userId, 'axb')).toEqual([]);
  });

  it('matches by nickname and substring, case-insensitively, and honours the limit', async () => {
    expect((await searchPeopleByName(userId, 'marky')).map((p) => p.name)).toEqual(['Mark Nowak']);
    expect((await searchPeopleByName(userId, 'KOWAL')).map((p) => p.name)).toEqual(['Ola Kowalska']);
    for (let i = 0; i < 8; i++) await addPerson(userId, `Zed ${i}`);
    expect(await searchPeopleByName(userId, 'zed', 3)).toHaveLength(3);
  });

  it('escapeLike escapes %, _ and backslash only', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
    expect(escapeLike('plain')).toBe('plain');
  });

  it('does not list deleted or archived-but-visible edge cases wrongly', async () => {
    await addPerson(userId, 'Gone Person', { deletedAt: new Date() });
    await addPerson(userId, 'Merged Person', { status: 'merged' });
    expect(await searchPeopleByName(userId, 'person')).toEqual([]);
    await addPerson(userId, 'Archived Person', { status: 'archived' });
    expect((await searchPeopleByName(userId, 'person')).map((p) => p.name)).toEqual(['Archived Person']);
  });
});

describe('the raw database is untouched by payloads', () => {
  it('sqlite_master still has every table after running every payload through every path', async () => {
    for (const payload of PAYLOADS) {
      await addPerson(userId, payload);
      await checkNameExists(userId, payload);
      await searchPeopleByName(userId, payload);
    }
    expect(tableNames()).toEqual(baselineTables);
    expect(rows('SELECT COUNT(*) AS n FROM people')[0].n).toBe(3 + 1 + PAYLOADS.length);
  });
});
