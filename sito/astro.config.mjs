import { defineConfig } from "astro/config";
import react from "@astrojs/react";

/* Indirizzo del sito. Su GitHub Pages li passa l'azione .github/workflows/pages.yml
   (es. SITO_URL=https://nome.github.io, SITO_BASE=/la-vespa). In locale il sito sta alla radice. */
const SITO_URL = process.env.SITO_URL || "http://localhost:4321";
const SITO_BASE = process.env.SITO_BASE || "/";

export default defineConfig({
  site: SITO_URL,
  base: SITO_BASE,
  integrations: [react()],
  build: { format: "file" },
  server: { port: 4321, host: true },
  devToolbar: { enabled: false },
  // three.js (~590 kB) si scarica solo vicino alle scene 3D: niente avviso per quel pezzo
  vite: { build: { chunkSizeWarningLimit: 700 } }
});
