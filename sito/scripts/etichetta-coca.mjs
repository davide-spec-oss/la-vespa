/* Etichetta nitida della Coca-Cola slim 33 cl per il modello 3D (blender/scripts/lattina.py).
   Parte dall'etichetta srotolata dalle foto fatte in pizzeria (risorse-3d/coca-cola-foto-srotolata.jpg, fatta con
   lattina-foto.mjs): posizioni e forme vengono da lì. Il logo grande e quello piccolo sono il tracciato ufficiale
   (risorse-3d/coca-cola-logo.svg, Wikimedia Commons, pubblico dominio); le scritte "ORIGINAL TASTE" e "330ml" sono
   riscritte; onda e QR restano quelli della foto, ripuliti e con i bordi lisci; codice a barre e testi del retro
   sono ridisegnati (pezzi in comune: etichetta-comune.mjs).
   Uso (dalla cartella sito):  node scripts/etichetta-coca.mjs
   Scrive:  ../blender/out/etichette/coca-cola-lattina.png (3072 × 2048, per Blender)
            ../img/3d/coca-cola-lattina.jpg               (1536 × 1024, per il disegno di riserva del sito) */
import path from "node:path";
import sharp from "sharp";
import { QUI, W0, H0, S, W, H, ROSSO, BIANCO, NERO, logo, testo, codiceABarre, righe, salva } from "./etichetta-comune.mjs";

const FOTO = path.join(QUI, "risorse-3d/coca-cola-foto-srotolata.jpg");
const OUT_BLENDER = path.resolve(QUI, "../../blender/out/etichette/coca-cola-lattina.png");
const OUT_SITO = path.resolve(QUI, "../../img/3d/coca-cola-lattina.jpg");

const BARRE = [100, 786, 336, 1014];                               // codice a barre: ridisegnato dal numero stampato
// zone della foto da non prendere (rifatte a mano)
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
const ZONA_NERI = [[1346, 545, 1500, 812]];                       // QR: qui contano anche i neri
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
  if (dentro(x, y, ZONA_NERI) && r - g < 70) scuro[i] = Math.round(Math.max(0, Math.min(1, (175 - (0.3 * r + 0.59 * g + 0.11 * b)) / 45)) * 255);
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
const grande = await logo(1008 * S, 390 * S, -90, BIANCO);   // si legge dal basso verso l'alto, come sulla lattina
const piccolo = await logo(208 * S, 66 * S, 0, BIANCO);

// 4. scritte
const verticale = testo(60 * S, 380 * S, `<text transform="translate(${46 * S} ${376 * S}) rotate(-90)" font-family="Arial" font-size="${33 * S}"
  letter-spacing="${2.6 * S}" fill="${BIANCO}">ORIGINAL TASTE</text>`);
const retro = testo(360 * S, 70 * S, `<text x="${180 * S}" y="${54 * S}" text-anchor="end" font-family="Arial" font-size="${15 * S}" letter-spacing="${2.5 * S}" fill="${BIANCO}">ORIGINAL TASTE</text>
  <text x="${196 * S}" y="${56 * S}" font-family="Arial" font-weight="bold" font-size="${44 * S}" fill="${BIANCO}">330ml</text>`);

// codice EAN-13 vero della lattina (letto sulla foto): 5 000112 557664
const codice = testo(W, H, codiceABarre(BARRE, "5000112557664", "5 000112 557664", NERO, { lunga: 196, corta: 186, xNum: 226, corpo: 17 }));

// retro (come sulle lattine vere: ingredienti, tabella dei valori, avvertenze): righe di testo minuto
function retroTesti() {
  const { riga, caso } = righe(BIANCO, 0);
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

await salva([
  { input: strato, left: 0, top: 0 },
  { input: neri, left: 0, top: 0 },
  { input: codice, left: 0, top: 0 },
  { input: retroTesti(), left: 0, top: 0 },
  { input: grande, left: 576 * S, top: 6 * S },
  { input: piccolo, left: 1292 * S, top: 128 * S },
  { input: verticale, left: 1004 * S, top: 344 * S },
  { input: retro, left: 58 * S, top: 64 * S },
], ROSSO, OUT_BLENDER, OUT_SITO);
