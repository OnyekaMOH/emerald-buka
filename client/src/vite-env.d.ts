/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (demo data in the browser) or "real" (the Express server). Anything else means mock. */
  readonly VITE_API_MODE?: string;
  /** Optional. Where the API lives. Leave it out in development: the Vite proxy handles /api/v1. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
