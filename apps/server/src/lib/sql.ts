import { sql, type AnyColumn, type SQL } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

/** Escapes LIKE wildcards so user input is matched literally. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Case-insensitive (ASCII) substring match. SQLite only honours backslash escapes
 * when the ESCAPE clause is present, so it is always added.
 */
export function containsText(column: AnyColumn, term: string): SQL {
  return sql`${column} like ${`%${escapeLike(term)}%`} escape '\\'`;
}

/**
 * SQLite's implicit rowid increases with insertion order. Used as a tiebreaker for rows
 * created in the same millisecond (e.g. several activity entries in one transaction).
 */
export const insertionOrder = (table: SQLiteTable): SQL => sql`${table}.rowid`;
