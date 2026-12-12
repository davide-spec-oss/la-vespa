/* Nel browser: il giorno di oggi nella tabella degli orari e la parola "stasera / domani / martedì".
   Gli orari arrivano dal JSON che Base.astro mette nella pagina (#orari-dati), come per lo stato di apertura. */
import { GIORNI, orarioDel, type OrariConFeste } from "../../lib/orari";

const minuti = (s: string) => { const [h, m] = s.split(":"); return +h * 60 + +m; };

export const leggiOrari = (): OrariConFeste => {
  try { return JSON.parse(document.getElementById("orari-dati")?.textContent || "{}") as OrariConFeste; }
  catch { return {}; }
};

/* la riga di oggi: aria-current="date" (lo stile è nel componente Orari.astro) e la scritta "oggi" */
export function segnaOggi(radice: ParentNode = document) {
  const oggi = new Date().getDay();
  radice.querySelectorAll<HTMLTableRowElement>("[data-orari] tr[data-giorno]").forEach((tr) => {
    const si = Number(tr.dataset.giorno) === oggi;
    if (si) tr.setAttribute("aria-current", "date"); else tr.removeAttribute("aria-current");
    const segno = tr.querySelector<HTMLElement>("[data-oggi]");
    if (segno) segno.hidden = !si;
  });
}

/* "Stasera" se oggi è aperto e non è ancora chiuso, poi "Domani", poi il giorno ("Martedì"): come quando() di js/main.js */
export function quando(orari: OrariConFeste, d = new Date()) {
  const o = orarioDel(orari, d);
  if (o && d.getHours() * 60 + d.getMinutes() < minuti(o[1])) return "Stasera";
  for (let i = 1; i <= 6; i++) {                       // giorni di chiusura delle feste compresi
    const g = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12);
    if (orarioDel(orari, g)) return i === 1 ? "Domani" : GIORNI[g.getDay()];
  }
  return "Presto";
}

/* [data-quando] in minuscolo, a metà frase ("Assaggiala stasera.") */
export function scriviQuando(radice: ParentNode = document) {
  const q = quando(leggiOrari()).toLowerCase();
  radice.querySelectorAll<HTMLElement>("[data-quando]").forEach((el) => (el.textContent = q));
}
