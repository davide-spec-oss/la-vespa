// Copia foto e caratteri del sito attuale (../img, ../font) in public/: una sola fonte, nessun doppione in git.
// Per ogni foto JPG/PNG crea anche le versioni AVIF e WebP (stesso nome): il browser prende la più leggera
// (vedi scripts/picture.mjs, che in build avvolge le <img> in <picture>). I JPG restano: riserva e texture del 3D.
// Le versioni leggere si rifanno solo se la foto originale è più recente.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { resolve, join, extname } from "node:path";
// sharp arriva con Astro; se mancasse, il sito resta coi soli JPG invece di non costruirsi
let sharp = null;
try { sharp = (await import("sharp")).default; } catch { console.warn("risorse: sharp non disponibile, niente AVIF/WebP"); }

for (const d of ["img", "font"]) {
  const da = resolve("..", d), a = resolve("public", d);
  if (existsSync(da)) cpSync(da, a, { recursive: true, force: true });
}

/* foto delle pizze caricate dal telefono (pannello di modifica): spesso enormi e con la rotazione solo nei dati EXIF.
   Nella copia in public/ si raddrizzano, si riducono a 1400 px di lato lungo e si crea la miniatura da 640 px
   (img/pizze/mini/) se manca. Le foto originali in ../img restano intatte. */
if (sharp) {
  const dir = resolve("public", "img", "pizze"), dirMini = join(dir, "mini");
  for (const n of existsSync(dir) ? readdirSync(dir) : []) {
    if (!/\.jpe?g$/i.test(n)) continue;
    // letta in memoria: su Windows sharp terrebbe aperto il file e non si potrebbe riscriverlo
    const p = join(dir, n), dati = readFileSync(p), m = await sharp(dati).metadata();
    if ((m.orientation || 1) > 1 || Math.max(m.width || 0, m.height || 0) > 1600) {
      const b = await sharp(dati).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      writeFileSync(p, b);
    }
    if (!existsSync(join(dirMini, n))) {
      mkdirSync(dirMini, { recursive: true });
      await sharp(readFileSync(p)).rotate().resize(640, 640, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toFile(join(dirMini, n));
    }
  }
}

const foto = [];
const giro = (dir) => { for (const n of readdirSync(dir)) { const p = join(dir, n); statSync(p).isDirectory() ? giro(p) : foto.push(p); } };
giro(resolve("public", "img"));
let fatte = 0;
for (const p of sharp ? foto : []) {
  const ext = extname(p).toLowerCase();
  // l'immagine per le condivisioni (img/og) resta solo JPG: WhatsApp e i social vogliono quello
  if (![".jpg", ".jpeg", ".png"].includes(ext) || /[\\/]og[\\/]/.test(p)) continue;
  const t = statSync(p).mtimeMs, base = p.slice(0, -ext.length);
  for (const [fmt, opz] of [["avif", { quality: 55, effort: 4 }], ["webp", { quality: 78, effort: 5 }]]) {
    const out = `${base}.${fmt}`;
    if (existsSync(out) && statSync(out).mtimeMs >= t) continue;
    await sharp(p).rotate()[fmt](opz).toFile(out);
    fatte++;
  }
}
console.log(`risorse: img e font copiate in public/${fatte ? `, ${fatte} versioni AVIF/WebP create` : ""}`);
