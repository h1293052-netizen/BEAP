/** Page size for the notification and audit lists ("Load more" fetches the next page). */
export const PAGE_SIZE = 50;

/** Keyset cursor for lists ordered by (created_at desc, id desc). */
export type Cursor = { created_at: string; id: number };

/**
 * PostgREST `or` filter for rows strictly after `c` in (created_at desc, id desc)
 * order. The timestamp is double-quoted so its `:`, `.` and `+` reach the server intact.
 */
export const afterCursor = (c: Cursor) =>
  `created_at.lt."${c.created_at}",and(created_at.eq."${c.created_at}",id.lt.${c.id})`;

/** Splits a page fetched with limit PAGE_SIZE + 1 into its rows and the next cursor. */
export function toPage<T extends Cursor>(rows: T[]): { items: T[]; next: Cursor | null } {
  const items = rows.slice(0, PAGE_SIZE);
  const last = items[items.length - 1];
  return { items, next: rows.length > PAGE_SIZE && last ? { created_at: last.created_at, id: last.id } : null };
}
