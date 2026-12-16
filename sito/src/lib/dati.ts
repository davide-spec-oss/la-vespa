/* Dati della pizzeria, letti al momento della build da ../data/info.json, menu.json e foto.json.
   Sono gli stessi file che il titolare modifica dal pannello (Pages CMS, configurato in ../.pages.yml):
   chi aggiorna prezzi, pizze, foto e orari tocca un solo posto.
   Prima di costruire il sito i dati vengono controllati (vedi controlla): se manca un nome, un prezzo è scritto male
   o una foto non esiste, la build si ferma con l'elenco degli errori e online resta la versione precedente. */
import fs from "node:fs";
import path from "node:path";

const radice = path.resolve(process.cwd(), "..");
const cartella = path.join(radice, "data");
const leggi = (file: string) => JSON.parse(fs.readFileSync(path.join(cartella, file), "utf8"));

/* il pannello salva i percorsi delle foto con la barra iniziale (/img/…): qui tornano relativi (img/…) */
function pulisci<T>(v: T): T {
  if (typeof v === "string") return (v.startsWith("/img/") ? v.slice(1) : v) as T;
  if (Array.isArray(v)) return v.map(pulisci) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pulisci(x)])) as T;
  return v;
}

export type Orari = Record<string, [string, string] | null>;
export interface Info {
  anteprima: boolean; nome: string; titolare: string; ragioneSociale?: string; piva: string;
  telefono: string; telefonoLink: string; whatsapp: string; email: string;
  indirizzo: string; citta: string; mappaQuery: string; servizi: string[];
  social: { facebook: string; instagram: string }; orari: Orari; avviso: string;
  feste?: { dal: string; al: string; testo: string; chiuso: string[] };
}
export interface Pizza { nome: string; ingredienti?: string[]; prezzo: number | null; tag?: string[]; foto?: string; confermare?: boolean; numero?: number }
export interface Categoria { id: string; nome: string; pizze: Pizza[]; [k: string]: unknown }
export interface Menu {
  stagione: { nome: string; ingredienti: string[]; nota: string; pizze: Pizza[] };
  categorie: Categoria[];
  [k: string]: unknown;
}
export interface Foto { file: string; testo: string; stagione?: boolean; vetrina?: boolean }

/* orari nel file: un elenco dal lunedì alla domenica { giorno, chiuso, apre, chiude };
   nel sito: 0 = domenica … 6 = sabato, null = chiuso */
const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
type OrarioFile = { giorno: string; chiuso?: boolean; apre?: string; chiude?: string };

const errori: string[] = [];
const ora = /^([01]\d|2[0-3]):[0-5]\d$/, data = /^\d{4}-\d{2}-\d{2}$/;
const esiste = (f?: string) => !f || fs.existsSync(path.join(radice, f));
const prezzoOk = (n: unknown) => n === null || n === undefined || (typeof n === "number" && n >= 0 && n < 1000);

const infoFile = pulisci(leggi("info.json")) as Omit<Info, "orari"> & { orari: OrarioFile[] };
const orari: Orari = {};
for (const o of infoFile.orari || []) {
  const g = GIORNI.indexOf(o.giorno);
  if (g < 0) { errori.push(`Orari: giorno sconosciuto "${o.giorno}"`); continue; }
  if (o.chiuso) { orari[g] = null; continue; }
  if (!ora.test(o.apre || "") || !ora.test(o.chiude || "")) errori.push(`Orari di ${o.giorno}: scrivi apertura e chiusura come 18:00 (oppure segna "chiuso")`);
  orari[g] = [o.apre || "", o.chiude || ""];
}
if (Object.keys(orari).length !== 7) errori.push("Orari: servono tutti e sette i giorni");
export const INFO: Info = { ...infoFile, orari };

/* voci facoltative lasciate vuote nel pannello: come se non ci fossero */
const asciuga = (p: Pizza): Pizza => {
  const q = { ...p };
  if (!q.foto) delete q.foto;
  if (!q.ingredienti?.length) delete q.ingredienti;
  if (!q.tag?.length) delete q.tag;
  return q;
};
const menuFile = pulisci(leggi("menu.json")) as Menu;
menuFile.stagione.pizze = (menuFile.stagione.pizze || []).map(asciuga);
menuFile.categorie.forEach((c) => { c.pizze = (c.pizze || []).map(asciuga); });
/* numero delle pizze di stagione ("Stagionale 1", "Stagionale 2"…): prima quelle della stagione, poi quelle del listino
   segnate stagionali, nello stesso ordine di Menu e Novità. Si ordina al telefono dicendo il numero. */
[...menuFile.stagione.pizze, ...menuFile.categorie.flatMap((c) => c.pizze.filter((p) => (p as Pizza & { stagionale?: boolean }).stagionale))]
  .forEach((p, i) => { p.numero = i + 1; });
export const MENU: Menu = menuFile;
export const FOTO = pulisci(leggi("foto.json")) as { galleria: Foto[]; [k: string]: unknown };

/* controlli prima di costruire */
function controlla() {
  if (!INFO.nome?.trim()) errori.push("Info: manca il nome della pizzeria");
  if (!INFO.telefono?.trim()) errori.push("Info: manca il telefono");
  const f = INFO.feste;
  if (f && (f.dal || f.al || f.chiuso?.length)) {
    if (!data.test(f.dal) || !data.test(f.al)) errori.push("Feste: scrivi le date come 2026-12-21");
    (f.chiuso || []).forEach((d) => { if (!data.test(d)) errori.push(`Feste: data di chiusura scritta male "${d}" (va come 2026-12-25)`); });
  }
  const pizza = (dove: string, p: Pizza) => {
    if (!p.nome?.trim()) errori.push(`${dove}: c'è una pizza senza nome`);
    if (!prezzoOk(p.prezzo)) errori.push(`${dove}, ${p.nome}: prezzo non valido`);
    if (!esiste(p.foto)) errori.push(`${dove}, ${p.nome}: la foto ${p.foto} non esiste`);
  };
  MENU.stagione.pizze.forEach((p) => pizza("Pizze di stagione", p));
  MENU.categorie.forEach((c) => {
    if (!c.nome?.trim() || !c.id?.trim()) errori.push("Menu: c'è una categoria senza nome o senza codice");
    c.pizze.forEach((p) => pizza(c.nome, p));
  });
  for (const k of ["bibite", "birre"] as const) {
    for (const d of (MENU[k] as Array<{ nome: string; prezzo: unknown; glb?: string; foto3d?: string }>) || []) {
      if (!d.nome?.trim()) errori.push(`${k}: c'è una voce senza nome`);
      if (!prezzoOk(d.prezzo)) errori.push(`${k}, ${d.nome}: prezzo non valido`);
      if (!esiste(d.glb) || !esiste(d.foto3d)) errori.push(`${k}, ${d.nome}: modello o etichetta 3D mancante`);
    }
  }
  FOTO.galleria.forEach((g) => {
    if (!g.file) errori.push("Foto: c'è una voce senza foto");
    else if (!esiste(g.file)) errori.push(`Foto: ${g.file} non esiste`);
    else if (!/\.(jpe?g)$/i.test(g.file)) errori.push(`Foto: ${g.file} deve essere un JPG`);
    if (!g.testo?.trim()) errori.push(`Foto: ${g.file} senza didascalia`);
  });
  if (errori.length) throw new Error("Dati della pizzeria da correggere (il sito online resta quello di prima):\n- " + errori.join("\n- "));
}
controlla();

/* percorso di una risorsa in public/ rispettando l'eventuale base di GitHub Pages */
export const url = (p: string) => import.meta.env.BASE_URL.replace(/\/$/, "") + "/" + p.replace(/^\//, "");
export const euro = (n: number) => n.toFixed(2).replace(".", ",");
export const vociListino = () => MENU.categorie.reduce((n, c) => n + c.pizze.length, 0) + (MENU.stagione.pizze || []).length;
