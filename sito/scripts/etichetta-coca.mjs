/* Etichetta nitida della Coca-Cola slim 33 cl per il modello 3D (blender/scripts/lattina.py).
   Parte dall'etichetta srotolata dalle foto fatte in pizzeria (risorse-3d/coca-cola-foto-srotolata.jpg, fatta con
   lattina-foto.mjs): posizioni e forme vengono da lì. Il logo grande e quello piccolo sono il tracciato ufficiale
   (risorse-3d/coca-cola-logo.svg, Wikimedia Commons, pubblico dominio); le scritte "ORIGINAL TASTE" e "330ml" sono
   riscritte; onda, codice a barre, QR e testi del retro restano quelli della foto, ripuliti e con i bordi lisci.
   Uso (dalla cartella sito):  node scripts/etichetta-coca.mjs
   Scrive:  ../blender/out/etichette/coca-cola-lattina.png (3072 × 2048, per Blender)
            ../img/3d/coca-cola-lattina.jpg               (1536 × 1024, per il disegno di riserva del sito) */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const QUI = path.dirname(fileURLToPath(import.meta.url));
const FOTO = path.join(QUI, "risorse-3d/coca-cola-foto-srotolata.jpg");
const LOGO = fs.readFileSync(path.join(QUI, "risorse-3d/coca-cola-logo.svg"), "utf8");
const OUT_BLENDER = path.resolve(QUI, "../../blender/out/etichette/coca-cola-lattina.png");
const OUT_SITO = path.resolve(QUI, "../../img/3d/coca-cola-lattina.jpg");

const W0 = 1536, H0 = 1024, S = 2, W = W0 * S, H = H0 * S;   // coordinate qui sotto: nella foto (1536 × 1024)
const ROSSO = "#E2101C", BIANCO = "#F8F6F3";

const BARRE = [100, 786, 336, 1014];                               // codice a barre: ridisegnato dal numero stampato
// zone della foto da non prendere (rifatte a mano) e da copiare così come sono (nero e bianco veri)
const TOGLI = [
  [540, 0, 1000, H0],      // logo grande
  [1000, 250, 1080, 740],  // ORIGINAL TASTE in verticale
  [1280, 40, 1520, 235],   // logo piccolo (e i riflessi di luce della foto sopra e sotto)
  [480, 60, 512, 96],      // un riflesso isolato
  [55, 62, 395, 128],      // "ORIGINAL TASTE 330ml" del retro
  BARRE,
  [0, 130, 345, 770],      // testi del retro: nella foto sono illeggibili, si ridisegnano come righe
  [0, 0, W0, 10], [0, H0 - 12, W0, H0],   // bordi sporchi della cucitura
];
const NERO = [[1346, 545, 1500, 812]];                            // QR: qui contano anche i neri
const LISCIA = [[1075, 0, 1320, H0]];                              // onda: bordi più morbidi

const dentro = (x, y, z) => z.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d);

// 1. quanto è "bianco" ogni pixel della foto (0–255): chiaro e poco colorato
const { data: F } = await sharp(FOTO).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const bianco = Buffer.alloc(W0 * H0), morbido = Buffer.alloc(W0 * H0), scuro = Buffer.alloc(W0 * H0);
for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
  const p = (y * W0 + x) * 3, r = F[p], g = F[p + 1], b = F[p + 2];
  const v = Math.max(0, Math.min(1, (Math.min(g, b) - 95) / 90));         // il rosso ha verde e blu bassi
  const i = y * W0 + x;
  // QR: scuro = né rosso né bianco (i moduli nella foto sono grigi)
  if (dentro(x, y, NERO) && r - g < 70) scuro[i] = Math.round(Math.max(0, Math.min(1, (175 - (0.3 * r + 0.59 * g + 0.11 * b)) / 45)) * 255);
  if (dentro(x, y, TOGLI)) continue;
  (dentro(x, y, LISCIA) ? morbido : bianco)[i] = Math.round(v * 255);
}
// 2. ingrandita, sfumata e poi "stretta": bordi lisci e netti
const netta = async (buf, sigma) => sharp(buf, { raw: { width: W0, height: H0, channels: 1 } })
  .resize(W, H, { kernel: "lanczos3" }).blur(sigma).linear(3.2, -128 * 3.2 + 128).extractChannel(0).raw().toBuffer();
const [mA, mB, mN] = await Promise.all([netta(bianco, 1.1), netta(morbido, 4.5), netta(scuro, 0.8)]);
const alfa = Buffer.alloc(W * H);
for (let i = 0; i < alfa.length; i++) alfa[i] = Math.max(mA[i], mB[i]);
const strato = await sharp({ create: { width: W, height: H, channels: 3, background: BIANCO } })
  .joinChannel(alfa, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();
const neri = await sharp({ create: { width: W, height: H, channels: 3, background: "#1A1716" } })
  .joinChannel(mN, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();


// 3. il logo ufficiale, bianco, nel riquadro che occupa sulla lattina (sulla slim è allargato: si avvolge sulla curva)
const logo = async (lungo, spesso, ruota) => sharp(Buffer.from(LOGO.replace(/fill="#e61d2b"/i, `fill="${BIANCO}"`)), { density: 1200 })
  .resize(lungo, spesso, { fit: "fill" }).rotate(ruota, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const grande = await logo(1008 * S, 390 * S, -90);          // si legge dal basso verso l'alto, come sulla lattina
const piccolo = await logo(208 * S, 66 * S, 0);

// 4. scritte
const testo = (w, h, corpo) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${corpo}</svg>`);
const verticale = testo(60 * S, 380 * S, `<text transform="translate(${46 * S} ${376 * S}) rotate(-90)" font-family="Arial" font-size="${33 * S}"
  letter-spacing="${2.6 * S}" fill="${BIANCO}">ORIGINAL TASTE</text>`);
const retro = testo(360 * S, 70 * S, `<text x="${180 * S}" y="${54 * S}" text-anchor="end" font-family="Arial" font-size="${15 * S}" letter-spacing="${2.5 * S}" fill="${BIANCO}">ORIGINAL TASTE</text>
  <text x="${196 * S}" y="${56 * S}" font-family="Arial" font-weight="bold" font-size="${44 * S}" fill="${BIANCO}">330ml</text>`);

// codice EAN-13 vero della lattina (letto sulla foto): 5 000112 557664
function ean13(c) {
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const R = L.map((x) => [...x].map((b) => (b === "1" ? "0" : "1")).join("")), G = R.map((x) => [...x].reverse().join(""));
  const par = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"][+c[0]];
  let b = "101";
  for (let i = 1; i <= 6; i++) b += (par[i - 1] === "L" ? L : G)[+c[i]];
  b += "01010";
  for (let i = 7; i <= 12; i++) b += R[+c[i]];
  return b + "101";
}
const [bx0, by0, bx1, by1] = BARRE, bit = ean13("5000112557664"), mod = (by1 - by0 - 22) / bit.length;
let barre = "";
for (let i = 0; i < bit.length; i++) if (bit[i] === "1") {
  const lungo = i < 3 || (i >= 45 && i < 50) || i >= 92;          // le guardie scendono un po' di più
  barre += `<rect x="${(bx0 + 10) * S}" y="${(by1 - 11 - (i + 1) * mod) * S}" width="${(lungo ? 196 : 186) * S}" height="${mod * S + 0.3}" fill="#151312"/>`;
}
const codice = testo(W, H, `<rect x="${bx0 * S}" y="${by0 * S}" width="${(bx1 - bx0) * S}" height="${(by1 - by0) * S}" rx="${4 * S}" fill="${BIANCO}"/>${barre}
  <text transform="translate(${(bx0 + 226) * S} ${(by1 - 8) * S}) rotate(-90)" font-family="Arial" font-size="${17 * S}" letter-spacing="${1.6 * S}" fill="#151312">5 000112 557664</text>`);

// retro (come sulle lattine vere: ingredienti, tabella dei valori, avvertenze): righe di testo minuto, illeggibili
// a quella misura anche dal vero; nessun numero o parola inventata
function retroTesti() {
  let r = 0; const caso = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  // una riga di testo minuto: "parole" di lunghezza varia separate da spazi
  const riga = (x, y, w, h = 3.4) => {
    let o = "", p = x;
    while (p < x + w - 6) { const l = Math.min(x + w - p, 6 + caso() * 30); o += `<rect x="${p * S}" y="${y * S}" width="${l * S}" height="${h * S}" rx="${1.2 * S}" fill="${BIANCO}" opacity=".85"/>`; p += l + 4; }
    return o;
  };
  let o = "";
  for (let y = 150, i = 0; y < 420; y += 9, i++) o += riga(30, y, i % 9 === 8 ? 90 + caso() * 80 : 285 + caso() * 20);   // ingredienti
  o += `<rect x="${30 * S}" y="${440 * S}" width="${305 * S}" height="${18 * S}" fill="${BIANCO}"/>`;       // testata della tabella
  for (let y = 466; y < 640; y += 19) {
    o += `<rect x="${30 * S}" y="${(y + 14) * S}" width="${305 * S}" height="${1.2 * S}" fill="${BIANCO}" opacity=".7"/>`;
    o += riga(34, y + 4, 60 + caso() * 70) + riga(232, y + 4, 34) + riga(292, y + 4, 38);
  }
  for (let y = 656, i = 0; y < 760; y += 9, i++) o += riga(30, y, i % 6 === 5 ? 110 : 280 + caso() * 25);    // avvertenze, produttore
  return testo(W, H, o);
}

const fondo = await sharp({ create: { width: W, height: H, channels: 3, background: ROSSO } }).png().toBuffer();
const finale = await sharp(fondo).composite([
  { input: strato, left: 0, top: 0 },
  { input: neri, left: 0, top: 0 },
  { input: codice, left: 0, top: 0 },
  { input: retroTesti(), left: 0, top: 0 },
  { input: grande, left: 576 * S, top: 6 * S },
  { input: piccolo, left: 1292 * S, top: 128 * S },
  { input: verticale, left: 1004 * S, top: 344 * S },
  { input: retro, left: 58 * S, top: 64 * S },
]).png().toBuffer();

fs.mkdirSync(path.dirname(OUT_BLENDER), { recursive: true });
await sharp(finale).png({ compressionLevel: 9 }).toFile(OUT_BLENDER);
await sharp(finale).resize(W0, H0, { kernel: "lanczos3" }).jpeg({ quality: 86, mozjpeg: true }).toFile(OUT_SITO);
console.log("Etichetta:", OUT_BLENDER, "e", OUT_SITO);
