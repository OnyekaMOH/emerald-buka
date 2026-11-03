import axios from "axios";

/**
 * The one Axios instance for the whole app.
 * - withCredentials: lets the browser send the httpOnly auth cookies (Phase 4 Step 6 onward).
 *   This requires strict CORS on the server and CSRF protection (Phase 5).
 * - timeout: never wait forever on a slow server.
 * - No Authorization header and no token in localStorage: tokens live in httpOnly cookies.
 */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:4000/api",
  withCredentials: true,
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});
