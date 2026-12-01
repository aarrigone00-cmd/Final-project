import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Frontend-only dev: `npm run dev`. For /api/* locally, run `USASPENDING_MOCK=1 netlify dev`
// (serves Vite + functions on one port). Set API_PROXY to proxy /api to a running netlify dev.
const apiProxy = process.env.API_PROXY;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: apiProxy ? { proxy: { "/api": { target: apiProxy, changeOrigin: true } } } : undefined,
});
