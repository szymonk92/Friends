import { describe, it, expect, beforeEach } from '@jest/globals';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { freshDb } from './helpers/seed';
import { rawDb } from './helpers/expo-sqlite-shim';
import { columnNames, count, rows } from './helpers/testDb';
import { getCurrentUserId, initializeDatabase } from '../index';

/** Columns added after the first release, by table. An older install lacks them. */
const LATE_COLUMNS: Record<string, string[]> = {
  people: ['tags', 'gender', 'met_location', 'social_links', 'entity_type', 'species', 'date_of_birth_precision', 'birthday_reminder'],
  relations: ['assertion'],
  pending_extractions: ['is_conflict', 'conflict_type', 'conflicting_relation_id', 'conflict_description'],
};

describe('upgrading an existing database', () => {
  let userId: string;
  beforeEach(async () => {
    userId = await freshDb();
  });

  it('adds every late column back to an install that lacks them, keeping the data', async () => {
    rawDb().exec(
      `INSERT INTO people (id, user_id, name, created_at, updated_at) VALUES ('old1', '${userId}', 'Old friend', 1, 1)`
    );
    for (const [table, cols] of Object.entries(LATE_COLUMNS)) {
      for (const col of cols) rawDb().exec(`ALTER TABLE ${table} DROP COLUMN ${col}`);
      for (const col of cols) expect(columnNames(table)).not.toContain(col);
    }

    await initializeDatabase();

    for (const [table, cols] of Object.entries(LATE_COLUMNS)) {
      for (const col of cols) expect(columnNames(table)).toContain(col);
    }
    expect(rows("SELECT name FROM people WHERE id = 'old1'")[0].name).toBe('Old friend');
    // new defaults apply to old rows
    expect(rows("SELECT entity_type FROM people WHERE id = 'old1'")[0].entity_type).toBe('person');
  });

  it('keeps the existing user and "Me" person instead of creating new ones', async () => {
    await initializeDatabase();
    await initializeDatabase();
    expect(count('users')).toBe(1);
    expect(count('people', "person_type = 'self'")).toBe(1);
  });

  it('a first run on an empty database already has the conflict columns (regression)', async () => {
    // Fresh installs used to get them only on the second launch, because the ALTERs ran
    // before the table existed.
    expect(columnNames('pending_extractions')).toEqual(
      expect.arrayContaining(['is_conflict', 'conflict_type', 'conflicting_relation_id', 'conflict_description'])
    );
  });

  it('getCurrentUserId recreates a missing local user instead of inventing an id', async () => {
    rawDb().exec('PRAGMA foreign_keys = OFF; DELETE FROM people; DELETE FROM users;');
    const id = await getCurrentUserId();
    expect(rows('SELECT id FROM users').map((r) => r.id)).toEqual([id]);
  });
});
