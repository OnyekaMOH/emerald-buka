const dateTime = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

/** formatDateTime("2026-11-03T14:05:00.000Z") gives text such as "3 Nov 2026, 3:05 pm" (in the visitor's time zone) */
export function formatDateTime(isoText: string): string {
  const date = new Date(isoText);
  return Number.isNaN(date.getTime()) ? '' : dateTime.format(date);
}

/**
 * How long ago something happened, for the kitchen: "just now", "12 min ago", "1 hr 5 min ago".
 * Returns '' for a bad date or anything older than a day (the full date is shown beside it anyway).
 * `now` is passed in so the same inputs always give the same answer.
 */
export function formatTimeAgo(isoText: string, now: number): string {
  const then = new Date(isoText).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes >= 24 * 60) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr ago` : `${hours} hr ${rest} min ago`;
}
