import { z } from 'zod';

/*
 * Rules for the login and register FORMS. They help people fix mistakes quickly (UX only).
 * The server checks everything again, because anyone can bypass a browser form.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emailRule = z
  .string()
  .trim()
  .min(1, 'Enter your email address')
  .max(254, 'That email address is too long')
  .regex(EMAIL_PATTERN, 'Enter a valid email address, for example name@example.com');

/**
 * 72 is the longest password the common bcrypt hashing method accepts, so we set the same limit
 * now and the real server can use either bcrypt or argon2 later without surprises.
 * Passwords are NOT trimmed: spaces can be part of a password.
 */
const newPasswordRule = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use 72 characters or fewer')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

export const loginSchema = z.object({
  email: emailRule,
  password: z.string().min(1, 'Enter your password').max(72, 'That password is too long'),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(80, 'That name is too long'),
    email: emailRule,
    password: newPasswordRule,
    confirmPassword: z.string().min(1, 'Type your password again'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'The two passwords do not match',
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;

export const loginDefaults: LoginFormValues = { email: '', password: '' };

export const registerDefaults: RegisterFormValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
};
