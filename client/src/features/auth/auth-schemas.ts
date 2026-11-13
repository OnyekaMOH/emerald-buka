import { z } from 'zod';
import { isValidNigerianPhone } from '../../lib/phone';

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
 * The server accepts 8 to 128 characters. The form stops at 72, which is inside that range.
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
    // 60 is the server's limit for a name
    fullName: z.string().trim().min(2, 'Enter your full name').max(60, 'That name is too long'),
    email: emailRule,
    phone: z
      .string()
      .trim()
      .refine(
        isValidNigerianPhone,
        'Enter a valid Nigerian phone number, for example 0801 234 5678',
      ),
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
  phone: '',
  password: '',
  confirmPassword: '',
};
