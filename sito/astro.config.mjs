import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { fileURLToPath } from "node:url";
import { picture } from "./scripts/picture.mjs";
import { tipografia } from "./scripts/tipografia.mjs";

/* Indirizzo del sito. Su GitHub Pages li passa l'azione .github/workflows/pages.yml
   (oggi SITO_URL=https://davide-spec-oss.github.io, SITO_BASE=/la-vespa). Per passare al dominio si cambia
   solo la riga DOMINIO in cima a quel file: diventano https://pizzerialavespa.it e "/". In locale il sito sta alla radice.
   Tutti gli indirizzi completi (canonical, og:, sitemap, robots, dati per Google) e i percorsi derivano da qui. */
const SITO_URL = process.env.SITO_URL || "http://localhost:4321";
const SITO_BASE = process.env.SITO_BASE || "/";

export default defineConfig({
  site: SITO_URL,
  base: SITO_BASE,
  integrations: [react(), {
    // dopo la build: foto in <picture> con AVIF/WebP e colore medio sotto le foto pigre (scripts/picture.mjs)
    name: "foto-leggere",
    hooks: { "astro:build:done": async ({ dir, logger }) => logger.info(`${await picture(fileURLToPath(dir), SITO_BASE)} foto in <picture> con AVIF/WebP`) }
  }, {
    // dopo le foto: apostrofi tipografici e spazi non separabili nei soli testi (scripts/tipografia.mjs)
    name: "tipografia",
    hooks: { "astro:build:done": ({ dir, logger }) => logger.info(`tipografia italiana in ${tipografia(fileURLToPath(dir))} pagine`) }
  }],
  build: { format: "file" },
  /* le pagine del sito si scaricano in anticipo quando un loro link compare a schermo (a riposo, saltato con
     "risparmio dati" o rete lenta): al tocco la pagina è già pronta. Sul telefono il passaggio del mouse non esiste. */
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
  server: { port: 4321, host: true },
  devToolbar: { enabled: false },
  // three.js (~590 kB) si scarica solo vicino alle scene 3D: niente avviso per quel pezzo
  // SITO_DEBUG=1: script non compressi, per leggere i nomi delle funzioni nei profili delle prove
  vite: { build: { chunkSizeWarningLimit: 700, ...(process.env.SITO_DEBUG ? { minify: false } : {}) } }
});
