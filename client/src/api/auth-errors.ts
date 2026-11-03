/** A sign-in or sign-up problem whose message is safe to show to the person. */
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}
