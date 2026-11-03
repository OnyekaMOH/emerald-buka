import { AuthError } from '../api/auth-errors';
import { USER_ROLES } from '../api/auth-types';
import type { AuthUser, DemoAccount, LoginInput, RegisterInput, UserRole } from '../api/auth-types';

/*
 * MOCK ONLY. This file stands in for the server's accounts and its login cookie.
 * - Passwords are NEVER stored as typed. Each is turned into a salted hash (PBKDF2) first, the way a
 *   real server stores them. (The real server will use argon2 or bcrypt.)
 * - The "session" is only the account id, a stand-in for the httpOnly cookie a real server sets.
 *   The rest of the app never reads it: it asks api/auth.ts "who am I?" instead, exactly as it will later.
 * - Everything read back from localStorage is checked field by field, because anyone can edit it.
 * - Do not type a real password while demoing.
 */

const USERS_KEY = 'emerald-buka-mock-users';
const SESSION_KEY = 'emerald-buka-mock-session';
const PBKDF2_ITERATIONS = 100_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUPLICATE_EMAIL_MESSAGE =
  'An account with this email already exists. Try logging in instead.';

/** Fake accounts for the presentation. example.com is a reserved domain that never reaches a real inbox. */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    fullName: 'Demo Customer',
    email: 'customer@example.com',
    password: 'Customer123',
    role: 'CUSTOMER',
  },
  { fullName: 'Demo Admin', email: 'admin@example.com', password: 'Admin12345', role: 'ADMIN' },
];

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  passwordSalt: string;
  passwordHash: string;
}

/** Fallbacks if localStorage is blocked: accounts and sign-in still work until the tab is closed */
let memoryUsers: StoredUser[] = [];
let memorySessionId: string | null = null;
let seedPromise: Promise<void> | null = null;

/** Used to do the same slow work for an unknown email, so timing never reveals which emails exist */
const DUMMY_SALT = new Uint8Array(16);

// ---------- Reading and checking stored data ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

function parseUser(value: unknown): StoredUser | null {
  if (!isRecord(value)) return null;
  const { id, fullName, email, role, passwordSalt, passwordHash } = value;
  if (typeof id !== 'string' || typeof fullName !== 'string' || typeof email !== 'string')
    return null;
  if (typeof passwordSalt !== 'string' || typeof passwordHash !== 'string') return null;
  if (!isRole(role)) return null;
  return { id, fullName, email, role, passwordSalt, passwordHash };
}

function loadUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return memoryUsers;
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];

    const users: StoredUser[] = [];
    for (const candidate of data) {
      const user = parseUser(candidate);
      if (user) users.push(user);
    }
    return users;
  } catch {
    return memoryUsers; // storage blocked, or the text was not valid JSON
  }
}

function saveUsers(users: StoredUser[]): void {
  memoryUsers = users;
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Storage full or blocked: the in-memory copy above still works for this visit.
  }
}

function loadSessionId(): string | null {
  try {
    const id = localStorage.getItem(SESSION_KEY);
    return id !== null && id !== '' ? id : null;
  } catch {
    return memorySessionId;
  }
}

function saveSessionId(id: string | null): void {
  memorySessionId = id;
  try {
    if (id === null) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, id);
  } catch {
    // Storage blocked: the in-memory copy above still works for this visit.
  }
}

// ---------- Password hashing (browser Web Crypto; works on https and on localhost) ----------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(text: string) {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}

async function derivePasswordHash(password: string, salt: BufferSource): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

/** Compares two texts without stopping at the first difference */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
}

function readSalt(user: StoredUser | undefined) {
  if (!user) return DUMMY_SALT;
  try {
    return base64ToBytes(user.passwordSalt);
  } catch {
    return null; // the stored salt was damaged
  }
}

async function passwordMatches(user: StoredUser | undefined, password: string): Promise<boolean> {
  const salt = readSalt(user);
  if (salt === null) return false;
  const hash = await derivePasswordHash(password, salt);
  return user !== undefined && safeEqual(hash, user.passwordHash);
}

// ---------- Accounts ----------

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isAcceptablePassword(password: string): boolean {
  return (
    password.length >= 8 &&
    password.length <= 72 &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}

function toAuthUser(user: StoredUser): AuthUser {
  // Only these four fields ever leave this file: never the salt or the hash
  return { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
}

async function createStoredUser(input: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<StoredUser> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {
    id: `usr_${crypto.randomUUID()}`,
    fullName: input.fullName.trim(),
    email: normalizeEmail(input.email),
    role: input.role,
    passwordSalt: bytesToBase64(salt),
    passwordHash: await derivePasswordHash(input.password, salt),
  };
}

async function seedDemoUsers(): Promise<void> {
  const existing = loadUsers();
  const missing = DEMO_ACCOUNTS.filter(
    (account) => !existing.some((user) => user.email === account.email),
  );
  if (missing.length === 0) return;

  const created = await Promise.all(missing.map((account) => createStoredUser(account)));
  saveUsers([...loadUsers(), ...created]); // load again: someone may have registered meanwhile
}

function ensureDemoUsers(): Promise<void> {
  seedPromise ??= seedDemoUsers().catch((error: unknown) => {
    seedPromise = null; // allow a retry on the next call
    throw error;
  });
  return seedPromise;
}

// ---------- What api/auth.ts calls ----------

export async function mockCurrentUser(): Promise<AuthUser | null> {
  await ensureDemoUsers();
  const sessionId = loadSessionId();
  if (sessionId === null) return null;

  const user = loadUsers().find((candidate) => candidate.id === sessionId);
  if (!user) {
    saveSessionId(null); // the account no longer exists
    return null;
  }
  return toAuthUser(user);
}

export async function mockLogin(input: LoginInput): Promise<AuthUser> {
  await ensureDemoUsers();
  const email = normalizeEmail(input.email);
  const user = loadUsers().find((candidate) => candidate.email === email);

  // The slow hash runs even when the email is unknown, and the message is the same for both problems:
  // an attacker must not learn which emails have accounts.
  const matches = await passwordMatches(user, input.password);
  if (!user || !matches) throw new AuthError('Incorrect email or password.');

  saveSessionId(user.id);
  return toAuthUser(user);
}

export async function mockRegister(input: RegisterInput): Promise<AuthUser> {
  await ensureDemoUsers();
  const email = normalizeEmail(input.email);
  const fullName = input.fullName.trim();

  // The server validates everything again (the browser form is only for convenience)
  if (
    fullName.length < 2 ||
    fullName.length > 80 ||
    !EMAIL_PATTERN.test(email) ||
    !isAcceptablePassword(input.password)
  ) {
    throw new AuthError('Please check your details and try again.');
  }
  if (loadUsers().some((candidate) => candidate.email === email)) {
    throw new AuthError(DUPLICATE_EMAIL_MESSAGE);
  }

  // The role is ALWAYS CUSTOMER here. Nothing the browser sends can make someone an admin.
  const user = await createStoredUser({
    fullName,
    email,
    password: input.password,
    role: 'CUSTOMER',
  });

  // Check again after the slow hash: two tabs could have registered the same email at the same moment
  const users = loadUsers();
  if (users.some((candidate) => candidate.email === email)) {
    throw new AuthError(DUPLICATE_EMAIL_MESSAGE);
  }
  saveUsers([...users, user]);
  saveSessionId(user.id);
  return toAuthUser(user);
}

export function mockLogout(): void {
  saveSessionId(null);
}
