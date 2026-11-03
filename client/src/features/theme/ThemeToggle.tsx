import { Monitor, Moon, Sun } from 'lucide-react';
import type { Theme } from './theme-context';
import { useTheme } from './useTheme';

const NEXT: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' };
const LABEL: Record<Theme, string> = {
  light: 'light theme',
  dark: 'dark theme',
  system: 'system theme',
};
const ICON = { light: Sun, dark: Moon, system: Monitor } as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const next = NEXT[theme];
  const Icon = ICON[theme];

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${LABEL[next]}`}
      title={`Theme: ${theme}. Click for ${next}.`}
      className="inline-flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
