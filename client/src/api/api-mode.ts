/*
 * The mock/real switch (decision D227).
 *   VITE_API_MODE=mock  -> every api/*.ts function uses the demo data in the browser (no server needed)
 *   VITE_API_MODE=real  -> every api/*.ts function that has been integrated talks to the server
 * Anything other than the exact word "real" means mock, so a typo can never half-switch the app.
 * Vite reads .env files only when it starts: restart `npm run dev -w client` after changing the mode.
 */
export type ApiMode = 'mock' | 'real';

export const API_MODE: ApiMode = import.meta.env.VITE_API_MODE === 'real' ? 'real' : 'mock';

/** True when the app should talk to the real server */
export const USE_REAL_API = API_MODE === 'real';
