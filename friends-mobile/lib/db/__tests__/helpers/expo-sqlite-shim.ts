/**
 * Stand-in for `expo-sqlite` backed by Node's built-in SQLite (`node:sqlite`), so tests
 * run the app's real SQL (`initializeDatabase`) and real Drizzle queries against a real
 * SQLite engine. Implements only what `drizzle-orm/expo-sqlite` and `lib/db/index.ts` call.
 *
 * Use in a test file:  jest.mock('expo-sqlite', () => require('./helpers/expo-sqlite-shim'));
 * and call `resetDb()` in `beforeEach` for a fresh in-memory database.
 */
import { DatabaseSync } from 'node:sqlite';

// Like on the phone: expo-sqlite leaves foreign keys off, node:sqlite turns them on.
const open = () => new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
let inner = open();

/** Throw away every table and row: a brand new empty database. */
export function resetDb(): void {
  inner.close();
  inner = open();
}

/** Direct access for assertions (PRAGMA, sqlite_master, hostile raw checks). */
export function rawDb(): DatabaseSync {
  return inner;
}

type Params = unknown[];
const bind = (params: Params | undefined) =>
  (params ?? []) as Array<string | number | bigint | null | Uint8Array>;

const client = {
  execSync(sql: string) {
    inner.exec(sql);
  },
  prepareSync(sql: string) {
    return {
      executeSync(params?: Params) {
        const st = inner.prepare(sql);
        if (st.columns().length > 0) {
          const rows = st.all(...bind(params));
          return {
            changes: rows.length,
            lastInsertRowId: 0,
            getAllSync: () => rows,
            getFirstSync: () => rows[0] ?? null,
          };
        }
        const res = st.run(...bind(params));
        return {
          changes: Number(res.changes),
          lastInsertRowId: Number(res.lastInsertRowid),
          getAllSync: () => [],
          getFirstSync: () => null,
        };
      },
      executeForRawResultSync(params?: Params) {
        const st = inner.prepare(sql);
        st.setReturnArrays(true);
        const rows = st.all(...bind(params));
        return { getAllSync: () => rows };
      },
      finalizeSync() {},
    };
  },
};

export function openDatabaseSync(_name?: string) {
  return client;
}
