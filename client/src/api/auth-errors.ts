/** A sign-in or sign-up problem whose message is safe to show to the person. */
export class AuthError extends Error {
  /** Set for the problems a screen treats specially, for example INVALID_CREDENTIALS or EMAIL_NOT_REGISTERED */
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}
