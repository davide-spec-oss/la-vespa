/* Orari e stato di apertura: stessa logica di js/main.js (statoApertura), usabile in build e nel browser. */
export type Orari = Record<string, [string, string] | null>;

export const GIORNI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
const ORDINE = [1, 2, 3, 4, 5, 6, 0];
const minuti = (s: string) => { const [h, m] = s.split(":"); return +h * 60 + +m; };

export function statoApertura(orari: Orari, d = new Date()) {
  const o = orari[d.getDay()];
  const min = d.getHours() * 60 + d.getMinutes();
  if (o && min >= minuti(o[0]) && min < minuti(o[1])) return { aperto: true, testo: `Aperto ora, fino alle ${o[1]}` };
  if (o && min < minuti(o[0])) return { aperto: false, testo: `Apre oggi alle ${o[0]}` };
  for (let i = 1; i <= 7; i++) {
    const g = (d.getDay() + i) % 7;
    const og = orari[g];
    if (og) return { aperto: false, testo: `Chiuso ora · riapre ${i === 1 ? "domani" : GIORNI[g].toLowerCase()} alle ${og[0]}` };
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
