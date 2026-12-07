import { describe, it, expect, beforeEach } from '@jest/globals';
import { getTableColumns, getTableName, is } from 'drizzle-orm';
import { SQLiteTable } from 'drizzle-orm/sqlite-core';

jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));

import { resetDb, rawDb } from './helpers/expo-sqlite-shim';
import { columnNames, count, rows, tableNames } from './helpers/testDb';
import { initializeDatabase } from '../index';
import * as schema from '../schema';

const drizzleTables = Object.values(schema).filter((v): v is SQLiteTable => is(v, SQLiteTable));

beforeEach(async () => {
  resetDb();
  await initializeDatabase();
});

describe('initializeDatabase (real SQL on real SQLite)', () => {
  it('creates every table that schema.ts declares', () => {
    const declared = drizzleTables.map((t) => getTableName(t)).sort();
    expect(declared).toHaveLength(15);
    expect(tableNames()).toEqual(declared);
  });

  it('creates every column that schema.ts declares, in every table', () => {
    const missing: string[] = [];
    for (const table of drizzleTables) {
      const actual = new Set(columnNames(getTableName(table)));
      for (const col of Object.values(getTableColumns(table))) {
        if (!actual.has(col.name)) missing.push(`${getTableName(table)}.${col.name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('has no extra columns that schema.ts does not know about', () => {
    const extra: string[] = [];
    for (const table of drizzleTables) {
      const declared = new Set(Object.values(getTableColumns(table)).map((c) => c.name));
      for (const name of columnNames(getTableName(table))) {
        if (!declared.has(name)) extra.push(`${getTableName(table)}.${name}`);
      }
    }
    expect(extra).toEqual([]);
  });

  it('is idempotent: a second run changes nothing and loses no data', async () => {
    const before = Object.fromEntries(tableNames().map((t) => [t, columnNames(t)]));
    const usersBefore = count('users');
    const peopleBefore = count('people');
    await initializeDatabase();
    expect(Object.fromEntries(tableNames().map((t) => [t, columnNames(t)]))).toEqual(before);
    expect(count('users')).toBe(usersBefore);
    expect(count('people')).toBe(peopleBefore);
  });

  it('creates exactly one local user and one "Me" person', () => {
    expect(count('users')).toBe(1);
    expect(count('people', "person_type = 'self'")).toBe(1);
    expect(rows("SELECT name FROM people WHERE person_type = 'self'")[0].name).toBe('Me');
  });

  it('creates the quiz dismissals index', () => {
    const idx = rows("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'quiz_dismissals_unique_idx'");
    expect(idx).toHaveLength(1);
  });

  it('gives the local user the plain "user" role on the free tier', () => {
    const u = rows('SELECT role, subscription_tier FROM users')[0];
    expect(u.role).toBe('user');
    expect(u.subscription_tier).toBe('free');
  });

  it('the SQL itself defaults a new user to role "user" (not only Drizzle)', () => {
    rawDb().exec("INSERT INTO users (id, created_at, updated_at) VALUES ('raw-u', 1, 1)");
    const u = rows("SELECT role, subscription_tier FROM users WHERE id = 'raw-u'")[0];
    expect(u.role).toBe('user');
    expect(u.subscription_tier).toBe('free');
  });

  it('defaults for relations and pending proposals', () => {
    rawDb().exec(
      "INSERT INTO people (id, user_id, name, created_at, updated_at) SELECT 'p1', id, 'Ola', 1, 1 FROM users"
    );
    rawDb().exec(
      "INSERT INTO relations (id, user_id, subject_id, relation_type, object_label, created_at, updated_at) SELECT 'r1', id, 'p1', 'LIKES', 'tea', 1, 1 FROM users"
    );
    rawDb().exec(
      "INSERT INTO pending_extractions (id, user_id, subject_id, subject_name, relation_type, object_label, confidence, created_at, updated_at) SELECT 'e1', id, 'p1', 'Ola', 'LIKES', 'tea', 0.5, 1, 1 FROM users"
    );
    expect(rows("SELECT status FROM relations WHERE id = 'r1'")[0].status).toBe('current');
    const e = rows("SELECT review_status, is_conflict FROM pending_extractions WHERE id = 'e1'")[0];
    expect(e.review_status).toBe('pending');
    expect(e.is_conflict).toBe(0);
  });

  it('gives a fresh people row sane defaults', () => {
    rawDb().exec(
      "INSERT INTO people (id, user_id, name, created_at, updated_at) SELECT 'p1', id, 'Ola', 1, 1 FROM users"
    );
    const p = rows("SELECT status, entity_type, person_type, deleted_at FROM people WHERE id = 'p1'")[0];
    expect(p.status).toBe('active');
    expect(p.entity_type).toBe('person');
    expect(p.person_type).toBe('placeholder');
    expect(p.deleted_at).toBeNull();
  });
});
