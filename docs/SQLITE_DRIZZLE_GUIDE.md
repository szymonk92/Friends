# SQLite + Drizzle ORM — Expo Mobile Guide

**Stack:** `expo-sqlite ~58` + `drizzle-orm ^0.45` (query builder and types) + `drizzle-kit ^0.31` (generation only, see Migrations)

---

## Setup

### Database client (`lib/db/index.ts`)

```typescript
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import * as schema from './schema';

const expoDb = openDatabaseSync('friends.db');
export const db = drizzle(expoDb, { schema });
```

> ⚠️ Do NOT use `expo-sqlite/next` — that was removed in Expo SDK 54. Import directly from `expo-sqlite`.

### Drizzle config (`drizzle.config.ts`)

```typescript
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './lib/db/schema.ts',
  out: './lib/db/migrations',
  dialect: 'sqlite',
  driver: 'expo',
});
```

---

## Schema patterns

Source of truth: [`lib/db/schema.ts`](../friends-mobile/lib/db/schema.ts)

### Standard table skeleton

```typescript
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const people = sqliteTable('people', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  // ... fields
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
    .$defaultFn(() => new Date()).$onUpdateFn(() => new Date()),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }), // soft delete
}, (t) => [
  index('people_name_idx').on(t.name),
]);
```

Key conventions:
- **UUIDs** for all primary keys (`crypto.randomUUID()`)
- **Timestamps** as `integer` with `{ mode: 'timestamp' }`
- **Soft deletes** via `deletedAt` (filter `isNull(table.deletedAt)`)
- **Indexes** defined inline in the table callback

---

## Migrations

**The app does not run drizzle-kit migrations.** At startup `app/_layout.tsx` calls `runMigrations()` (`lib/db/migrate.ts`), which calls `initializeDatabase()` in `lib/db/index.ts`. That function:

1. runs hand-written `CREATE TABLE IF NOT EXISTS ...` for all 15 tables, and
2. adds newer columns with `ALTER TABLE ... ADD COLUMN ...` inside `try { } catch { }` (a duplicate-column error means it already exists), then
3. creates the quiz index and the local user and "Me" person.

`schema.ts` (Drizzle) describes the same tables for typed queries, but it does not create anything. The two files in `lib/db/migrations/` (`npm run db:generate` output) are never applied and are out of date.

### To add a column

1. Add it to `lib/db/schema.ts`.
2. Add `ALTER TABLE <t> ADD COLUMN ...` to the matching try/catch list in `initializeDatabase()`, and to that table's `CREATE TABLE` for fresh installs.
3. Give it a default or make it nullable (existing rows are not rewritten).
4. Update export/import (`hooks/useDataExport.ts`) if the column should travel with exports.

Renaming or dropping columns is not handled by this scheme; add a new column and stop reading the old one.

---

## Common query patterns

```typescript
import { eq, and, isNull, desc, like } from 'drizzle-orm';
import { db } from '@/lib/db';
import { people } from '@/lib/db/schema';

// Select (exclude soft-deleted)
const all = await db.select().from(people)
  .where(isNull(people.deletedAt))
  .orderBy(desc(people.createdAt));

// Filter
const person = await db.query.people.findFirst({
  where: (p, { eq }) => eq(p.id, id),
});

// Insert
await db.insert(people).values({
  id: crypto.randomUUID(),
  name: 'Alice',
});

// Update
await db.update(people)
  .set({ name: 'Alice B.', updatedAt: new Date() })
  .where(eq(people.id, id));

// Soft delete
await db.update(people)
  .set({ deletedAt: new Date() })
  .where(eq(people.id, id));
```

## Transactions

```typescript
await db.transaction(async (tx) => {
  await tx.insert(stories).values({ ... });
  await tx.update(people).set({ updatedAt: new Date() }).where(...);
});
```

---

## Relational queries

```typescript
// Define relations in schema.ts
export const peopleRelations = relations(people, ({ many }) => ({
  stories: many(storyPeople),
}));

// Use with db.query
const withStories = await db.query.people.findMany({
  with: { stories: { with: { story: true } } },
  where: (p, { isNull }) => isNull(p.deletedAt),
});
```

---

## Current schema (15 tables)

See [`DATABASE_SCHEMA_FINAL.md`](DATABASE_SCHEMA_FINAL.md) for the table reference or read [`lib/db/schema.ts`](../friends-mobile/lib/db/schema.ts) directly.

| Group | Tables |
|-------|--------|
| Auth | `users`, `magic_link_tokens`, `sessions` |
| Core data | `people`, `connections`, `relations`, `stories`, `secrets`, `contact_events`, `relationship_history`, `events`, `files`, `pending_extractions` |
| App state | `quiz_dismissals`, `reminders` |
