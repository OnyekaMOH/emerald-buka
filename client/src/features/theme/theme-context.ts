import { createContext } from 'react';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** Must match the key in client/index.html */
export const THEME_STORAGE_KEY = 'emerald-buka-theme';

export const THEMES: readonly Theme[] = ['light', 'dark', 'system'];

/** Type guard: true only for the three allowed words */
export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export interface ThemeContextValue {
  /** What the user chose */
  theme: Theme;
  /** What is actually showing right now (system is resolved to light or dark) */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
}

export const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
