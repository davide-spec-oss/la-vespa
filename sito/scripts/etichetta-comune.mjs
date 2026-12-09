/* Pezzi in comune per le etichette delle lattine (etichetta-coca.mjs, etichetta-zero.mjs).
   L'etichetta è la fascia stampata srotolata: 1536 × 1024 "unità foto" (= 360° × altezza della stampa),
   disegnata al doppio (S = 2). Il centro (x 768) è il davanti della lattina. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const QUI = path.dirname(fileURLToPath(import.meta.url));
export const W0 = 1536, H0 = 1024, S = 2, W = W0 * S, H = H0 * S;
export const ROSSO = "#E2101C", BIANCO = "#F8F6F3", NERO = "#151312";
const LOGO = fs.readFileSync(path.join(QUI, "risorse-3d/coca-cola-logo.svg"), "utf8");   // Wikimedia Commons, pubblico dominio

// il logo ufficiale nel colore e nel riquadro voluti; ruota -90 = si legge dal basso verso l'alto, come sulle slim
export const logo = (lungo, spesso, ruota, colore) =>
  sharp(Buffer.from(LOGO.replace(/fill="#e61d2b"/i, `fill="${colore}"`)), { density: 1200 })
    .resize(Math.round(lungo), Math.round(spesso), { fit: "fill" }).rotate(ruota, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();

export const testo = (w, h, corpo) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${corpo}</svg>`);

// codice EAN-13 (bit da 95 moduli)
export function ean13(c) {
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const R = L.map((x) => [...x].map((b) => (b === "1" ? "0" : "1")).join("")), G = R.map((x) => [...x].reverse().join(""));
  const par = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"][+c[0]];
  let b = "101";
  for (let i = 1; i <= 6; i++) b += (par[i - 1] === "L" ? L : G)[+c[i]];
  b += "01010";
  for (let i = 7; i <= 12; i++) b += R[+c[i]];
  return b + "101";
}
// riquadro bianco con il codice a barre ruotato (si legge dal basso), come sulle lattine: [x0, y0, x1, y1] in unità foto
// numero null = barre senza numero (quando il codice della foto non si legge: non se ne inventa uno)
// mis = { lunga, corta, xNum, corpo } per fissare a mano le misure (in unità foto); se manca si ricavano dalla larghezza
export function codiceABarre([bx0, by0, bx1, by1], numero, scritta, colore = NERO, mis = {}) {
  let bit = numero ? ean13(numero) : "101";
  if (!numero) {   // tratti alterni di 1–4 moduli, come un codice vero
    let r = 7, v = "0";
    while (bit.length < 92) { r = (r * 9301 + 49297) % 233280; bit += v.repeat(1 + (r % 4)); v = v === "0" ? "1" : "0"; }
    bit = bit.slice(0, 92) + "101";
  }
  const mod = (by1 - by0 - 22) / bit.length, largo = bx1 - bx0;
  let barre = "";
  for (let i = 0; i < bit.length; i++) if (bit[i] === "1") {
    const lungo = i < 3 || (i >= 45 && i < 50) || i >= 92;          // le guardie scendono un po' di più
    barre += `<rect x="${(bx0 + 10) * S}" y="${(by1 - 11 - (i + 1) * mod) * S}" width="${(lungo ? mis.lunga ?? largo * 0.83 : mis.corta ?? largo * 0.79) * S}" height="${mod * S + 0.3}" fill="${colore}"/>`;
  }
  return `<rect x="${bx0 * S}" y="${by0 * S}" width="${largo * S}" height="${(by1 - by0) * S}" rx="${4 * S}" fill="${BIANCO}"/>${barre}
    <text transform="translate(${(bx0 + (mis.xNum ?? largo * 0.96)) * S} ${(by1 - 8) * S}) rotate(-90)" font-family="Arial" font-size="${(mis.corpo ?? largo * 0.072) * S}" letter-spacing="${1.6 * S}" fill="${colore}">${scritta || ""}</text>`;
}

// testo minuto (ingredienti, tabelle, avvertenze): "parole" illeggibili a quella misura anche dal vero; nessun valore inventato
export function righe(colore, seme = 1) {
  let r = seme; const caso = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  const riga = (x, y, w, h = 3.4) => {
    let o = "", p = x;
    while (p < x + w - 6) { const l = Math.min(x + w - p, 6 + caso() * 30); o += `<rect x="${p * S}" y="${y * S}" width="${l * S}" height="${h * S}" rx="${1.2 * S}" fill="${colore}" opacity=".85"/>`; p += l + 4; }
    return o;
  };
  return { riga, caso };
}

// misure diverse (es. la fascia della bottiglia): mis = { w, h } in unità foto
// outSito null = niente copia per il sito
export async function salva(composti, fondo, outBlender, outSito, mis = { w: W0, h: H0 }) {
  const base = await sharp({ create: { width: mis.w * S, height: mis.h * S, channels: 3, background: fondo } }).png().toBuffer();
  const finale = await sharp(base).composite(composti).png().toBuffer();
  fs.mkdirSync(path.dirname(outBlender), { recursive: true });
  await sharp(finale).png({ compressionLevel: 9 }).toFile(outBlender);
  if (outSito) await sharp(finale).resize(mis.w, mis.h, { kernel: "lanczos3" }).jpeg({ quality: 86, mozjpeg: true }).toFile(outSito);
  console.log("Etichetta:", outBlender, outSito ? "e " + outSito : "");
}
