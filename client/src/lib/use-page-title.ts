import { useEffect } from 'react';

/** Puts the page name in the browser tab, and restores the old title when leaving the page */
export function usePageTitle(title: string): void {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | Emerald Buka`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);
}
