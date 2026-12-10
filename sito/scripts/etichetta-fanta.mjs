/* Etichetta nitida della Fanta Orange slim 33 cl per il modello 3D (blender/scripts/lattina.py).
   Ricostruita dalle foto della lattina (davanti, lato, retro, dall'alto): fondo arancio, davanti il logo ufficiale
   (risorse-3d/fanta-logo.png, "Fanta logo (2018)", Wikimedia Commons, pubblico dominio) con il disco ricolorato
   nell'arancio della lattina, la targhetta verde "Orange", gli spicchi d'arancia e "Original"; sul retro in blu
   il logo piccolo, tabella e ingredienti come righe illeggibili, simboli del riciclo, "Servire fresca",
   "330 ml ℮ / 33 cl" e il riquadro del codice a barre (il numero nella foto non si legge: barre senza numero).
   Dopo il codice a barre (foto del retro) c'è un secondo logo grande, a cavallo della cucitura, e sotto l'etichetta
   ambientale: simbolo tondo e capsula bianca "ALU 41" (codice dell'alluminio).
   Posizioni misurate sulle foto e riportate sulla fascia srotolata (1536 × 1024, centro = davanti).
   Uso (dalla cartella sito):  node scripts/etichetta-fanta.mjs
   Scrive:  ../blender/out/etichette/fanta-lattina.png (3072 × 2048, per Blender)
            ../img/3d/fanta-lattina.jpg               (1536 × 1024, per il disegno di riserva del sito) */
import path from "node:path";
import sharp from "sharp";
import { QUI, S, W, H, BIANCO, testo, codiceABarre, righe, salva } from "./etichetta-comune.mjs";

const OUT_BLENDER = path.resolve(QUI, "../../blender/out/etichette/fanta-lattina.png");
const OUT_SITO = path.resolve(QUI, "../../img/3d/fanta-lattina.jpg");
const ARANCIO = "#F27A12", BLU = "#1E2A78", VERDE = "#3FA535";
const A = [0xf2, 0x7a, 0x12];

// 1. il logo ufficiale: il disco arancio del logo diventa l'arancio della lattina (resta il bordo bianco)
const { data, info } = await sharp(path.join(QUI, "risorse-3d/fanta-logo.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 200 && g > 110 && g < 205 && b < 110) { data[i] = A[0]; data[i + 1] = A[1]; data[i + 2] = A[2]; }
}
const LX = 512, LY = 305, LW = 482, LH = 395;
const grande = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
  .resize(LW * S, LH * S, { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
const piccolo = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
  .resize(124 * S, 98 * S, { fit: "fill", kernel: "lanczos3" }).png().toBuffer();

// il secondo logo comincia a x 1414 e prosegue oltre la cucitura: lo divido in due pezzi
const L2X = 1414, L2Y = 300, PEZZO = W - L2X * S;
const logo2a = await sharp(grande).extract({ left: 0, top: 0, width: PEZZO, height: LH * S }).toBuffer();
const logo2b = await sharp(grande).extract({ left: PEZZO, top: 0, width: LW * S - PEZZO, height: LH * S }).toBuffer();

// 2. spicchi d'arancia (disegnati: buccia, polpa, spicchi), targhetta "Orange" e "Original"
function spicchio(cx, cy, r, gradi) {
  let o = `<g transform="translate(${cx * S} ${cy * S}) rotate(${gradi})">`;
  const R = r * S, arco = (rr) => `M${-rr} 0 A${rr} ${rr} 0 0 0 ${rr} 0 Z`;
  o += `<path d="${arco(R + 4 * S)}" transform="translate(${3 * S} ${5 * S})" fill="#B4500A" opacity=".55"/>`;   // ombra
  o += `<path d="${arco(R)}" fill="#E8730E"/><path d="${arco(R * 0.9)}" fill="#FCE3A6"/><path d="${arco(R * 0.84)}" fill="#F7A21B"/>`;
  for (let k = 1; k < 6; k++) {
    const t = Math.PI * (k / 6);
    o += `<line x1="0" y1="0" x2="${Math.cos(t) * R * 0.84}" y2="${Math.sin(t) * R * 0.84}" stroke="#FCE3A6" stroke-width="${2.6 * S}"/>`;
  }
  o += `<path d="M${-R * 0.12} 0 A${R * 0.12} ${R * 0.12} 0 0 0 ${R * 0.12} 0 Z" fill="#FCE3A6"/>`;
  o += `<line x1="${-R}" y1="0" x2="${R}" y2="0" stroke="#FCE3A6" stroke-width="${2.2 * S}"/></g>`;
  return o;
}
const davanti = testo(W, H,
  spicchio(905, 640, 74, -24) + spicchio(812, 690, 66, -12) +
  `<rect x="${611 * S}" y="${599 * S}" width="${151 * S}" height="${45 * S}" rx="${3 * S}" fill="${BIANCO}"/>
   <rect x="${615 * S}" y="${603 * S}" width="${143 * S}" height="${37 * S}" rx="${2 * S}" fill="${VERDE}"/>
   <text x="${686 * S}" y="${632 * S}" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="${30 * S}" fill="${BIANCO}">Orange</text>
   <text x="${612 * S}" y="${738 * S}" font-family="Arial" font-weight="bold" font-style="italic" font-size="${34 * S}" fill="${BIANCO}" opacity=".95">Original</text>`);

// 3. retro, in blu: "Orange", tabella, ingredienti, riciclo, servire fresca, 330 ml, codice a barre
function retro() {
  const { riga, caso } = righe(BLU, 5);
  let o = `<text x="${1206 * S}" y="${196 * S}" font-family="Arial" font-weight="bold" font-size="${30 * S}" fill="${BIANCO}">Orange</text>`;
  o += `<rect x="${1050 * S}" y="${262 * S}" width="${272 * S}" height="${238 * S}" fill="none" stroke="${BLU}" stroke-width="${2.4 * S}"/>`;
  o += `<rect x="${1050 * S}" y="${262 * S}" width="${272 * S}" height="${22 * S}" fill="${BLU}"/>`;            // testata della tabella
  o += `<rect x="${1060 * S}" y="${271 * S}" width="${190 * S}" height="${4 * S}" fill="${BIANCO}" opacity=".85"/>`;
  for (let y = 290; y < 494; y += 17) {
    o += `<rect x="${1050 * S}" y="${(y + 13) * S}" width="${272 * S}" height="${1.1 * S}" fill="${BLU}" opacity=".7"/>`;
    o += riga(1056, y + 3, 50 + caso() * 60) + riga(1210, y + 3, 44) + riga(1268, y + 3, 46);
  }
  for (let y = 510, i = 0; y < 636; y += 9, i++) o += riga(1050, y, i % 5 === 4 ? 120 : 260 + caso() * 12);         // note e ingredienti
  // riciclo (frecce in cerchio) e "non disperdere" (omino col cestino), disegnati semplici
  o += `<circle cx="${1072 * S}" cy="${816 * S}" r="${27 * S}" fill="none" stroke="${BLU}" stroke-width="${4 * S}"/>
    <path d="M${1056 * S} ${806 * S} q${16 * S} ${-14 * S} ${32 * S} ${2 * S} M${1088 * S} ${826 * S} q${-16 * S} ${14 * S} ${-32 * S} ${-2 * S}" stroke="${BLU}" stroke-width="${5 * S}" fill="none" stroke-linecap="round"/>
    <path d="M${1084 * S} ${798 * S} l${6 * S} ${10 * S} l${-11 * S} ${1 * S} M${1060 * S} ${834 * S} l${-6 * S} ${-10 * S} l${11 * S} ${-1 * S}" fill="${BLU}"/>
    <circle cx="${1080 * S}" cy="${858 * S}" r="${5 * S}" fill="${BLU}"/>
    <path d="M${1080 * S} ${866 * S} l${-4 * S} ${18 * S} l${-8 * S} ${12 * S} M${1078 * S} ${872 * S} l${-12 * S} ${8 * S}" stroke="${BLU}" stroke-width="${4 * S}" fill="none" stroke-linecap="round"/>
    <path d="M${1052 * S} ${880 * S} h${18 * S} l${-2 * S} ${20 * S} h${-14 * S} z" fill="${BLU}"/>
    <text x="${1190 * S}" y="${934 * S}" text-anchor="end" font-family="Arial" font-size="${17 * S}" fill="${BLU}">Servire fresca</text>
    <text x="${1190 * S}" y="${955 * S}" text-anchor="end" font-family="Arial" font-size="${17 * S}" fill="${BLU}">Best served chilled</text>
    <text x="${1190 * S}" y="${1006 * S}" text-anchor="end" font-family="Arial" font-weight="bold" font-size="${40 * S}" fill="${BLU}">330 ml ℮ / 33 cl</text>`;
  o += codiceABarre([1200, 736, 1300, 1016], null, "", BLU);
  // etichetta ambientale sotto il secondo logo: simbolo tondo con due righe, capsula "ALU 41", due righe sotto
  o += `<circle cx="${1440 * S}" cy="${775 * S}" r="${15 * S}" fill="none" stroke="${BLU}" stroke-width="${3.5 * S}"/>
    <path d="M${1433 * S} ${775 * S} l${6 * S} ${7 * S} l${9 * S} ${-13 * S}" stroke="${BLU}" stroke-width="${3.5 * S}" fill="none" stroke-linecap="round"/>
    <rect x="${1420 * S}" y="${860 * S}" width="${48 * S}" height="${72 * S}" rx="${24 * S}" fill="${BIANCO}"/>
    <text x="${1444 * S}" y="${892 * S}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="${15 * S}" fill="${BLU}">ALU</text>
    <text x="${1444 * S}" y="${913 * S}" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="${17 * S}" fill="${BLU}">41</text>`;
  o += riga(1462, 768, 58) + riga(1462, 780, 46) + riga(1420, 808, 92) + riga(1420, 944, 70) + riga(1420, 954, 56);
  return testo(W, H, o);
}

await salva([
  { input: grande, left: LX * S, top: LY * S },
  { input: davanti, left: 0, top: 0 },
  { input: piccolo, left: 1076 * S, top: 160 * S },
  { input: logo2a, left: L2X * S, top: L2Y * S },
  { input: logo2b, left: 0, top: L2Y * S },
  { input: retro(), left: 0, top: 0 },
], ARANCIO, OUT_BLENDER, OUT_SITO);
