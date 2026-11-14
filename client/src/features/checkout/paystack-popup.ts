/*
 * Opens Paystack's payment form ON TOP OF our checkout page, so the customer never leaves the site.
 *
 * What this file does NOT do: it never sends an amount, an email or a key to Paystack. The payment
 * was already set up and priced by OUR SERVER; the access code only tells Paystack's form which
 * payment to show. The card is typed inside a frame that belongs to Paystack: our page cannot read it.
 *
 * What "paid" means here: Paystack's form SAYS the customer paid. That is not proof. The checkout
 * then asks our server, and only the server's own check with Paystack creates an order.
 */

/** paid = the form reports success; cancelled = the customer closed it; unavailable = it would not open */
export type PopupOutcome = 'paid' | 'cancelled' | 'unavailable';

/** If the form is not on screen after this long, give up and use Paystack's own page instead */
const LOAD_TIMEOUT_MS = 10_000;

/** The library is loaded only when it is needed, so it is not part of every page's download */
function loadLibrary() {
  return import('@paystack/inline-js');
}

type Popup = InstanceType<Awaited<ReturnType<typeof loadLibrary>>['default']>;

/**
 * ONE pop-up for the whole visit. Making it adds Paystack's (hidden) frame to the page and starts
 * loading Paystack's payment form inside it, which is the slow part. So it is made early and reused.
 */
let popupPromise: Promise<Popup> | null = null;

function getPopup(): Promise<Popup> {
  popupPromise ??= loadLibrary().then(({ default: PaystackPop }) => new PaystackPop());
  // If it failed (offline, blocked), forget it so the next press of Pay can try again
  popupPromise.catch(() => {
    popupPromise = null;
  });
  return popupPromise;
}

/**
 * Called when the checkout opens: gets Paystack's form loading in the background so that "Pay"
 * shows it quickly. It sends Paystack nothing about the customer or the order: no payment exists yet.
 */
export function preloadPaystackPopup(): void {
  void getPopup().catch(() => {
    // Not a problem yet: payInPopup falls back to Paystack's own page if the form cannot load
  });
}

export async function payInPopup(accessCode: string): Promise<PopupOutcome> {
  let popup: Popup;
  try {
    popup = await getPopup();
  } catch {
    return 'unavailable';
  }

  return new Promise<PopupOutcome>((resolve) => {
    let finished = false;
    let timer = 0;
    const finish = (outcome: PopupOutcome) => {
      if (finished) return; // only the FIRST answer counts
      finished = true;
      window.clearTimeout(timer);
      resolve(outcome);
    };

    // The form could not show this payment. Decide FIRST, then close the form: closing it makes
    // the library report "cancelled", and a slow connection or a loading problem must never be
    // mistaken for the customer changing their mind.
    const giveUp = () => {
      finish('unavailable');
      try {
        popup.cancelTransaction(); // take the half-loaded form (or its error box) off the screen
      } catch {
        // nothing to close
      }
    };

    try {
      timer = window.setTimeout(giveUp, LOAD_TIMEOUT_MS);

      popup.resumeTransaction(accessCode, {
        // The form is on screen: from here the customer decides, so the timer stops
        onLoad: () => window.clearTimeout(timer),
        onSuccess: () => finish('paid'),
        onCancel: () => finish('cancelled'),
        onError: giveUp,
      });
    } catch {
      giveUp();
    }
  });
}
