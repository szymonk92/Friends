import { beforeEach, describe, expect, it } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { removeDuplicateFacts } from '@/lib/people/dedupeFacts';
import { addPerson, addRelation, freshDb } from './helpers/seed';
import { count, rows } from './helpers/testDb';

let userId: string;
beforeEach(async () => {
  userId = await freshDb();
});

describe('removeDuplicateFacts', () => {
  it('keeps the oldest copy, matches any script, and leaves other people and dates alone', async () => {
    const anna = await addPerson(userId, 'Anna');
    const jan = await addPerson(userId, 'Jan');
    const first = await addRelation(userId, anna, 'LIKES', 'Żurek');
    await addRelation(userId, anna, 'LIKES', ' żUREK ');
    await addRelation(userId, anna, 'DISLIKES', 'Żurek'); // other type
    await addRelation(userId, jan, 'LIKES', 'Żurek'); // other person
    await addRelation(userId, anna, 'HAS_IMPORTANT_DATE', 'Ślub');
    await addRelation(userId, anna, 'HAS_IMPORTANT_DATE', 'Ślub');
    await addRelation(userId, jan, 'LIKES', '寿司');
    await addRelation(userId, jan, 'LIKES', '寿司');

    expect(removeDuplicateFacts(userId)).toEqual({ facts: 2, pending: 0 });
    expect(count('relations', 'deleted_at IS NULL')).toBe(6);
    expect(rows(`SELECT deleted_at FROM relations WHERE id = '${first}'`)[0].deleted_at).toBeNull();
    expect(removeDuplicateFacts(userId)).toEqual({ facts: 0, pending: 0 });
  });

  it('never drops a gift idea in favour of a plain wish', async () => {
    const anna = await addPerson(userId, 'Anna');
    await addRelation(userId, anna, 'WANTS', 'Buch');
    await addRelation(userId, anna, 'WANTS', 'Buch', { category: 'gift_idea' });
    expect(removeDuplicateFacts(userId)).toEqual({ facts: 0, pending: 0 });
  });
});
