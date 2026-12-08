/* Mappa del sito per Google: le pagine vere (non la 404). Indirizzi completi presi da site/base (astro.config.mjs). */
import type { APIRoute } from "astro";
import { url } from "../lib/dati";

const PAGINE = ["", "menu.html", "novita.html", "storia.html", "contatti.html", "privacy.html"];

export const GET: APIRoute = ({ site }) => {
  const oggi = new Date().toISOString().slice(0, 10);
  const righe = PAGINE.map((p) => `  <url><loc>${new URL(url(p), site).href}</loc><lastmod>${oggi}</lastmod></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${righe}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
