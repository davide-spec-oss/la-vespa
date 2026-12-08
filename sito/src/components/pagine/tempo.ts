/* Nel browser: il giorno di oggi nella tabella degli orari e la parola "stasera / domani / martedì".
   Gli orari arrivano dal JSON che Base.astro mette nella pagina (#orari-dati), come per lo stato di apertura. */
import { GIORNI, type Orari } from "../../lib/orari";

const minuti = (s: string) => { const [h, m] = s.split(":"); return +h * 60 + +m; };

export const leggiOrari = (): Orari => {
  try { return JSON.parse(document.getElementById("orari-dati")?.textContent || "{}") as Orari; }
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
export function quando(orari: Orari, d = new Date()) {
  const o = orari[d.getDay()];
  if (o && d.getHours() * 60 + d.getMinutes() < minuti(o[1])) return "Stasera";
  for (let i = 1; i <= 7; i++) {
    const g = (d.getDay() + i) % 7;
    if (orari[g]) return i === 1 ? "Domani" : GIORNI[g];
  }
  return "Stasera";
}

/* [data-quando] in minuscolo, a metà frase ("Assaggiala stasera.") */
export function scriviQuando(radice: ParentNode = document) {
  const q = quando(leggiOrari()).toLowerCase();
  radice.querySelectorAll<HTMLElement>("[data-quando]").forEach((el) => (el.textContent = q));
}
