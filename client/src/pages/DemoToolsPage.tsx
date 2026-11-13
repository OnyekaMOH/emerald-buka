import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Container } from '../components/layout/Container';
import { buttonStyles } from '../components/ui/button-styles';

/*
 * A tool for PRESENTATIONS. Address: /demo (there is no link to it on purpose).
 * It clears the demo data saved in THIS browser (cart, orders, admin menu changes, sign-in...)
 * so every presentation starts from the same clean state. It never touches anyone else's browser.
 * Remove this page and its route before the real launch (Phase 7).
 */

const DEMO_KEY_PREFIX = 'emerald-buka-';
/** The light / dark choice is a preference, not demo data, so we keep it */
const KEEP_KEYS = ['emerald-buka-theme'];

function listDemoKeys(): string[] {
  try {
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith(DEMO_KEY_PREFIX) && !KEEP_KEYS.includes(key)) keys.push(key);
    }
    return keys.sort();
  } catch {
    return []; // storage blocked
  }
}

function clearDemoKeys(keys: string[]): void {
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage blocked: nothing we can do.
    }
  }
}

export function DemoToolsPage() {
  // Read once when the page opens: this is what the button will clear
  const [keys] = useState(listDemoKeys);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Demo tools | Emerald Buka';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const reset = () => {
    clearDemoKeys(keys);
    // A full reload also empties the memory the app keeps while it runs
    window.location.assign('/');
  };

  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto max-w-xl space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold sm:text-4xl">Demo tools</h1>
          <p className="text-muted-foreground">
            Start your presentation from a clean slate. This clears the demo data saved in this
            browser only: the cart, placed orders, changes made in the admin menu, and the demo
            sign-in.
          </p>
        </header>

        <section
          aria-labelledby="keys-heading"
          className="space-y-3 rounded-2xl border bg-card p-5"
        >
          <h2 id="keys-heading" className="text-lg font-bold">
            What will be cleared
          </h2>
          {keys.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing to clear. This browser is already clean.
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {keys.map((key) => (
                <li key={key}>
                  <code className="rounded bg-muted px-1.5 py-0.5">{key}</code>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">Your light or dark mode choice is kept.</p>
        </section>

        {confirming ? (
          <div
            role="group"
            aria-label="Confirm the reset"
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4"
          >
            <p className="text-sm font-semibold">This cannot be undone. Reset now?</p>
            <button
              type="button"
              onClick={reset}
              className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground transition-opacity hover:opacity-90"
            >
              Yes, reset the demo
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              Keep my data
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={keys.length === 0}
            onClick={() => setConfirming(true)}
            className={buttonStyles({ size: 'lg', className: 'disabled:opacity-50' })}
          >
            Reset demo data
          </button>
        )}

        <p>
          <Link to="/" className="text-sm font-semibold text-primary hover:underline">
            Back to the home page
          </Link>
        </p>
      </div>
    </Container>
  );
}
