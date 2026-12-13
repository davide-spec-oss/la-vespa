/* Birre in 3D, passo 2: le trame delle etichette dalle immagini "stese" di Nano Banana
   (Materiali/birre-3d/<id>/nb-etichetta*.jpg: corpo fronte e retro, fascetta del collo sotto).
   Per ogni birra: ritaglia i pezzi, sfoca forte il testo minuto del retro e la tabella nutrizionale (regola del sito:
   nessun testo, numero o codice inventato leggibile; restano il nome, i gradi, la misura, sigilli e loghi), sbianca
   codici a barre e QR, corregge i colori sbagliati confrontati con le foto vere, toglie il fondo (canale alfa),
   raddrizza la fascetta del collo (stesa ad arco: sulla bottiglia il bordo alto è un cerchio orizzontale) e mette
   tutto in un'unica trama per birra, alla stessa densità (px per mm sulla bottiglia).
   Esce blender/out/birre-trame/<id>.png (RGBA) + <id>.json (dove sta ogni pezzo nella trama e le sue proporzioni).
   Le misure vere (altezza delle etichette sulla bottiglia) vengono da birre-sagome.mjs: va lanciato prima.

   Uso (dalla cartella sito):  node scripts/etichette-birre.mjs [id]

   Tipi di pezzo:  "rett" = etichetta rettangolare di carta, piena fino al bordo del ritaglio;
                   "carta" = etichetta di carta sagomata: il fondo bianco intorno (riempito dal bordo) diventa trasparente;
                   "stampa" = stampa su vetro o pellicola trasparente: il fondo indicato diventa trasparente e
                   l'inchiostro resta (Heineken collo e retro, Corona). */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const BASE = path.resolve("../Materiali/birre-3d");
const DATI = path.resolve("../blender/out/birre-dati");
const OUT = path.resolve("../blender/out/birre-trame");
const PX_MM = 8;          // densità della trama sulla bottiglia
const LARGO = 2048;       // larghezza dell'atlante
const PAD = 10;           // margine fra i pezzi (colori allungati dentro, niente cuciture)

// coordinate misurate sull'anteprima larga 2576 px delle immagini 2688 × 1512: D() le porta ai pixel veri
const K = 2688 / 2576;
const D = (...r) => r.map((v) => Math.round(v * K));

// ---------- le birre ----------
// fronte/retro/collo: { tipo, r: riquadro [x0,y0,x1,y1] } · sfoca: testo minuto (gaussiana forte), tranne "tieni" ·
// sigilli: tenuti (ellisse nel riquadro) con le micro-scritte appena sfocate · lieve: gaussiana leggera ·
// bianco: codici da lasciare vuoti · colore: [[da, a, tolleranza], ...] · imbianca: nei riquadri il testo grigio
// diventa bianco (restano i colori pieni: verde, rosso), tranne "salva"
// medaglione: colonne del medaglione della fascetta (escluse dalla misura dell'arco) · gradi: quanto giro copre · bianchiPieni: riquadri bianchi
// pieni sulle stampe trasparenti (lotto e data, vuoti)
const BIRRE = {
  "zotler-gold": {
    fronte: { tipo: "rett", r: D(475, 88, 1267, 974) },
    retro: { tipo: "rett", r: D(1428, 98, 2092, 962) },
    collo: { tipo: "carta", r: D(786, 1024, 1794, 1392), gradi: 190, medaglione: D(1148, 1428) },
    sfoca: [D(1450, 118, 2070, 945), D(980, 750, 1055, 805)],
    tieni: [D(1480, 125, 1650, 205), D(1450, 820, 1575, 945), D(1930, 820, 2055, 945), D(1985, 460, 2065, 535)],
    sigilli: [D(1835, 595, 2085, 805)],
    lieve: [D(505, 805, 640, 940)]
  },
  "zotler-pils": {
    fronte: { tipo: "rett", r: D(422, 80, 1248, 981) },
    retro: { tipo: "rett", r: D(1474, 90, 2147, 972) },
    collo: { tipo: "carta", r: D(974, 1039, 1606, 1388), gradi: 190, medaglione: D(1168, 1410) },
    sfoca: [D(1492, 106, 2130, 952)],
    tieni: [D(1535, 120, 1680, 195), D(1500, 825, 1625, 935), D(1995, 828, 2115, 935), D(2048, 452, 2122, 522)],
    sigilli: [D(1900, 595, 2145, 805)]
  },
  "zotler-korbinian-dunkel": {
    fronte: { tipo: "rett", r: D(883, 80, 1692, 980) },
    retro: { tipo: "rett", r: D(203, 221, 772, 932) },
    collo: { tipo: "carta", r: D(939, 1024, 1637, 1411), gradi: 190, medaglione: D(1158, 1418) },
    sfoca: [D(232, 250, 742, 902)],
    tieni: [D(240, 255, 420, 320), D(240, 805, 345, 900), D(632, 805, 735, 900), D(683, 512, 742, 572)],
    sigilli: [D(568, 628, 752, 785)],
    lieve: [D(905, 815, 1048, 958)],
    // Gemini l'ha fatta marrone caldo e chiaro: nelle foto vere il fondo è un bruno-grigio scuro (bianco dell'ovale come riferimento)
    colore: [[[99, 65, 39], [80, 63, 52], 55], [[67, 40, 17], [58, 47, 40], 35]]
  },
  "zotler-hefeweizen-hell": {
    fronte: { tipo: "rett", r: D(395, 61, 1285, 943) },
    retro: { tipo: "rett", r: D(1523, 71, 2172, 930) },
    collo: { tipo: "carta", r: D(793, 1008, 1786, 1392), gradi: 190, medaglione: D(1160, 1415) },
    sfoca: [D(1537, 86, 2158, 916), D(478, 785, 608, 915)],
    tieni: [D(1548, 98, 1755, 170), D(1555, 800, 1668, 905), D(2030, 805, 2148, 905), D(2088, 428, 2160, 500)],
    sigilli: [D(1940, 578, 2178, 762)],
    // il giallo steso è arancio; nelle foto vere (bilanciate sul bianco) e nella sagoma è giallo limone
    colore: [[[243, 179, 19], [245, 206, 42], 70]]
  },
  "zotler-festbier": {
    fronte: { tipo: "rett", r: D(483, 69, 1263, 953) },
    retro: { tipo: "rett", r: D(1455, 115, 2097, 945) },
    collo: { tipo: "carta", r: D(901, 1016, 1675, 1395), gradi: 190, medaglione: D(1135, 1440), erodi: 1, soglia: 150 },   // Gemini: bordo argentato spesso, via anche quello
    sfoca: [D(1488, 148, 2075, 912), D(508, 800, 645, 945)],
    tieni: [D(1500, 165, 1710, 228), D(1503, 800, 1612, 895), D(1948, 802, 2062, 895), D(2003, 478, 2068, 540)],
    sigilli: [D(1868, 598, 2082, 782)]
  },
  "heineken-33cl": {
    fronte: { tipo: "carta", r: D(433, 73, 1135, 978) },
    // retro e collo: nelle foto vere sono stampa bianca su pellicola trasparente (Gemini li ha fatti verdi pieni)
    retro: { tipo: "stampa", r: D(1470, 155, 2145, 891), fondo: [28, 119, 59], pieno: 200 },
    collo: { tipo: "stampa", r: D(1245, 1100, 1330, 1345), fondo: [28, 119, 59], pieno: 200 },
    // davanti: le scritte minute intorno alla stella e alle medaglie (in parte inventate) si tolgono: resta il bianco
    imbianca: [D(618, 258, 945, 440), D(622, 598, 945, 800)],
    salva: [D(672, 608, 893, 658)],
    sfoca: [D(1490, 190, 2125, 650), D(1945, 710, 2125, 872), D(1495, 842, 1640, 866)],
    bianchiPieni: [D(1495, 725, 1785, 840), D(1790, 712, 1938, 862)]
  },
  "san-miguel-1-litro": {
    // una sola etichetta che gira intorno (nelle foto vere il retro è vetro nudo: il retro di Gemini è inventato)
    fronte: { tipo: "carta", r: D(161, 169, 1280, 1288) },
    sfoca: [D(176, 182, 352, 985), D(555, 942, 885, 972), D(1138, 712, 1258, 962), D(1138, 1002, 1258, 1252), D(1152, 572, 1252, 634), D(1160, 372, 1258, 470)],
    bianco: [D(1093, 192, 1257, 352)]
  },
  "corona-cero-33cl": {
    // stampa su vetro trasparente: le parti bianche di Gemini sono vetro; la parte bassa è blu notte con il sole d'oro
    fronte: { tipo: "corona", r: D(255, 168, 1226, 1305), bassa: D(728, 1128), blu: [20, 40, 72] },
    // nelle foto vere il retro è inchiostro bianco sul vetro (Gemini l'ha disegnato blu su bianco)
    retro: { tipo: "stampa", r: D(1428, 178, 2308, 1270), fondo: [255, 255, 255], pieno: 280, inchiostro: [246, 246, 242] },
    sfoca: [D(1450, 195, 1835, 330), D(1450, 338, 2285, 880), D(1450, 835, 2072, 1148)],
    bianchiPieni: [D(1452, 1160, 1855, 1252), D(2088, 940, 2286, 1252)]
  }
};

// ---------- immagini RGBA in memoria ----------
const nuova = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
async function leggi(f) {
  const { data, info } = await sharp(f).removeAlpha().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, d: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
}
function ritaglia(im, [x0, y0, x1, y1]) {
  const o = nuova(x1 - x0, y1 - y0);
  for (let y = 0; y < o.h; y++) o.d.set(im.d.subarray(((y0 + y) * im.w + x0) * 4, ((y0 + y) * im.w + x1) * 4), y * o.w * 4);
  return o;
}
const copia = (im) => ({ w: im.w, h: im.h, d: new Uint8ClampedArray(im.d) });
async function sfocaRiquadro(im, [x0, y0, x1, y1], sigma) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(im.w, x1); y1 = Math.min(im.h, y1);
  if (x1 - x0 < 4 || y1 - y0 < 4) return;
  const pezzo = ritaglia(im, [x0, y0, x1, y1]);
  const b = await sharp(Buffer.from(pezzo.d.buffer), { raw: { width: pezzo.w, height: pezzo.h, channels: 4 } }).blur(sigma).raw().toBuffer();
  for (let y = 0; y < pezzo.h; y++) im.d.set(b.subarray(y * pezzo.w * 4, (y + 1) * pezzo.w * 4), ((y0 + y) * im.w + x0) * 4);
}
function incolla(dst, src, [x0, y0, x1, y1]) {
  for (let y = Math.max(0, y0); y < Math.min(dst.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(dst.w, x1); x++) {
    const i = (y * dst.w + x) * 4; for (let k = 0; k < 4; k++) dst.d[i + k] = src.d[i + k];
  }
}
function riempi(im, [x0, y0, x1, y1], c) {
  for (let y = Math.max(0, y0); y < Math.min(im.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(im.w, x1); x++) {
    const i = (y * im.w + x) * 4; im.d[i] = c[0]; im.d[i + 1] = c[1]; im.d[i + 2] = c[2]; im.d[i + 3] = 255;
  }
}
// sposta i colori vicini a "da" verso "a" (peso morbido sulla distanza: i bordi antialias si spostano a metà)
function ricolora(im, da, a, tol) {
  for (let i = 0; i < im.d.length; i += 4) {
    const dd = Math.hypot(im.d[i] - da[0], im.d[i + 1] - da[1], im.d[i + 2] - da[2]);
    const w = Math.exp(-((dd / tol) ** 2) * 2.3);
    for (let k = 0; k < 3; k++) im.d[i + k] = im.d[i + k] + (a[k] - da[k]) * w;
  }
}
const quasiBianco = (im, i, lim = 224) => Math.min(im.d[i], im.d[i + 1], im.d[i + 2]) > lim && Math.max(im.d[i], im.d[i + 1], im.d[i + 2]) - Math.min(im.d[i], im.d[i + 1], im.d[i + 2]) < 26;

// carta: il bianco collegato al bordo del ritaglio è fondo → trasparente (soglia più bassa: anche il grigio chiaro);
// poi il bordo dell'alfa si ammorbidisce di 1 px
function alfaCarta(im, erodi = 0, soglia = 224) {
  const { w, h } = im, fuori = new Uint8Array(w * h), pila = [];
  for (let x = 0; x < w; x++) pila.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) pila.push(y * w, y * w + w - 1);
  while (pila.length) {
    const p = pila.pop();
    if (fuori[p] || !quasiBianco(im, p * 4, soglia)) continue;
    fuori[p] = 1;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) pila.push(p - 1); if (x < w - 1) pila.push(p + 1); if (y > 0) pila.push(p - w); if (y < h - 1) pila.push(p + w);
  }
  for (let e = 0; e < erodi; e++) {                       // erode: toglie la riga di contorno grigia
    const prima = fuori.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (!prima[p] && (prima[p - 1] || prima[p + 1] || prima[p - w] || prima[p + w])) fuori[p] = 1; }
  }
  for (let p = 0; p < w * h; p++) im.d[p * 4 + 3] = fuori[p] ? 0 : 255;
}
// contorno liscio: media dell'alfa su un quadrato di lato 2r+1, poi di nuovo netto a metà (il bordo seghettato di Gemini
// e quello lasciato dal riempimento del bianco diventano una curva pulita, come il taglio vero della fascetta)
function lisciaAlfa(im, r = 3) {
  const { w, h } = im, a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) a[p] = im.d[p * 4 + 3] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { t += a[y * w + xx]; n++; } }
    b[y * w + x] = t / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { t += b[yy * w + x]; n++; } }
    im.d[(y * w + x) * 4 + 3] = t / n >= 0.5 ? 255 : 0;
  }
}
// stampa: alfa dalla distanza dal colore di fondo (0 sul fondo, 1 dalla distanza "pieno" in su) e colore dell'inchiostro
// "smescolato" dal fondo (c = a·inchiostro + (1 − a)·fondo): le scritte sfocate restano un velo d'inchiostro, non di fondo
function alfaStampa(im, fondo, pieno = 200) {
  for (let i = 0; i < im.d.length; i += 4) {
    const dd = Math.hypot(im.d[i] - fondo[0], im.d[i + 1] - fondo[1], im.d[i + 2] - fondo[2]);
    const a = Math.max(0, Math.min(1, (dd - 14) / (pieno - 14)));
    if (a > 0.02) for (let k = 0; k < 3; k++) im.d[i + k] = (im.d[i + k] - (1 - a) * fondo[k]) / a;
    im.d[i + 3] = Math.round(a * 255);
  }
}

// fascetta del collo: stesa ad arco o a V, sulla bottiglia il bordo alto è un cerchio orizzontale. Si misura il bordo
// alto colonna per colonna (fuori dal medaglione, che sporge sopra e sotto: lì si interpola), si liscia e si sposta
// ogni colonna in verticale finché il bordo alto è dritto. Le punte arrotondate (6% per lato) seguono la colonna vicina.
function raddrizza(im, med) {
  const alto = new Array(im.w).fill(NaN);
  for (let x = 0; x < im.w; x++) {
    if (x >= med[0] && x <= med[1]) continue;
    let y = 0; while (y < im.h && im.d[(y * im.w + x) * 4 + 3] < 128) y++;
    let n = 0; for (let yy = y; yy < im.h; yy++) if (im.d[(yy * im.w + x) * 4 + 3] >= 128) n++;
    if (y < im.h && n > im.h * 0.12) alto[x] = y;
  }
  const buone = alto.map((v, x) => (Number.isNaN(v) ? -1 : x)).filter((x) => x >= 0);
  const xa = buone[0], xb = buone[buone.length - 1], m = Math.round((xb - xa) * 0.06);
  // mediana mobile (21 colonne) sulle colonne buone, poi interpolazione lineare nei buchi e costante alle punte
  const lis = new Array(im.w).fill(NaN);
  for (let x = xa + m; x <= xb - m; x++) {
    if (Number.isNaN(alto[x])) continue;
    const v = []; for (let k = -10; k <= 10; k++) { const q = alto[x + k]; if (x + k >= xa + m && x + k <= xb - m && !Number.isNaN(q)) v.push(q); }
    v.sort((a, b) => a - b); lis[x] = v[v.length >> 1];
  }
  const noti = lis.map((v, x) => (Number.isNaN(v) ? -1 : x)).filter((x) => x >= 0);
  const bordo = (x) => {
    if (x <= noti[0]) return lis[noti[0]];
    if (x >= noti[noti.length - 1]) return lis[noti[noti.length - 1]];
    let k = 0; while (noti[k + 1] < x) k++;
    const a = noti[k], b = noti[k + 1]; return lis[a] + (lis[b] - lis[a]) * (x - a) / (b - a);
  };
  // riferimento: il bordo accanto al medaglione (lì la stesa di Gemini è già all'altezza giusta)
  const rif = (bordo(med[0] - 1) + bordo(med[1] + 1)) / 2;
  const sposta = Array.from({ length: im.w }, (_, x) => Math.round(rif - bordo(x)));   // > 0: la colonna scende
  const su = Math.max(0, -Math.min(...sposta)), giu = Math.max(0, ...sposta);
  const o = nuova(im.w, im.h + su + giu);
  for (let x = 0; x < im.w; x++) {
    const dy = sposta[x] + su;
    for (let y = 0; y < im.h; y++) { const s = (y * im.w + x) * 4, t = ((y + dy) * o.w + x) * 4; for (let k = 0; k < 4; k++) o.d[t + k] = im.d[s + k]; }
  }
  const t = taglia(o);
  return { im: t, med: [med[0] - t.x0, med[1] - t.x0], freccia: Math.max(...sposta) - Math.min(...sposta) };
}
// taglia sul riquadro dell'alfa
function taglia(im) {
  let x0 = im.w, y0 = im.h, x1 = 0, y1 = 0;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.d[(y * im.w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const o = ritaglia(im, [x0, y0, x1 + 1, y1 + 1]);
  o.x0 = x0;
  return o;
}

// accorcia le ali della fascetta del collo: toglie colonne a metà di ogni ala (dove la fascia è dritta e uniforme),
// medaglione e punte restano come sono
function accorcia(im, med, togli) {
  const ali = [med[0], im.w - med[1]], via = new Set();
  [Math.round(togli / 2), togli - Math.round(togli / 2)].forEach((n, lato) => {
    n = Math.min(n, Math.round(ali[lato] * 0.75));
    const c = lato ? Math.round((med[1] + im.w) / 2) : Math.round(med[0] / 2);
    for (let x = c - (n >> 1); x < c - (n >> 1) + n; x++) via.add(x);
  });
  const resta = [...Array(im.w).keys()].filter((x) => !via.has(x));
  const o = nuova(resta.length, im.h);
  resta.forEach((x, k) => { for (let y = 0; y < im.h; y++) o.d.set(im.d.subarray((y * im.w + x) * 4, (y * im.w + x) * 4 + 4), (y * o.w + k) * 4); });
  return o;
}
const raggioA = (profilo, z) => profilo.reduce((m, p) => (Math.abs(p[1] - z) < Math.abs(m[1] - z) ? p : m))[0];

// i colori si allungano sotto le parti trasparenti (media pesata dall'alfa, prima vicina poi larga):
// niente aloni chiari o scuri sui bordi quando la trama si rimpicciolisce
async function allunga(im) {
  const pre = Buffer.alloc(im.d.length);
  for (let i = 0; i < im.d.length; i += 4) { const a = im.d[i + 3] / 255; pre[i] = im.d[i] * a; pre[i + 1] = im.d[i + 1] * a; pre[i + 2] = im.d[i + 2] * a; pre[i + 3] = im.d[i + 3]; }
  const sfoc = (s) => sharp(pre, { raw: { width: im.w, height: im.h, channels: 4 } }).blur(s).raw().toBuffer();
  const [vicina, larga] = await Promise.all([sfoc(3), sfoc(16)]);
  for (let i = 0; i < im.d.length; i += 4) {
    if (im.d[i + 3] === 255) continue;
    const b = vicina[i + 3] > 12 ? vicina : larga[i + 3] > 1 ? larga : null;
    if (b) for (let k = 0; k < 3; k++) im.d[i + k] = Math.min(255, (b[i + k] / b[i + 3]) * 255);
  }
}

async function scala(im, w, h) {
  const b = await sharp(Buffer.from(im.d.buffer), { raw: { width: im.w, height: im.h, channels: 4 } }).resize(w, h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  return { w, h, d: new Uint8ClampedArray(b.buffer, b.byteOffset, b.length) };
}

// lunghezza lungo il profilo fra due quote (l'etichetta sta sulla superficie, non in verticale)
function lunghezza(profilo, za, zb) {
  let L = 0;
  for (let i = 1; i < profilo.length; i++) {
    const [r0, z0] = profilo[i - 1], [r1, z1] = profilo[i];
    const a = Math.max(za, Math.min(z0, z1)), b = Math.min(zb, Math.max(z0, z1));
    if (b <= a || z1 === z0) continue;
    L += Math.hypot(r1 - r0, z1 - z0) * (b - a) / Math.abs(z1 - z0);
  }
  return L;
}

// ---------- una birra ----------
async function birra(id, cfg) {
  const dir = path.join(BASE, id);
  const f = fs.readdirSync(dir).find((x) => x.startsWith("nb-etichetta"));
  const orig = await leggi(path.join(dir, f));
  const sag = JSON.parse(fs.readFileSync(path.join(DATI, `${id}.json`), "utf8"));

  // 1) sfocature sull'immagine intera (poi si rimettono le parti da tenere), codici bianchi, colore
  const im = copia(orig);
  for (const r of cfg.sfoca || []) await sfocaRiquadro(im, r, 7);
  for (const r of cfg.tieni || []) incolla(im, orig, r);
  for (const r of cfg.lieve || []) { incolla(im, orig, r); await sfocaRiquadro(im, r, 1.6); }
  for (const r of cfg.sigilli || []) {
    const lie = copia(orig); await sfocaRiquadro(lie, r, 1.3);
    const [x0, y0, x1, y1] = r, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) incolla(im, lie, [x, y, x + 1, y + 1]);
  }
  for (const r of cfg.imbianca || []) for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) {
    if ((cfg.salva || []).some((q) => x >= q[0] && x < q[2] && y >= q[1] && y < q[3])) continue;
    const i = (y * im.w + x) * 4, mn = Math.min(im.d[i], im.d[i + 1], im.d[i + 2]), mx = Math.max(im.d[i], im.d[i + 1], im.d[i + 2]);
    if (mx - mn < 70) { const w = Math.min(1, (70 - (mx - mn)) / 25); for (let k = 0; k < 3; k++) im.d[i + k] += (250 - im.d[i + k]) * w; }
  }
  for (const r of cfg.bianco || []) riempi(im, r, [255, 255, 255]);
  for (const c of cfg.colore || []) ricolora(im, ...c);

  // 2) i pezzi
  const pezzi = [];
  for (const nome of ["fronte", "retro", "collo"]) {
    const p = cfg[nome];
    if (!p) continue;
    let pz = ritaglia(im, p.r), nota = "";
    if (p.tipo === "rett") for (let i = 3; i < pz.d.length; i += 4) pz.d[i] = 255;
    else if (p.tipo === "carta") {
      // la fascetta del collo: via il filo bianco-grigio che Gemini lascia intorno (2 px, o "erodi") e contorno lisciato
      if (nome === "collo") { alfaCarta(pz, p.erodi ?? 2, p.soglia); lisciaAlfa(pz, 3); } else alfaCarta(pz, 0);
    }
    else if (p.tipo === "stampa") {
      const fuori = copia(pz); alfaCarta(fuori, 2);          // il bianco intorno al pezzo (e il filo del contorno) resta fuori
      alfaStampa(pz, p.fondo, p.pieno);
      for (let i = 3; i < pz.d.length; i += 4) pz.d[i] = Math.min(pz.d[i], fuori.d[i]);
      if (p.inchiostro) for (let i = 0; i < pz.d.length; i += 4) for (let k = 0; k < 3; k++) pz.d[i + k] = p.inchiostro[k];
      // il testo minuto sfocato, su una stampa trasparente ritagliata a 0,5 (MASK), diventerebbe una fila di macchie:
      // sul vetro resta solo quello che si legge davvero (nome, gradi, misura, simboli) e i riquadri bianchi
      for (const r of cfg.sfoca || []) for (let y = Math.max(r[1], p.r[1]); y < Math.min(r[3], p.r[3]); y++) for (let x = Math.max(r[0], p.r[0]); x < Math.min(r[2], p.r[2]); x++) {
        if ((cfg.tieni || []).some((q) => x >= q[0] && x < q[2] && y >= q[1] && y < q[3])) continue;
        pz.d[((y - p.r[1]) * pz.w + (x - p.r[0])) * 4 + 3] = 0;
      }
      for (const b of cfg.bianchiPieni || []) riempi(pz, [b[0] - p.r[0], b[1] - p.r[1], b[2] - p.r[0], b[3] - p.r[1]], [250, 250, 248]);
    } else if (p.tipo === "corona") {
      // fuori dall'etichetta trasparente; sopra: il bianco è vetro (un velo appena); sotto: il bianco diventa blu notte
      alfaCarta(pz, 3);
      const yb = p.bassa.map((v) => v - p.r[1]);
      for (let y = 0; y < pz.h; y++) for (let x = 0; x < pz.w; x++) {
        const i = (y * pz.w + x) * 4;
        if (!pz.d[i + 3]) continue;
        const mn = Math.min(pz.d[i], pz.d[i + 1], pz.d[i + 2]), mx = Math.max(pz.d[i], pz.d[i + 1], pz.d[i + 2]);
        const bianco = Math.max(0, Math.min(1, (mn - 150) / 80)) * (mx - mn < 40 ? 1 : 0);   // 1 = carta bianca di Gemini
        if (y < yb[0]) pz.d[i + 3] = Math.round(255 * (1 - bianco * 0.9));
        else if (y < yb[1]) for (let k = 0; k < 3; k++) pz.d[i + k] = pz.d[i + k] + (p.blu[k] - pz.d[i + k]) * bianco;
      }
    }
    if (nome === "collo" && p.medaglione) {
      const rad = raddrizza(pz, [p.medaglione[0] - p.r[0], p.medaglione[1] - p.r[0]]);
      pz = rad.im; nota = ` (bordo alto raddrizzato: ${rad.freccia} px)`;
      // nelle foto vere la fascetta copre circa metà del giro: le ali stese da Gemini a volte sono molto più lunghe
      const q = sag.etichette.collo, L = lunghezza(sag.profilo, q[0], q[1]);
      const voluti = Math.round((p.gradi * Math.PI / 180) * raggioA(sag.profilo, (q[0] + q[1]) / 2) / L * pz.h);
      if (p.gradi && voluti < pz.w - 4) { nota += `, ali accorciate di ${Math.round((pz.w - voluti) / pz.h * L * 1000)} mm`; pz = accorcia(pz, rad.med, pz.w - voluti); }
    } else if (p.tipo !== "stampa") pz = taglia(pz);      // la stampa resta intera: le scritte stanno al loro posto
    // misure vere: altezza lungo la superficie fra le quote dell'etichetta (sagoma), larghezza in proporzione
    const q = sag.etichette[nome];
    if (!q) throw new Error(`${id}: manca la quota dell'etichetta "${nome}" nella sagoma`);
    const L = lunghezza(sag.profilo, q[0], q[1]);
    const h = Math.round(L * 1000 * PX_MM), w = Math.round(h * pz.w / pz.h);
    pezzi.push({ nome, tipo: p.tipo === "stampa" || p.tipo === "corona" ? "stampa" : "carta", im: await scala(pz, w, h), aspetto: pz.w / pz.h, L, nota });
  }

  // 3) atlante: "skyline" (ogni pezzo nel punto più basso libero), larghezza fissa
  const ordine = pezzi.slice().sort((a, b) => b.im.h - a.im.h);
  const cielo = new Array(LARGO).fill(0);
  for (const p of ordine) {
    const W = p.im.w + 2 * PAD;
    if (W > LARGO) throw new Error(`${id}: pezzo ${p.nome} troppo largo (${W})`);
    let meglio = null;
    for (let x = 0; x + W <= LARGO; x += 4) { const y = Math.max(...cielo.slice(x, x + W)); if (!meglio || y < meglio.y) meglio = { x, y }; }
    p.x = meglio.x + PAD; p.y = meglio.y + PAD;
    for (let x = meglio.x; x < meglio.x + W; x++) cielo[x] = meglio.y + p.im.h + 2 * PAD;
  }
  const H = Math.ceil(Math.max(...cielo) / 4) * 4;
  const atl = nuova(LARGO, H);
  for (const p of pezzi) for (let y = 0; y < p.im.h; y++) atl.d.set(p.im.d.subarray(y * p.im.w * 4, (y + 1) * p.im.w * 4), ((p.y + y) * LARGO + p.x) * 4);
  await allunga(atl);
  fs.mkdirSync(OUT, { recursive: true });
  await sharp(Buffer.from(atl.d.buffer), { raw: { width: LARGO, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${id}.png`));
  const info = {
    id, larghezza: LARGO, altezza: H, pxPerMm: PX_MM,
    pezzi: Object.fromEntries(pezzi.map((p) => [p.nome, {
      tipo: p.tipo, aspetto: +p.aspetto.toFixed(4), lunghezza: +p.L.toFixed(5),
      // UV di Blender (v dal basso): sinistra, basso, destra, alto
      uv: [+(p.x / LARGO).toFixed(6), +(1 - (p.y + p.im.h) / H).toFixed(6), +((p.x + p.im.w) / LARGO).toFixed(6), +(1 - p.y / H).toFixed(6)]
    }]))
  };
  fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify(info, null, 1) + "\n");
  console.log(`${id}: trama ${LARGO} × ${H}; ` + pezzi.map((p) => `${p.nome} ${p.im.w}×${p.im.h} px (${(p.L * 1000).toFixed(0)} mm)${p.nota}`).join(", "));
}

const solo = process.argv[2];
for (const [id, cfg] of Object.entries(BIRRE)) if (!solo || solo === id) await birra(id, cfg);
