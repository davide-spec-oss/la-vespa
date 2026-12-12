/* Orari e stato di apertura: stessa logica di js/main.js (statoApertura), usabile in build e nel browser.
   Nel browser gli orari arrivano con i giorni di chiusura delle feste (chiave "chiusi", date "aaaa-mm-gg"):
   in quei giorni la pizzeria è chiusa anche se di solito è aperta. */
export type Orari = Record<string, [string, string] | null>;
export type OrariConFeste = Orari & { chiusi?: string[] };

export const GIORNI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const ORDINE = [1, 2, 3, 4, 5, 6, 0];
const minuti = (s: string) => { const [h, m] = s.split(":"); return +h * 60 + +m; };

/* la data del giorno, all'ora di casa: "2026-12-25" */
export const dataIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const piuGiorni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

/* l'orario di quel giorno preciso: null se è chiuso di solito o per le feste */
export function orarioDel(orari: OrariConFeste, d: Date) {
  const chiusi = (orari as { chiusi?: unknown }).chiusi;
  if (Array.isArray(chiusi) && chiusi.includes(dataIso(d))) return null;
  return orari[d.getDay()] || null;
}

export function statoApertura(orari: OrariConFeste, d = new Date()) {
  const o = orarioDel(orari, d);
  const min = d.getHours() * 60 + d.getMinutes();
  if (o && min >= minuti(o[0]) && min < minuti(o[1])) return { aperto: true, testo: `Aperto ora, fino alle ${o[1]}` };
  if (o && min < minuti(o[0])) return { aperto: false, testo: `Apre oggi alle ${o[0]}` };
  for (let i = 1; i <= 21; i++) {
    const giorno = piuGiorni(d, i);
    const og = orarioDel(orari, giorno);
    if (!og) continue;
    // oltre la settimana il nome del giorno sarebbe ambiguo: si dice la data
    const quale = i === 1 ? "domani" : i < 7 ? GIORNI[giorno.getDay()].toLowerCase() : `il ${giorno.getDate()} ${MESI[giorno.getMonth()]}`;
    return { aperto: false, testo: `Chiuso ora · riapre ${quale} alle ${og[0]}` };
  }
  return { aperto: false, testo: "Chiuso" };
}

/* "Da martedì a venerdì dalle 18:00, sabato e domenica dalle 17:30" + "Chiuso solo il lunedì" */
export function riepilogo(orari: Orari) {
  const nomi = GIORNI.map((g) => g.toLowerCase());
  const perOra: Record<string, number[]> = {};
  ORDINE.forEach((g) => { const o = orari[g]; if (o) (perOra[o[0]] ||= []).push(g); });
  const elenco = (a: string[]) => (a.length > 1 ? a.slice(0, -1).join(", ") + " e " + a[a.length - 1] : a[0]);
  const giorni = (gs: number[]) => {
    const pos = gs.map((g) => ORDINE.indexOf(g));
    const filati = pos.every((p, i) => i === 0 || p === pos[i - 1] + 1);
    return gs.length > 2 && filati ? `da ${nomi[gs[0]]} a ${nomi[gs[gs.length - 1]]}` : elenco(gs.map((g) => nomi[g]));
  };
  const frase = Object.entries(perOra).map(([ora, gs]) => `${giorni(gs)} dalle ${ora}`).join(", ");
  const chiusi = ORDINE.filter((g) => !orari[g]).map((g) => nomi[g]);
  return {
    apertura: frase.charAt(0).toUpperCase() + frase.slice(1),
    chiuso: chiusi.length ? `Chiuso ${chiusi.length === 1 ? "solo " : ""}il ${chiusi.join(" e il ")}` : "Aperto tutti i giorni",
    sere: 7 - chiusi.length
  };
}
