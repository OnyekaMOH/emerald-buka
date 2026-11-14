/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional. Where the API lives. Leave it out in development: the Vite proxy handles /api/v1. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
