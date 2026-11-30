const MIN_GAP_MS = 60_000; // one email at a time: at least 60 seconds between reset emails
const WINDOW_MS = 60 * 60_000; // the hour that the next limit counts over
const MAX_PER_WINDOW = 3; // at most 3 reset emails per address per hour

/**
 * Counts reset requests per email address, in memory (the same caveat as the other limits: a
 * restart clears the counts). Every request counts, whether or not the address has an account,
 * so the limit also slows down anyone trying many addresses.
 */
export class ResetEmailLimiter {
  private history = new Map<string, number[]>();

  constructor(private now: () => number = Date.now) {}

  /** null = allowed (and recorded). A string = the message to show the person. */
  check(email: string): string | null {
    const time = this.now();
    const recent = (this.history.get(email) ?? []).filter((at) => time - at < WINDOW_MS);
    const last = recent[recent.length - 1];

    if (last !== undefined && time - last < MIN_GAP_MS) {
      const seconds = Math.ceil((MIN_GAP_MS - (time - last)) / 1000);
      return `Please wait ${seconds} seconds before asking for another reset email.`;
    }
    if (recent.length >= MAX_PER_WINDOW) {
      const first = recent[0] ?? time;
      const minutes = Math.ceil((first + WINDOW_MS - time) / 60_000);
      return `Too many reset requests for this email. Try again in about ${minutes} minutes.`;
    }

    recent.push(time);
    this.history.set(email, recent);
    return null;
  }
}

export const resetEmailLimiter = new ResetEmailLimiter();
