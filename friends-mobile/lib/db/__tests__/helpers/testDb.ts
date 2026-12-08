import { rawDb } from './expo-sqlite-shim';

export type SqlRow = Record<string, unknown>;

/** Run a raw read query and return plain row objects. */
export function rows(sql: string, ...params: Array<string | number | null>): SqlRow[] {
  return rawDb()
    .prepare(sql)
    .all(...params)
    .map((r) => ({ ...r }));
}

export function tableNames(): string[] {
  return rows("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .map((r) => String(r.name))
    .sort();
}

export function columnNames(table: string): string[] {
  return rows(`PRAGMA table_info(${table})`).map((r) => String(r.name));
}

export function count(table: string, where = '1=1'): number {
  return Number(rows(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`)[0].n);
}
