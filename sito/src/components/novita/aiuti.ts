/* Aiuti della pagina Novità (solo in build): misure vere delle foto, voci dei capitoli, colori dei sapori.
   Le misure si leggono dall'intestazione JPEG dei file in ../img (le stesse copiate in public/ da scripts/risorse.mjs):
   servono per width/height (niente salti di impaginazione) e per i "w" del srcset. */
import fs from "node:fs";
import path from "node:path";
import { url, type Foto, type Pizza } from "../../lib/dati";

const radice = path.resolve(process.cwd(), "..");

/* larghezza e altezza di un JPEG, senza librerie: si cerca il segmento SOF */
export function misura(file: string): { w: number; h: number } | null {
  try {
    // prima la copia in public/ (le foto dal telefono lì sono già raddrizzate e ridotte), poi l'originale
    const f = file.split("?")[0], pub = path.join(process.cwd(), "public", f);
    const b = fs.readFileSync(fs.existsSync(pub) ? pub : path.join(radice, f));
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch { /* file mancante: si usa la foto com'è */ }
  return null;
}

export const mini = (file: string) => file.replace(/\/([^/]+)$/, "/mini/$1");

/* foto pronta per <img>: grande + miniatura (se c'è) nel srcset, misure vere */
export function immagine(file: string) {
  const grande = misura(file);
  const piccola = misura(mini(file));
  const srcset = [piccola && `${url(mini(file))} ${piccola.w}w`, grande && `${url(file)} ${grande.w}w`].filter(Boolean).join(", ");
  return {
    src: url(file),
    srcset: piccola && grande ? srcset : undefined,
    w: grande?.w ?? 4, h: grande?.h ?? 3,
    mini: piccola ? url(mini(file)) : url(file),
    miniW: piccola?.w ?? grande?.w ?? 4, miniH: piccola?.h ?? grande?.h ?? 4
  };
}

export const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* una voce dei capitoli: una foto di stagione (con la sua didascalia) o una pizza di stagione con la foto */
export interface Voce { nome: string; descr: string; ingredienti: string[]; file: string; alt: string; pizza?: Pizza }

/* dalla didascalia: "Zucca, salsiccia e cipolla rossa" → ["Zucca", "salsiccia", "cipolla rossa"]
   "Mezza e mezza: crudo, zucca e noci da una parte, …" → nome "Mezza e mezza", ingredienti dopo i due punti
   (stessa regola di js/novita.js del sito attuale) */
const daDidascalia = (t: string) => t.split(/,\s*|\s+e\s+/)
  .map((x) => x.replace(/\s+(da una parte|dall['’]altra)$/i, "").trim()).filter(Boolean);

export function daFoto(f: Foto): Voce {
  const k = f.testo.indexOf(":");
  const prima = k > 0 ? f.testo.slice(0, k).trim() : f.testo;
  const dopo = k > 0 ? f.testo.slice(k + 1).trim() : "";
  return { nome: prima, descr: dopo ? maiuscola(dopo) : "", ingredienti: daDidascalia(dopo || f.testo), file: f.file, alt: f.testo };
}

export function daPizza(p: Pizza): Voce {
  const ingr = p.ingredienti || [];
  return { nome: p.nome, descr: ingr.length ? maiuscola(ingr.join(", ")) : "", ingredienti: ingr, file: p.foto || "", alt: p.nome, pizza: p };
}

/* il colore di ogni sapore (dal sito attuale, js/novita.js → TAVOLOZZE.tinta): qui è solo luce,
   l'alone dietro la pizza e la parola gigante. Ingrediente non in elenco = la brace. */
const TINTE: Array<[string[], string]> = [
  [["radicchio", "trevisano"], "#B0577F"],
  [["zucca"], "#E08A3C"],
  [["funghi", "finferli", "porcini", "chiodini", "champignon"], "#B08A57"],
  [["crudo", "prosciutto", "speck", "pancetta", "bresaola"], "#D07A72"],
  [["salsiccia", "soppressa", "salame", "salamino"], "#C2654A"],
  [["burrata", "mozzarella", "stracchino", "asparagi"], "#9AA36A"],
  [["salmone", "gamberi", "acciughe", "tonno"], "#E08768"]
];
export function tinta(parole: string[]) {
  for (const p of parole.map((x) => x.toLowerCase())) {
    const t = TINTE.find(([chiavi]) => chiavi.some((c) => p.includes(c)));
    if (t) return t[1];
  }
  return "#ff7a2e";
}
