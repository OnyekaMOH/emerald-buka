import { useEffect, useState } from 'react';

/**
 * The current time, refreshed every so often, for text such as "12 min ago".
 * Without it that text would only change when something else redraws the page.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}
