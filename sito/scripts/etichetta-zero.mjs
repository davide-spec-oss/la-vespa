/* Etichetta nitida della Coca-Cola Zero Sugar slim 33 cl (Italia) per il modello 3D (blender/scripts/lattina.py).
   Ricostruita in vettoriale dalle foto della lattina (fronte, retro, coperchio): fondo rosso, davanti il logo grande
   bianco con "ZERO SUGAR" nero, dall'altra parte il logo grande nero con "ZERO", sul retro tutto in nero (logo
   piccolo, testi e tabella come righe illeggibili, 330 ml ℮ / 33 cl, simboli del riciclo, "ZERO ZUCCHERO") e il
   codice a barre vero 5 449000 131805. Logo: tracciato ufficiale (Wikimedia Commons, pubblico dominio).
   Uso (dalla cartella sito):  node scripts/etichetta-zero.mjs
   Scrive:  ../blender/out/etichette/coca-cola-zero-lattina.png (3072 × 2048, per Blender)
            ../img/3d/coca-cola-zero-lattina.jpg               (1536 × 1024, per il disegno di riserva del sito) */
import path from "node:path";
import sharp from "sharp";
import { QUI, S, W, H, ROSSO, BIANCO, NERO, logo, testo, codiceABarre, righe, salva } from "./etichetta-comune.mjs";

const OUT_BLENDER = path.resolve(QUI, "../../blender/out/etichette/coca-cola-zero-lattina.png");
const OUT_SITO = path.resolve(QUI, "../../img/3d/coca-cola-zero-lattina.jpg");
const LUNGO = 1008, SPESSO = 390;              // il logo grande come sulla Coca-Cola normale (stessa lattina)

// davanti (centro x 768): logo bianco; accanto, in nero, ZERO SUGAR e le scritte piccole (si leggono dal basso)
const bianco = await logo(LUNGO * S, SPESSO * S, -90, BIANCO);
const vert = (x, y, size, testo_, extra = "") =>
  `<text transform="translate(${x * S} ${y * S}) rotate(-90)" font-family="Arial" font-size="${size * S}" fill="${NERO}" ${extra}>${testo_}</text>`;
const davanti = testo(W, H,
  vert(1030, 690, 40, "ZERO SUGAR", `font-weight="900" letter-spacing="${5 * S}"`) +
  vert(1052, 690, 15, "ORIGINAL TASTE", `letter-spacing="${2.4 * S}"`) +
  vert(1070, 690, 15, "ZERO SUGAR", `letter-spacing="${2.4 * S}"`) +
  vert(1066, 1000, 22, "330 ml ℮ / 33 cl", `font-weight="bold"`));

// dall'altra parte (sulla cucitura, x 0): logo grande nero, diviso in due metà ai bordi della tela, e "ZERO"
const nero = await logo(LUNGO * S, SPESSO * S, -90, NERO);
const meta = Math.round((SPESSO * S) / 2), nm = await sharp(nero).metadata();
const sinistra = await sharp(nero).extract({ left: 0, top: 0, width: meta, height: nm.height }).png().toBuffer();
const destra = await sharp(nero).extract({ left: meta, top: 0, width: nm.width - meta, height: nm.height }).png().toBuffer();
const zero = testo(W, H, vert(244, 640, 40, "ZERO", `font-weight="900" letter-spacing="${5 * S}"`));

// retro (x 260–550): logo piccolo nero, ZERO SUGAR, testi e tabella, 330 ml, codice a barre, simboli del riciclo
const piccolo = await logo(210 * S, 66 * S, 0, NERO);
function retro() {
  const { riga, caso } = righe(NERO, 3);
  let o = `<text x="${410 * S}" y="${160 * S}" text-anchor="middle" font-family="Arial" font-weight="900" font-size="${15 * S}" letter-spacing="${3 * S}" fill="${NERO}">ZERO SUGAR</text>`;
  for (let y = 182, i = 0; y < 268; y += 9, i++) o += riga(272, y, i % 5 === 4 ? 120 : 260 + caso() * 16);             // ingredienti
  o += `<rect x="${272 * S}" y="${280 * S}" width="${276 * S}" height="${16 * S}" fill="${NERO}"/>`;                    // testata della tabella
  for (let y = 300; y < 470; y += 19) {
    o += `<rect x="${272 * S}" y="${(y + 14) * S}" width="${276 * S}" height="${1.2 * S}" fill="${NERO}" opacity=".75"/>`;
    o += riga(276, y + 4, 50 + caso() * 70) + riga(452, y + 4, 34) + riga(504, y + 4, 40);
  }
  for (let y = 486, i = 0; y < 610; y += 9, i++) o += riga(272, y, i % 7 === 6 ? 110 : 258 + caso() * 18);             // avvertenze
  o += `<text x="${272 * S}" y="${660 * S}" font-family="Arial" font-weight="bold" font-size="${26 * S}" fill="${NERO}">330 ml ℮ / 33 cl</text>`;
  o += codiceABarre([272, 690, 402, 1000], "5449000131805", "5 449000 131805");
  // simbolo del riciclo verde (disegno semplice) e "please recycle"
  o += `<circle cx="${468 * S}" cy="${728 * S}" r="${26 * S}" fill="#2E8B3E"/>
    <path d="M${452 * S} ${716 * S} q${16 * S} ${-14 * S} ${32 * S} ${0} M${484 * S} ${740 * S} q${-16 * S} ${14 * S} ${-32 * S} ${0}" stroke="${BIANCO}" stroke-width="${6 * S}" fill="none" stroke-linecap="round"/>
    <path d="M${468 * S} ${782 * S} l${26 * S} ${44 * S} h${-52 * S} z" stroke="${NERO}" stroke-width="${4 * S}" fill="none" stroke-linejoin="round"/>
    <path d="M${468 * S} ${796 * S} v${20 * S} M${461 * S} ${803 * S} l${7 * S} ${-7 * S} l${7 * S} ${7 * S}" stroke="${NERO}" stroke-width="${3 * S}" fill="none"/>
    <text x="${468 * S}" y="${846 * S}" text-anchor="middle" font-family="Arial" font-size="${12 * S}" fill="${NERO}">please</text>
    <text x="${468 * S}" y="${860 * S}" text-anchor="middle" font-family="Arial" font-size="${12 * S}" fill="${NERO}">recycle</text>`;
  for (let y = 884; y < 940; y += 9) o += riga(424, y, 100 + caso() * 10);                                                // produttore
  o += vert(555, 1000, 16, "ZERO ZUCCHERO", `letter-spacing="${3 * S}"`);
  return testo(W, H, o);
}

await salva([
  { input: bianco, left: 576 * S, top: 6 * S },
  { input: davanti, left: 0, top: 0 },
  { input: destra, left: 0, top: 6 * S },
  { input: sinistra, left: W - meta, top: 6 * S },
  { input: zero, left: 0, top: 0 },
  { input: piccolo, left: 305 * S, top: 70 * S },
  { input: retro(), left: 0, top: 0 },
], ROSSO, OUT_BLENDER, OUT_SITO);
