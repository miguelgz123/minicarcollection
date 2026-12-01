import type { DatabaseSync } from 'node:sqlite';
import { openDb } from './dbcore.mjs';

const g = globalThis as unknown as { __hwdb?: DatabaseSync };
export const db: DatabaseSync = g.__hwdb ?? (g.__hwdb = openDb());

type P = string | number | null;
export function all<T>(sql: string, ...params: P[]): T[] {
  return db.prepare(sql).all(...params) as T[];
}
export function get<T>(sql: string, ...params: P[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}
export function run(sql: string, ...params: P[]) {
  return db.prepare(sql).run(...params);
}
export function tx<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
