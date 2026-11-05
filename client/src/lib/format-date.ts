const dateTime = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

/** formatDateTime("2026-11-03T14:05:00.000Z") gives text such as "3 Nov 2026, 3:05 pm" (in the visitor's time zone) */
export function formatDateTime(isoText: string): string {
  const date = new Date(isoText);
  return Number.isNaN(date.getTime()) ? '' : dateTime.format(date);
}
