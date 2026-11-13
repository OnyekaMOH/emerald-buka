import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { applyTheme } from './apply-theme';
import {
  THEME_STORAGE_KEY,
  ThemeContext,
  isTheme,
  type ResolvedTheme,
  type Theme,
  type ThemeContextValue,
} from './theme-context';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** localStorage is untrusted input (users can edit it) and may be blocked, so validate and guard. */
function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(saved) ? saved : 'system';
  } catch {
    return 'system'; // storage blocked: the app must still load
  }
}

function getSystemPrefersDark(): boolean {
  // Very old browsers have no matchMedia: treat them as light
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

/** One small function: theme + device setting -> light or dark */
function resolveTheme(theme: Theme, systemPrefersDark: boolean): ResolvedTheme {
  if (theme === 'system') return systemPrefersDark ? 'dark' : 'light';
  return theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemPrefersDark);

  // Follow the device setting while the app is open. The cleanup removes the listener.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);

    // Safari 13 and older only know the older addListener / removeListener names
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    }
    media.addListener(onChange);
    return () => media.removeListener(onChange);
  }, []);

  // Another tab changed the theme: follow it, so every open tab looks the same.
  // (The "storage" event only fires in the OTHER tabs, never in the one that made the change.)
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      setThemeState(isTheme(event.newValue) ? event.newValue : 'system');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const resolvedTheme = resolveTheme(theme, systemPrefersDark);

  // Apply to the <html> element (class, color-scheme and the phone's browser-bar colour)
  useEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = useCallback((next: Theme) => {
    if (!isTheme(next)) return; // defensive: never store anything else
    setThemeState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // storage blocked or full: the choice still works for this session
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
