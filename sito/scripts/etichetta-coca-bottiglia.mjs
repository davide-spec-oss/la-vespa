/* Etichetta nitida della Coca-Cola in bottiglia da 1 litro (PET) per il modello 3D (blender/scripts/bottiglia.py),
   più la stampa sul tappo. Ricostruita dalle foto della bottiglia: fascia rossa con il logo bianco e "ORIGINAL TASTE"
   davanti e dietro; su un lato tabella, ingredienti, simboli del riciclo, "1L" e codice a barre; sull'altro le
   icone dei valori e il testo in verticale. Testi minuti come righe illeggibili; il numero del codice a barre nella
   foto non si legge, quindi barre senza numero. Logo: tracciato ufficiale (Wikimedia Commons, pubblico dominio).
   La fascia srotolata è 2048 × 484 unità (giro intero × 6 cm di altezza), centro = davanti.
   Uso (dalla cartella sito):  node scripts/etichetta-coca-bottiglia.mjs
   Scrive:  ../blender/out/etichette/coca-cola-bottiglia.png        (4096 × 968, per Blender)
            ../blender/out/etichette/coca-cola-bottiglia-tappo.png  (1024 × 1024, sopra il tappo)
   (nessuna copia per il sito: il disegno di riserva della bottiglia ha la sua etichetta disegnata, con altre proporzioni) */
import path from "node:path";
import sharp from "sharp";
import { QUI, S, ROSSO, BIANCO, NERO, logo, testo, codiceABarre, righe, salva } from "./etichetta-comune.mjs";

const OUT_BLENDER = path.resolve(QUI, "../../blender/out/etichette/coca-cola-bottiglia.png");
const OUT_TAPPO = path.resolve(QUI, "../../blender/out/etichette/coca-cola-bottiglia-tappo.png");
const LW = 2048, LH = 484, WW = LW * S, HH = LH * S;

// logo grande davanti (x 1024) e dietro (x 0, diviso a metà sui due bordi della tela)
const GL = 600, GA = 188, GY = 95;
const grande = await logo(GL * S, GA * S, 0, BIANCO);
const meta = (GL * S) / 2;
const sinistra = await sharp(grande).extract({ left: 0, top: 0, width: meta, height: GA * S }).png().toBuffer();
const destra = await sharp(grande).extract({ left: meta, top: 0, width: meta, height: GA * S }).png().toBuffer();
const gusto = (cx) => `<text x="${cx * S}" y="${356 * S}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="${40 * S}" letter-spacing="${3 * S}" fill="${BIANCO}">ORIGINAL TASTE</text>
  <text x="${(cx + GL / 2 + 6) * S}" y="${(GY + GA - 12) * S}" font-family="Arial" font-size="${20 * S}" fill="${BIANCO}">®</text>`;

function lati() {
  const { riga, caso } = righe(BIANCO, 11);
  let o = gusto(1024) + gusto(0) + gusto(LW);
  // a +90°: tabella, ingredienti, riciclo, 1L, codice a barre
  o += `<rect x="${1340 * S}" y="${36 * S}" width="${250 * S}" height="${190 * S}" fill="none" stroke="${BIANCO}" stroke-width="${2.4 * S}"/>
    <rect x="${1340 * S}" y="${36 * S}" width="${250 * S}" height="${20 * S}" fill="${BIANCO}"/>`;
  for (let y = 60; y < 222; y += 18) {
    o += `<rect x="${1340 * S}" y="${(y + 14) * S}" width="${250 * S}" height="${1.1 * S}" fill="${BIANCO}" opacity=".7"/>`;
    o += riga(1346, y + 4, 50 + caso() * 50) + riga(1478, y + 4, 44) + riga(1534, y + 4, 50);
  }
  for (let y = 284, i = 0; y < 466; y += 10, i++) o += riga(1340, y, i % 6 === 5 ? 110 : 240 + caso() * 10);
  o += `<circle cx="${1632 * S}" cy="${70 * S}" r="${27 * S}" fill="none" stroke="${BIANCO}" stroke-width="${4 * S}"/>
    <path d="M${1616 * S} ${60 * S} q${16 * S} ${-14 * S} ${32 * S} ${2 * S} M${1648 * S} ${80 * S} q${-16 * S} ${14 * S} ${-32 * S} ${-2 * S}" stroke="${BIANCO}" stroke-width="${5 * S}" fill="none" stroke-linecap="round"/>
    <path d="M${1706 * S} ${44 * S} l${30 * S} ${52 * S} h${-60 * S} z" stroke="${BIANCO}" stroke-width="${4 * S}" fill="none" stroke-linejoin="round"/>
    <text x="${1706 * S}" y="${86 * S}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="${20 * S}" fill="${BIANCO}">1</text>
    <text x="${1706 * S}" y="${118 * S}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="${17 * S}" fill="${BIANCO}">PET</text>
    <text x="${1604 * S}" y="${186 * S}" font-family="Arial" font-weight="bold" font-size="${46 * S}" fill="${BIANCO}">1L</text>
    <circle cx="${1716 * S}" cy="${140 * S}" r="${6 * S}" fill="${BIANCO}"/>
    <path d="M${1716 * S} ${149 * S} l${-4 * S} ${20 * S} l${-9 * S} ${14 * S} M${1714 * S} ${156 * S} l${-14 * S} ${9 * S}" stroke="${BIANCO}" stroke-width="${4.4 * S}" fill="none" stroke-linecap="round"/>
    <path d="M${1682 * S} ${166 * S} h${20 * S} l${-2 * S} ${22 * S} h${-16 * S} z" fill="${BIANCO}"/>`;
  o += codiceABarre([1606, 214, 1736, 476], null, "", NERO);
  // a -90°: icone dei valori (riquadri) e testo in verticale
  for (let k = 0; k < 5; k++) {
    const y = 58 + k * 74;
    o += `<rect x="${470 * S}" y="${y * S}" width="${86 * S}" height="${62 * S}" rx="${12 * S}" fill="none" stroke="${BIANCO}" stroke-width="${3 * S}"/>
      <rect x="${470 * S}" y="${(y + 34) * S}" width="${86 * S}" height="${28 * S}" rx="${10 * S}" fill="${BIANCO}"/>` + riga(482, y + 10, 62) + riga(488, y + 20, 50);
  }
  o += `<g transform="rotate(-90 ${600 * S} ${440 * S})">` + riga(600, 440, 360) + riga(600, 452, 330) + riga(600, 464, 360) + `</g>`;
  return testo(WW, HH, o);
}

await salva([
  { input: grande, left: (1024 - GL / 2) * S, top: GY * S },
  { input: destra, left: 0, top: GY * S },
  { input: sinistra, left: WW - meta, top: GY * S },
  { input: lati(), left: 0, top: 0 },
], ROSSO, OUT_BLENDER, null, { w: LW, h: LH });

// tappo: rosso con il logo bianco
const T = 1024;
const logoTappo = await logo(T * 0.74, T * 0.74 / 3.19, 0, BIANCO);
await sharp({ create: { width: T, height: T, channels: 3, background: "#D5141E" } })
  .composite([{ input: logoTappo, left: Math.round(T * 0.13), top: Math.round(T / 2 - (T * 0.74) / 3.19 / 2) }])
  .png().toFile(OUT_TAPPO);
console.log("Tappo:", OUT_TAPPO);
