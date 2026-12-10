// Dopo la build: tipografia italiana sui soli testi delle pagine (mai attributi, script, stili, JSON-LD, codice).
//   l'olio → l’olio (apostrofo tipografico dopo una lettera)
//   "la pizza", "di stagione", "e cipolla" → spazio non separabile dopo le parole di 1-2 lettere,
//     così a fine riga non resta appesa una "e", una "di", una "La"
//   "33 cm", "6,50 €", "1 L", "10 %" → spazio non separabile tra numero e unità
// Nel <title> solo gli apostrofi. Nella pagina privacy (testo legale) solo gli apostrofi.
// Le pagine non vanno toccate a mano: si applica a tutto l'HTML in dist.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const NBSP = " ";

/* un pezzo HTML alla volta: commenti, blocchi da non toccare, <title>, tag (con attributi tra virgolette), testo */
const PEZZI = /(<!--[\s\S]*?-->)|(<(script|style|code|pre|textarea)\b[^>]*>[\s\S]*?<\/\3\s*>)|(<title\b[^>]*>)([\s\S]*?)(<\/title\s*>)|(<[a-zA-Z/!?](?:[^>"']|"[^"]*"|'[^']*')*>)|([^<]+)/g;

const apostrofi = (t) => t.replace(/(?<=\p{L})(?:'|&#39;|&#x27;|&apos;)/gu, "’");

const spazi = (t) => t
  // parole di 1-2 lettere, minuscole o con la sola iniziale maiuscola (e, a, è, di, la, Il, Un…) seguite da uno spazio
  .replace(/(?<![\p{L}\p{N}’&#])(\p{Ll}{1,2}|\p{Lu}\p{Ll}?) (?=[\p{L}\p{N}«“"(])/gu, `$1${NBSP}`)
  // numero e unità di misura
  .replace(/(\d) (cm|mm|kg|g|l|L|ml|cl|€|%)(?![\p{L}\p{N}])/gu, `$1${NBSP}$2`)
  // euro prima del numero
  .replace(/€ (?=\d)/g, `€${NBSP}`);

export function tipografia(dist) {
  let n = 0;
  for (const nome of readdirSync(dist).filter((f) => f.endsWith(".html"))) {
    const p = join(dist, nome);
    const html = readFileSync(p, "utf8");
    const legale = nome === "privacy.html";
    const nuovo = html.replace(PEZZI, (pezzo, commento, blocco, _t, apreTitolo, titolo, chiudeTitolo, tag, testo) => {
      if (apreTitolo) return apreTitolo + apostrofi(titolo) + chiudeTitolo;
      if (testo === undefined) return pezzo;
      const t = apostrofi(testo);
      return legale ? t : spazi(t);
    });
    if (nuovo !== html) { writeFileSync(p, nuovo); n++; }
  }
  return n;
}
