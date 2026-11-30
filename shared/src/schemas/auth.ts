import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);

// Deliberately loose: digits, +, spaces, brackets, dashes. Do not over-engineer phone numbers.
export const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(20)
  .regex(/^[0-9+\s()-]+$/, 'Enter a valid phone number');

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1).max(128), // strength rules only on register
  })
  .strict(); // .strict() = reject unknown keys

// Notice: there is NO "role" field. .strict() rejects it if an attacker sends one (mass assignment).
export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    email,
    phone: phoneSchema,
    password: z.string().min(8).max(128),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;

/** Sign-in: the Firebase ID token proves the password was right. The password itself is never sent here. */
export const firebaseLoginSchema = z
  .object({
    idToken: z.string().min(20).max(8000),
  })
  .strict();

/** Asks whether a reset email may be sent to this address */
export const resetCheckSchema = z
  .object({
    email,
  })
  .strict();

export type FirebaseLoginInput = z.infer<typeof firebaseLoginSchema>;
export type ResetCheckInput = z.infer<typeof resetCheckSchema>;
