export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
export const monthKey = (d: Date) => d.toISOString().slice(0, 7);

/** First day of the month `offset` months from `d` (UTC). */
export function startOfMonth(d: Date, offset = 0): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1));
}

/** Last `n` month keys ending with the month of `d`, oldest first. */
export function lastMonths(d: Date, n: number): string[] {
  return Array.from({ length: n }, (_, i) => monthKey(startOfMonth(d, i - n + 1)));
}
