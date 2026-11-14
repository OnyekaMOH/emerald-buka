/**
 * Before the real server was connected, the app kept a stand-in "database" in this browser.
 * Those leftovers are useless now and one of them held demo account details, so they are removed
 * once, quietly, when the app starts. The cart and the theme choice are NOT touched.
 */
const LEGACY_KEYS = [
  'emerald-buka-mock-users',
  'emerald-buka-mock-session',
  'emerald-buka-mock-orders',
  'emerald-buka-mock-menu',
] as const;

export function removeLegacyDemoData(): void {
  try {
    for (const key of LEGACY_KEYS) localStorage.removeItem(key);
  } catch {
    // Storage is blocked (private window, strict settings): there is nothing to remove
  }
}
