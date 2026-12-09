// Prepara i dati e le foto vere per i video (Remotion e HyperFrames), leggendo gli stessi data/*.js del sito.
// Uso: node video/dati.mjs   (lo lanciano da soli "npm run render" dei due progetti)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const qui = path.dirname(fileURLToPath(import.meta.url));
const radice = path.resolve(qui, "..");
const finestra = {};
for (const f of ["info.js", "foto.js", "menu.js"]) vm.runInNewContext(fs.readFileSync(path.join(radice, "data", f), "utf8"), { window: finestra });
const { INFO, FOTO } = finestra;

// le foto vere di stagione, con la loro didascalia (al massimo 5: il video resta corto)
const foto = FOTO.galleria.filter((f) => f.stagione).slice(0, 5)
  .map((f) => ({ file: "foto/" + path.basename(f.file), testo: f.testo }));
const dati = { nome: INFO.nome, telefono: INFO.telefono, indirizzo: `${INFO.indirizzo} · ${INFO.citta}`, foto };

const copia = (da, a) => { fs.mkdirSync(path.dirname(a), { recursive: true }); fs.copyFileSync(da, a); };
for (const dest of [path.join(qui, "remotion", "public"), path.join(qui, "hyperframes", "assets")]) {
  for (const f of FOTO.galleria.filter((f) => f.stagione).slice(0, 5)) copia(path.join(radice, f.file), path.join(dest, "foto", path.basename(f.file)));
  copia(path.join(radice, "img/logo/mascotte.png"), path.join(dest, "mascotte.png"));
  copia(path.join(radice, "img/forno/forno-fuoco.jpg"), path.join(dest, "forno.jpg"));
  for (const font of ["fraunces-corsivo-latin.woff2", "archivo-latin.woff2"]) copia(path.join(radice, "font", font), path.join(dest, "font", font));
  fs.writeFileSync(path.join(dest, "dati.json"), JSON.stringify(dati, null, 2));
}
console.log(`dati pronti: ${foto.length} foto di stagione`);
