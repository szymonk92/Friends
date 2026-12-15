import { and, eq, getTableColumns, isNull } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { randomUUID } from 'expo-crypto';
import { findConnectionProblem } from '@/lib/connections/validate';
import { db } from '@/lib/db';
import { activePeople } from '@/lib/db/filters';
import {
  connections,
  contactEvents,
  events,
  pendingExtractions,
  people,
  relations,
  stories,
} from '@/lib/db/schema';
import { tr } from '@/lib/i18n/labels';
import { normalizePersonName } from '@/lib/people/names';
import { parseJsonArray } from '@/lib/utils/json';

type Row = Record<string, unknown> & { id: string };

/**
 * Everything in the JSON backup. Left out on purpose: secrets (encrypted with a key that
 * never leaves the phone), photos, and reminders (tied to this phone's notifications).
 * The menu says so.
 */
export async function collectBackup(userId: string) {
  const live = <T extends typeof relations | typeof connections | typeof stories | typeof events | typeof contactEvents>(
    table: T
  ) => db.select().from(table as SQLiteTable).where(and(eq(table.userId, userId), isNull(table.deletedAt)));
  return {
    version: '1.1',
    exportDate: new Date().toISOString(),
    people: await db.select().from(people).where(activePeople(userId)),
    relations: await live(relations),
    connections: await live(connections),
    stories: await live(stories),
    contactEvents: await live(contactEvents),
    events: await live(events),
    pendingExtractions: await db
      .select()
      .from(pendingExtractions)
      .where(
        and(eq(pendingExtractions.userId, userId), eq(pendingExtractions.reviewStatus, 'pending'))
      ),
  };
}

/** One row from the file, checked against the table's own columns; null if it doesn't fit. */
function parseRow(table: SQLiteTable, raw: unknown): Row | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const row: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(getTableColumns(table))) {
    if (key === 'userId') continue;
    const value = source[key];
    if (value === null || value === undefined) {
      if (key === 'id' || (column.notNull && !column.hasDefault)) return null;
      continue;
    }
    if (column.dataType === 'date') {
      const date = new Date(value as string);
      if (Number.isNaN(date.getTime())) return null;
      row[key] = date;
    } else if (typeof value !== column.dataType) {
      return null;
    } else if (column.enumValues?.length && !column.enumValues.includes(value as string)) {
      return null;
    } else {
      row[key] = value;
    }
  }
  return row as Row;
}

/**
 * Merge a JSON backup into this database, all or nothing. People who already exist (same
 * id, same name, or "me") are kept and everything from the file attaches to them, so
 * restoring the same file twice adds nothing.
 */
export function restoreBackup(userId: string, json: string): { imported: number; errors: string[] } {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json);
  } catch {
    data = {};
  }
  if (!data?.version || !Array.isArray(data.people)) {
    throw new Error(tr('errors.badBackup', 'This is not an Inner Circle backup file.'));
  }

  const errors: string[] = [];
  let imported = 0;

  db.transaction((tx) => {
    const rowsOf = (table: SQLiteTable, key: string): Row[] => {
      const list = Array.isArray(data[key]) ? (data[key] as unknown[]) : [];
      const rows = list.map((raw) => parseRow(table, raw)).filter((r): r is Row => !!r);
      const bad = list.length - rows.length;
      if (bad) errors.push(tr('errors.badBackupRows', `Skipped ${bad} damaged rows (${key})`, { count: bad, table: key }));
      return rows;
    };
    /** null = already here. An id that belongs to a deleted row gets a new one. */
    const freeId = (
      table: typeof relations | typeof connections | typeof stories | typeof events | typeof contactEvents,
      id: string
    ) => {
      const existing = tx
        .select({ deletedAt: table.deletedAt })
        .from(table as SQLiteTable)
        .where(eq(table.id, id))
        .get();
      if (!existing) return id;
      return existing.deletedAt ? randomUUID() : null;
    };

    // --- people ---
    const personId = new Map<string, string>();
    const known = tx.select().from(people).where(activePeople(userId)).all();
    const byId = new Set(known.map((p) => p.id));
    const byName = new Map(known.map((p) => [normalizePersonName(p.name), p.id]));
    const me = known.find((p) => p.personType === 'self')?.id;
    for (const row of rowsOf(people, 'people')) {
      const name = String(row.name);
      const existing = byId.has(row.id)
        ? row.id
        : row.personType === 'self' && me
          ? me
          : byName.get(normalizePersonName(name));
      if (existing) {
        personId.set(row.id, existing);
        if (existing !== me && existing !== row.id) {
          errors.push(tr('errors.importMerged', `"${name}" already exists, details were added to them`, { name }));
        }
        continue;
      }
      const taken = tx.select({ id: people.id }).from(people).where(eq(people.id, row.id)).get();
      const id = taken ? randomUUID() : row.id;
      tx.insert(people)
        .values({ ...row, id, userId, photoId: null, deletedAt: null } as typeof people.$inferInsert)
        .run();
      personId.set(row.id, id);
      byId.add(id);
      byName.set(normalizePersonName(name), id);
      imported++;
    }
    const person = (id: unknown) => personId.get(String(id));
    const personList = (json: unknown) =>
      JSON.stringify(parseJsonArray<string>(json as string | null).flatMap((id) => person(id) ?? []));

    // --- facts ---
    const relationId = new Map<string, string>();
    const factKey = (r: { subjectId: unknown; relationType: unknown; objectLabel: unknown; status: unknown }) =>
      [r.subjectId, r.relationType, normalizePersonName(String(r.objectLabel)), r.status ?? 'current'].join('|');
    const facts = new Map(
      tx
        .select()
        .from(relations)
        .where(and(eq(relations.userId, userId), isNull(relations.deletedAt)))
        .all()
        .map((r) => [factKey(r), r.id])
    );
    for (const row of rowsOf(relations, 'relations')) {
      const subjectId = person(row.subjectId);
      if (!subjectId) continue;
      const fact = { ...row, subjectId } as unknown as typeof relations.$inferInsert;
      const same = facts.get(factKey(fact as Parameters<typeof factKey>[0]));
      const id = same ? null : freeId(relations, row.id);
      relationId.set(row.id, same ?? id ?? row.id);
      if (!id) continue;
      tx.insert(relations)
        .values({ ...fact, id, userId, objectId: person(row.objectId) ?? null, deletedAt: null })
        .run();
      imported++;
    }

    // --- connections ---
    const links: (typeof connections.$inferInsert)[] = tx
      .select()
      .from(connections)
      .where(and(eq(connections.userId, userId), isNull(connections.deletedAt)))
      .all();
    for (const row of rowsOf(connections, 'connections')) {
      const person1Id = person(row.person1Id);
      const person2Id = person(row.person2Id);
      const id = freeId(connections, row.id);
      if (!person1Id || !person2Id || !id) continue;
      const link = { ...row, id, userId, person1Id, person2Id, deletedAt: null } as typeof connections.$inferInsert;
      if (findConnectionProblem(link as Parameters<typeof findConnectionProblem>[0], links as Parameters<typeof findConnectionProblem>[1])) continue;
      tx.insert(connections).values(link).run();
      links.push(link);
      imported++;
    }

    // --- stories ---
    const storyId = new Map<string, string>();
    for (const row of rowsOf(stories, 'stories')) {
      const id = freeId(stories, row.id);
      storyId.set(row.id, id ?? row.id);
      if (!id) continue;
      tx.insert(stories)
        .values({
          ...row,
          id,
          userId,
          peopleIds: row.peopleIds ? personList(row.peopleIds) : null,
          deletedAt: null,
        } as typeof stories.$inferInsert)
        .run();
      imported++;
    }

    // --- timeline ---
    for (const row of rowsOf(contactEvents, 'contactEvents')) {
      const subject = person(row.personId);
      const id = freeId(contactEvents, row.id);
      if (!subject || !id) continue;
      tx.insert(contactEvents)
        .values({ ...row, id, userId, personId: subject, deletedAt: null } as typeof contactEvents.$inferInsert)
        .run();
      imported++;
    }

    // --- parties and trips ---
    for (const row of rowsOf(events, 'events')) {
      const id = freeId(events, row.id);
      if (!id) continue;
      tx.insert(events)
        .values({
          ...row,
          id,
          userId,
          guestIds: row.guestIds ? personList(row.guestIds) : null,
          deletedAt: null,
        } as typeof events.$inferInsert)
        .run();
      imported++;
    }

    // --- review queue ---
    for (const row of rowsOf(pendingExtractions, 'pendingExtractions')) {
      const subjectId = person(row.subjectId);
      const here = tx
        .select({ id: pendingExtractions.id })
        .from(pendingExtractions)
        .where(eq(pendingExtractions.id, row.id))
        .get();
      if (!subjectId || here) continue;
      tx.insert(pendingExtractions)
        .values({
          ...row,
          userId,
          subjectId,
          storyId: storyId.get(String(row.storyId)) ?? null,
          conflictingRelationId: relationId.get(String(row.conflictingRelationId)) ?? null,
        } as unknown as typeof pendingExtractions.$inferInsert)
        .run();
      imported++;
    }
  });

  return { imported, errors };
}
