import { useState } from 'react';
import { PLACEHOLDER_CATEGORIES, PLACEHOLDER_MEALS, DELIVERY_FEE, calcPoints } from '@buka/shared';

export default function App() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {
      /* storage can be blocked; the toggle still works for this visit */
    }
    setDark(next);
  }

  return (
    <div className="min-h-screen bg-white p-6 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="mx-auto flex max-w-3xl items-center justify-between">
        <h1 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">Emerald Buka</h1>
        <button
          onClick={toggleTheme}
          className="rounded-lg border border-stone-300 px-3 py-2 text-sm dark:border-stone-700"
        >
          {dark ? 'Switch to light' : 'Switch to dark'}
        </button>
      </header>
      <main className="mx-auto mt-8 max-w-3xl space-y-2">
        <p>
          {PLACEHOLDER_CATEGORIES.length} categories, {PLACEHOLDER_MEALS.length} placeholder meals.
        </p>
        <p>
          Rider fee: ₦{DELIVERY_FEE}. A ₦1,950 order earns {calcPoints(1950)} points.
        </p>
      </main>
    </div>
  );
}
