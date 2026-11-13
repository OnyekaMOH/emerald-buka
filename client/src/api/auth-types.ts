/** The two roles in Emerald Buka. The SERVER decides a person's role; a browser can never choose it. */
export const USER_ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** The signed-in person as the browser sees them. No password, no hash, no token. */
export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

/** Note: no "role" field. Everyone who registers is a CUSTOMER; admins are created by the restaurant. */
export interface RegisterInput {
  fullName: string;
  email: string;
  /** Digits only, with an optional leading +, for example 08012345678 (the server requires it) */
  phone: string;
  password: string;
}

/** Mock only: ready-made accounts so you can demo the customer and admin screens. */
export interface DemoAccount {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
}
