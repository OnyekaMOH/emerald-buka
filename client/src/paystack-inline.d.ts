/*
 * Paystack's pop-up library ships without TypeScript types, so the small part we use is described
 * here. Checked against the library's own code and README (version 2.28.0).
 */
declare module '@paystack/inline-js' {
  export interface PaystackPopupCallbacks {
    /** The payment form is on screen and ready */
    onLoad?: (details: unknown) => void;
    /** Paystack says the customer paid. OUR SERVER still confirms it before any order exists. */
    onSuccess?: (transaction: { reference: string }) => void;
    /** The customer closed the form without paying */
    onCancel?: () => void;
    /** The payment could not be loaded into the form */
    onError?: (error: { message?: string }) => void;
  }

  export default class PaystackPop {
    /** Continues a payment that our server already set up (the access code comes from the server) */
    resumeTransaction(accessCode: string, callbacks?: PaystackPopupCallbacks): unknown;
    /** Closes the form. With no argument it closes the payment that is open. */
    cancelTransaction(idOrTransaction?: unknown): void;
  }
}
