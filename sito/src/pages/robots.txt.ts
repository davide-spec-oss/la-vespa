/* robots.txt: tutto aperto ai motori di ricerca (finché il sito è in "anteprima" lo tiene fuori da Google il
   meta noindex delle pagine, che i motori devono poter leggere). Google legge robots.txt solo alla radice del dominio:
   con l'indirizzo nome.github.io/la-vespa/ conta la mappa del sito; con un dominio vostro conta anche questo file. */
import type { APIRoute } from "astro";
import { url } from "../lib/dati";

export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL(url("sitemap.xml"), site).href}\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } });
