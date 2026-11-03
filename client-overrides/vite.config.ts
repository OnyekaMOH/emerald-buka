import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The browser talks to /api on the SAME origin; Vite forwards it to Express (port 4000).
    proxy: { "/api": "http://localhost:4000" },
  },
});
