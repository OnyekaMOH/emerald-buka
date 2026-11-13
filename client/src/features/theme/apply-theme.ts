import type { ResolvedTheme } from './theme-context';

/** The page background of each theme. Must match --background in index.css and client/index.html. */
const BROWSER_BAR_COLOR: Record<ResolvedTheme, string> = {
  light: '#f6f9f6',
  dark: '#0a120e',
};

/**
 * Puts the theme on the page:
 * - the `dark` / `light` class on <html> switches every colour token
 * - `colorScheme` makes scrollbars, form controls and the date picker match
 * - the theme-color <meta> recolours the phone's browser bar
 */
export function applyTheme(resolved: ResolvedTheme): void {
  const root = document.documentElement;
  if (root.classList.contains(resolved) && root.style.colorScheme === resolved) return;

  // Switch every colour in one frame (no half-faded page), then allow transitions again
  root.classList.add('theme-switching');
  root.classList.toggle('dark', resolved === 'dark');
  root.classList.toggle('light', resolved === 'light');
  root.style.colorScheme = resolved;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', BROWSER_BAR_COLOR[resolved]);

  // Reading a layout value makes the browser apply the new colours now, while transitions are off
  void root.offsetHeight;
  root.classList.remove('theme-switching');
}
