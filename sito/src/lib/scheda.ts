/* Scheda della pizzeria per Google (schema.org Restaurant, JSON-LD): nome, indirizzo, telefono, orari, menu.
   Tutto da data/info.js: cambiando orari o telefono lì, la scheda si aggiorna da sola. */
import { INFO, url } from "./dati";

const GIORNI = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function scheda(site: URL) {
  const assoluto = (p: string) => new URL(url(p), site).href;
  const [, cap = "", comune = INFO.citta, prov = ""] = INFO.citta.match(/^(\d{5})?\s*(.*?)\s*(?:\((\w+)\))?$/) || [];
  /* giorni con lo stesso orario insieme: una voce per fascia */
  const fasce = new Map<string, string[]>();
  for (const [g, o] of Object.entries(INFO.orari as Record<string, [string, string] | null>)) {
    if (!o) continue;
    const k = o.join("-");
    fasce.set(k, [...(fasce.get(k) || []), GIORNI[+g]]);
  }
  const social = Object.values(INFO.social || {}).filter(Boolean);
  /* stesso indirizzo di "Apri in Maps" della pagina Contatti */
  const query = INFO.mappaQuery || [INFO.nome, INFO.indirizzo, INFO.citta].filter(Boolean).join(", ");
  /* giorni di chiusura per le feste (data/info.js → feste.chiuso): finché il periodo non è passato.
     Per schema.org un giorno chiuso è opens = closes = 00:00 */
  const oggi = new Date().toISOString().slice(0, 10);
  const chiusi = INFO.feste && INFO.feste.al >= oggi ? INFO.feste.chiuso.filter((d) => d >= oggi) : [];
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: INFO.nome,
    ...(INFO.ragioneSociale ? { legalName: INFO.ragioneSociale } : {}),
    ...(INFO.piva ? { vatID: `IT${INFO.piva}` } : {}),
    url: assoluto(""),
    image: [assoluto("img/og/la-vespa-1200x630.jpg"), assoluto("img/locale/insegna.jpg")],
    logo: assoluto("img/logo/logo.png"),
    telephone: INFO.telefonoLink,
    ...(INFO.email ? { email: INFO.email } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: INFO.indirizzo,
      ...(cap ? { postalCode: cap } : {}),
      addressLocality: comune,
      ...(prov ? { addressRegion: prov } : {}),
      addressCountry: "IT"
    },
    servesCuisine: ["Pizza"],
    priceRange: "€",
    acceptsReservations: false,
    hasMenu: assoluto("menu.html"),
    openingHoursSpecification: [...fasce].map(([k, giorni]) => {
      const [opens, closes] = k.split("-");
      return { "@type": "OpeningHoursSpecification", dayOfWeek: giorni, opens, closes };
    }),
    ...(chiusi.length ? { specialOpeningHoursSpecification: chiusi.map((d) => (
      { "@type": "OpeningHoursSpecification", validFrom: d, validThrough: d, opens: "00:00", closes: "00:00" })) } : {}),
    hasMap: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query),
    ...(social.length ? { sameAs: social } : {})
  };
}
