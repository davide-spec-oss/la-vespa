/* Dati della pizzeria, letti al momento della build dagli STESSI file del sito attuale
   (../data/info.js, menu.js, foto.js): chi aggiorna prezzi e orari tocca un solo posto.
   I file sono script "window.X = {...}": li eseguo in una sandbox e prendo l'oggetto. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const cartella = path.resolve(process.cwd(), "..", "data");

function carica<T>(file: string, chiave: string): T {
  const ctx: { window: Record<string, unknown> } = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(cartella, file), "utf8"), ctx, { filename: file });
  return ctx.window[chiave] as T;
}

export type Orari = Record<string, [string, string] | null>;
export interface Info {
  anteprima: boolean; nome: string; titolare: string; ragioneSociale?: string; piva: string;
  telefono: string; telefonoLink: string; whatsapp: string; email: string;
  indirizzo: string; citta: string; mappaQuery: string; servizi: string[];
  social: { facebook: string; instagram: string }; orari: Orari; avviso: string;
  feste?: { dal: string; al: string; testo: string; chiuso: string[] };
}
export interface Pizza { nome: string; ingredienti?: string[]; prezzo: number | null; tag?: string[]; foto?: string; confermare?: boolean }
export interface Categoria { id: string; nome: string; pizze: Pizza[]; [k: string]: unknown }
export interface Menu {
  stagione: { nome: string; ingredienti: string[]; nota: string; pizze: Pizza[] };
  categorie: Categoria[];
  [k: string]: unknown;
}
export interface Foto { file: string; testo: string; stagione?: boolean; vetrina?: boolean }

export const INFO = carica<Info>("info.js", "INFO");
export const MENU = carica<Menu>("menu.js", "MENU");
export const FOTO = carica<{ galleria: Foto[]; [k: string]: unknown }>("foto.js", "FOTO");

/* percorso di una risorsa in public/ rispettando l'eventuale base di GitHub Pages */
export const url = (p: string) => import.meta.env.BASE_URL.replace(/\/$/, "") + "/" + p.replace(/^\//, "");
export const euro = (n: number) => n.toFixed(2).replace(".", ",");
export const vociListino = () => MENU.categorie.reduce((n, c) => n + c.pizze.length, 0) + (MENU.stagione.pizze || []).length;
