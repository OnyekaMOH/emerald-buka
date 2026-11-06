import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * After the person moves to a NEW page, put keyboard and screen reader focus on the main area.
 * Without this, focus stays on the link that was clicked (now gone), and a screen reader says nothing.
 * It ignores: the first load, #hash links, and changes that only touch the part after "?"
 * (so typing in the menu filters never steals focus).
 */
export function RouteFocus() {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
