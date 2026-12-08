/* Etichetta vera di una lattina dalle foto fatte in pizzeria (giro intorno alla lattina, una foto ogni 40–60°).
   Per ogni foto: trova la lattina (il rosso), i bordi a destra e a sinistra e l'inizio e la fine della stampa,
   poi "srotola" il cilindro (x = centro + raggio · sin θ). Le strisce si allineano tra loro (scarto minimo nella
   parte in comune), si chiude il giro a 360° e si cuciono, prendendo da ogni foto soprattutto il centro.
   Luce e riflessi delle foto si appiattiscono (la luce la mette poi la scena 3D) e il colore va sul bianco vero.
   Uso: node scripts/lattina-foto.mjs <uscita.jpg> <foto1> <foto2> ...   (le foto in ordine di giro)
   Facoltativo: DEBUG=<cartella> salva un foglio con i bordi trovati. */
import sharp from "sharp";

const [uscita, ...foto] = process.argv.slice(2);
const W = 1536, H = 1024;          // la fascia finale: 360° × altezza della stampa
const TMAX = 72;                   // gradi usati per foto, a destra e a sinistra del centro
const PASSO = 0.5;
const SPOSTA = +(process.env.SPOSTA || 19);   // gradi: porta il marchio al centro della fascia (davanti alla camera)                 // risoluzione delle strisce (gradi per colonna)
const rad = (g) => (g * Math.PI) / 180;

async function leggi(f) {
  const { data, info } = await sharp(f).rotate().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}
const rosso = (im, x, y) => { const i = (y * im.w + x) * 3, r = im.d[i], g = im.d[i + 1], b = im.d[i + 2]; const mx = Math.max(g, b); return r > 45 && r - mx > 28 && r > 1.5 * mx; };

// retta robusta y → x (oppure parabola) con scarto dei punti lontani
function adatta(pt, grado) {
  let p = pt.slice(), coef = null;
  for (let giro = 0; giro < 4; giro++) {
    coef = grado === 1 ? retta(p) : parabola(p);
    const res = pt.map(([a, b]) => Math.abs(b - valuta(coef, a)));
    const ord = res.slice().sort((a, b) => a - b), mad = ord[Math.floor(ord.length / 2)] || 1;
    p = pt.filter((_, i) => res[i] < Math.max(3, 2.5 * mad));
  }
  return coef;
}
const valuta = (c, a) => c.reduce((s, k, i) => s + k * a ** i, 0);
function retta(p) {
  const n = p.length, sa = p.reduce((s, q) => s + q[0], 0), sb = p.reduce((s, q) => s + q[1], 0);
  const saa = p.reduce((s, q) => s + q[0] * q[0], 0), sab = p.reduce((s, q) => s + q[0] * q[1], 0);
  const m = (n * sab - sa * sb) / (n * saa - sa * sa || 1);
  return [(sb - m * sa) / n, m];
}
function parabola(p) { // b = c0 + c2·a² (simmetrica, a già centrata)
  const q = p.map(([a, b]) => [a * a, b]);
  const [c0, c2] = retta(q);
  return [c0, 0, c2];
}

// la lattina = la macchia rossa più grande, dopo aver "chiuso" scritte e nastro bianco (griglia a passo 4,
// rosso allargato di 6 celle); i pezzi uno sopra l'altro (il nastro che taglia la lattina) si uniscono
function macchia(im) {
  const P = 4, gw = Math.ceil(im.w / P), gh = Math.ceil(im.h / P), R = 6;
  const m = new Uint8Array(gw * gh), d = new Uint8Array(gw * gh), t = new Uint8Array(gw * gh), lab = new Int32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) m[y * gw + x] = rosso(im, Math.min(im.w - 1, x * P), Math.min(im.h - 1, y * P)) ? 1 : 0;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let v = 0; for (let k = Math.max(0, x - R); k <= Math.min(gw - 1, x + R) && !v; k++) v = m[y * gw + k]; t[y * gw + x] = v; }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let v = 0; for (let k = Math.max(0, y - R); k <= Math.min(gh - 1, y + R) && !v; k++) v = t[k * gw + x]; d[y * gw + x] = v; }
  const pezzi = [], pila = new Int32Array(gw * gh);
  for (let p = 0; p < d.length; p++) {
    if (!d[p] || lab[p]) continue;
    const n = pezzi.length + 1, z = { n, rossi: 0, x0: gw, x1: 0, y0: gh, y1: 0 };
    let top = 0; pila[top++] = p; lab[p] = n;
    while (top) {
      const q = pila[--top], x = q % gw, y = (q / gw) | 0;
      z.rossi += m[q]; z.x0 = Math.min(z.x0, x); z.x1 = Math.max(z.x1, x); z.y0 = Math.min(z.y0, y); z.y1 = Math.max(z.y1, y);
      for (const r of [x > 0 ? q - 1 : -1, x < gw - 1 ? q + 1 : -1, y > 0 ? q - gw : -1, y < gh - 1 ? q + gw : -1])
        if (r >= 0 && d[r] && !lab[r]) { lab[r] = n; pila[top++] = r; }
    }
    pezzi.push(z);
  }
  const capo = pezzi.reduce((a, b) => (b.rossi > a.rossi ? b : a));
  const insieme = new Set(pezzi.filter((z) => {
    const sov = Math.min(z.x1, capo.x1) - Math.max(z.x0, capo.x0);
    const buco = Math.max(z.y0 - capo.y1, capo.y0 - z.y1);       // spazio verticale tra i due pezzi
    return z === capo || (z.rossi > capo.rossi * 0.03 && sov > 0.6 * Math.min(z.x1 - z.x0, capo.x1 - capo.x0) && buco < 0.12 * (capo.y1 - capo.y0));
  }).map((z) => z.n));
  return { dentro: (x, y) => { const gx = (x / P) | 0, gy = (y / P) | 0; return gx >= 0 && gy >= 0 && gx < gw && gy < gh && insieme.has(lab[gy * gw + gx]) && rosso(im, x, y); } };
}

function trova(im) {
  const M = macchia(im);
  // righe e colonne della macchia
  let y0 = im.h, y1 = 0, a = im.w, b = 0;
  for (let y = 0; y < im.h; y += 2) for (let x = 0; x < im.w; x += 2) if (M.dentro(x, y)) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < a) a = x; if (x > b) b = x; }
  // bordi: per ogni riga il primo e l'ultimo pixel della macchia, poi due rette robuste
  const sx = [], dx = [];
  for (let y = y0 + 30; y < y1 - 30; y += 4) {
    let l = -1, r = -1;
    for (let x = a; x <= b; x++) if (M.dentro(x, y)) { if (l < 0) l = x; r = x; }
    if (l >= 0) { sx.push([y, l]); dx.push([y, r]); }
  }
  const L = adatta(sx, 1), R = adatta(dx, 1);
  const cx = (y) => (valuta(L, y) + valuta(R, y)) / 2, rg = (y) => (valuta(R, y) - valuta(L, y)) / 2;
  // inizio e fine della stampa colonna per colonna (le curve dell'ellisse), poi parabole robuste
  const ym = (y0 + y1) / 2, c0 = cx(ym), r0 = rg(ym);
  const su = [], giu = [];
  for (let x = Math.round(c0 - r0 * 0.85); x <= c0 + r0 * 0.85; x += 2) {
    let t = -1, f = -1;
    for (let y = Math.max(0, y0 - 4); y < Math.min(im.h, y0 + (y1 - y0) * 0.25); y++) if (M.dentro(x, y)) { t = y; break; }
    for (let y = Math.min(im.h - 1, y1 + 4); y > y1 - (y1 - y0) * 0.25; y--) if (M.dentro(x, y)) { f = y; break; }
    if (t >= 0) su.push([x - c0, t]);
    if (f >= 0) giu.push([x - c0, f]);
  }
  const T = adatta(su, 2), B = adatta(giu, 2);
  return { cx, rg, c0, r0, alto: (u) => valuta(T, u), basso: (u) => valuta(B, u), y0, y1 };
}

function campiona(im, x, y, out, k) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  if (x0 < 0 || y0 < 0 || x0 + 1 >= im.w || y0 + 1 >= im.h) { out[k] = out[k + 1] = out[k + 2] = 0; return false; }
  for (let c = 0; c < 3; c++) {
    const i = (y0 * im.w + x0) * 3 + c;
    out[k + c] = (im.d[i] * (1 - fx) + im.d[i + 3] * fx) * (1 - fy) + (im.d[i + im.w * 3] * (1 - fx) + im.d[i + im.w * 3 + 3] * fx) * fy;
  }
  return true;
}

// striscia srotolata: colonne da -TMAX a +TMAX gradi, H righe dalla cima alla fine della stampa
// con la prospettiva: la camera è a D = ρ·raggio dall'asse (ρ dalla larghezza della lattina e dall'obiettivo del telefono,
// circa 0,6 × (metà diagonale / tan 39,75°): il valore che chiude meglio il giro con queste foto). Un punto a θ cade a sin θ / (ρ − cos θ); il bordo che si
// vede è a cos θe = 1/ρ. Senza questa correzione il centro (più vicino) sembra più largo di circa il 20%.
function srotola(im, g) {
  const f = (+process.env.FOCALE || 0.6) * Math.hypot(im.w, im.h) / 2 / Math.tan(rad(39.75)), rho = 1 / Math.sin(Math.atan(g.r0 / f));
  const pr = (t) => Math.sin(t) / (rho - Math.cos(t)), te = Math.acos(1 / rho), sp = (t) => pr(t) / pr(te);
  const n = Math.round((2 * TMAX) / PASSO) + 1, s = new Float32Array(n * H * 3);
  for (let j = 0; j < n; j++) {
    const th = rad(-TMAX + j * PASSO);
    for (let i = 0; i < H; i++) {
      const v = i / (H - 1);
      let x = g.c0 + g.r0 * sp(th);
      let y = g.alto(x - g.c0) * (1 - v) + g.basso(x - g.c0) * v;
      x = g.cx(y) + g.rg(y) * sp(th);
      y = g.alto(x - g.cx(y)) * (1 - v) + g.basso(x - g.cx(y)) * v;
      campiona(im, x, y, s, (i * n + j) * 3);
    }
  }
  return { s, n };
}

const lum = (s, k) => 0.299 * s[k] + 0.587 * s[k + 1] + 0.114 * s[k + 2];

// la luce della foto: per ogni colonna la luminosità mediana dei pixel rossi, lisciata → si divide
function appiattisci({ s, n }) {
  const prof = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const v = [];
    for (let i = 0; i < H; i += 4) { const k = (i * n + j) * 3; if (s[k] - Math.max(s[k + 1], s[k + 2]) > 50) v.push(lum(s, k)); }
    v.sort((a, b) => a - b); prof[j] = v.length > 10 ? v[Math.floor(v.length / 2)] : NaN;
  }
  const lis = new Float64Array(n), R = 14;
  for (let j = 0; j < n; j++) { let t = 0, c = 0; for (let q = j - R; q <= j + R; q++) if (q >= 0 && q < n && !isNaN(prof[q])) { t += prof[q]; c++; } lis[j] = c ? t / c : NaN; }
  const centro = lis[Math.floor(n / 2)] || 80;
  for (let j = 0; j < n; j++) {
    const f = isNaN(lis[j]) ? 1 : Math.min(2.2, Math.max(0.5, centro / lis[j]));
    for (let i = 0; i < H; i++) { const k = (i * n + j) * 3; s[k] *= f; s[k + 1] *= f; s[k + 2] *= f; }
  }
}

// di quanti gradi è girata la foto b rispetto alla a: correlazione dei contorni (luminosità meno la media locale)
// nella parte in comune, centro di ciascuna foto escluso dai bordi
const bianco = (r, g, b) => { const cr = (r - Math.max(g, b)) / Math.max(1, r); return Math.min(1, Math.max(0, (0.45 - cr) / 0.3)); };
function contorni({ s, n }) {
  const C = new Float32Array(n * H);
  for (let k = 0; k < n * H; k++) C[k] = bianco(s[k * 3], s[k * 3 + 1], s[k * 3 + 2]);
  return C;
}
function scarto(A, B) {
  const curva = [];
  for (let d = 20; d <= 125; d += PASSO) {
    const off = Math.round(d / PASSO);
    let sab = 0, saa = 0, sbb = 0, sa = 0, sb = 0, c = 0;
    for (let j = 0; j < A.n; j += 1) {
      const jb = j - off; if (jb < 0 || jb >= B.n) continue;
      const ta = -TMAX + j * PASSO, tb = ta - d; if (Math.abs(ta) > 70 || Math.abs(tb) > 70) continue;
      for (let i = 30; i < H - 30; i += 4) { const a = A.c[i * A.n + j], b = B.c[i * B.n + jb]; sab += a * b; saa += a * a; sbb += b * b; sa += a; sb += b; c++; }
    }
    curva.push([d, c < 1500 ? -1 : (sab - (sa * sb) / c) / Math.sqrt((saa - (sa * sa) / c) * (sbb - (sb * sb) / c) || 1)]);
  }
  return curva;
}

const immagini = [], strisce = [], geom = [];
for (const f of foto) {
  const im = await leggi(f), g = trova(im), st = srotola(im, g);
  appiattisci(st); st.c = contorni(st);
  immagini.push(im); geom.push(g); strisce.push(st);
  console.log(f.split(/[\\/]/).pop(), `centro ${g.c0.toFixed(0)} raggio ${g.r0.toFixed(0)} stampa ${g.y0}-${g.y1}`);
}
// i passi: la combinazione che fa esattamente un giro (360°) con la correlazione totale più alta
const curve = strisce.map((st, i) => scarto(st, strisce[(i + 1) % strisce.length]));
const N = Math.round(360 / PASSO);
let stato = new Map([[0, { v: 0, passi: [] }]]);
for (const curva of curve) {
  const nuovo = new Map();
  for (const [somma, x] of stato) for (const [d, r] of curva) {
    if (r < 0) continue;
    const k = somma + Math.round(d / PASSO); if (k > N) continue;
    const v = x.v + r, o = nuovo.get(k);
    if (!o || v > o.v) nuovo.set(k, { v, passi: [...x.passi, d] });
  }
  stato = nuovo;
}
const passi = stato.get(N).passi;
console.log('giro senza vincolo:', curve.map((c) => c.reduce((a, b) => (b[1] > a[1] ? b : a))[0]).reduce((a, b) => a + b, 0));
passi.forEach((d, i) => console.log(`foto ${i} → ${(i + 1) % passi.length}: ${d}° (correlazione ${curve[i].find((q) => q[0] === d)[1].toFixed(2)}, migliore da sola ${curve[i].reduce((a, b) => (b[1] > a[1] ? b : a))[0]}°)`));
const somma = 360;
const fi = [0]; for (let i = 1; i < strisce.length; i++) fi.push(fi[i - 1] + (passi[i - 1] * 360) / somma);

// cucitura: per ogni colonna della fascia, media pesata (cos^8) delle foto che la vedono
const out = Buffer.alloc(W * H * 3), acc = new Float64Array(3);
for (let x = 0; x < W; x++) {
  const a = (x / W) * 360 - 180 + SPOSTA;        // la prima foto al centro della fascia (spostata di SPOSTA gradi)
  const pesi = strisce.map((st, k) => {
    let t = ((a - fi[k] + 540) % 360) - 180;
    return Math.abs(t) > TMAX ? null : { st, j: Math.round((t + TMAX) / PASSO), w: Math.cos(rad(t)) ** 24 };
  }).filter(Boolean);
  for (let i = 0; i < H; i++) {
    acc.fill(0); let ws = 0;
    for (const p of pesi) { const k = (i * p.st.n + p.j) * 3; acc[0] += p.st.s[k] * p.w; acc[1] += p.st.s[k + 1] * p.w; acc[2] += p.st.s[k + 2] * p.w; ws += p.w; }
    const o = (i * W + x) * 3;
    for (let c = 0; c < 3; c++) out[o + c] = ws ? Math.min(255, acc[c] / ws) : 0;
  }
}

// colori puliti: ogni pixel è rosso, bianco o nero di stampa (dal rapporto tra i canali, che non dipende dalla luce);
// i riflessi della stanza spariscono, la luce e il metallo li mette la scena 3D
const ROSSO = [214, 24, 34], BIANCO = [242, 240, 236], NERO = [34, 30, 30];
const lumi = []; for (let k = 0; k < out.length; k += 3 * 11) if (bianco(out[k], out[k + 1], out[k + 2]) > 0.9) lumi.push(lum(out, k));
lumi.sort((a, b) => a - b);
const chiaro = lumi[Math.floor(lumi.length * 0.7)] || 180;   // il bianco "pieno" nella foto
for (let k = 0; k < out.length; k += 3) {
  const w0 = bianco(out[k], out[k + 1], out[k + 2]), w1 = Math.min(1, Math.max(0, (w0 - 0.25) / 0.5)), w = w1 * w1 * (3 - 2 * w1);   // bordi più netti
  const v = Math.min(1, Math.max(0, (lum(out, k) / chiaro - 0.28) / 0.32));   // bianco o nero
  for (let c = 0; c < 3; c++) out[k + c] = ROSSO[c] * (1 - w) + (BIANCO[c] * v + NERO[c] * (1 - v)) * w;
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 84, mozjpeg: true }).toFile(uscita);
console.log("fatto:", uscita);

if (process.env.DEBUG) {
  const tiles = [];
  for (let k = 0; k < immagini.length; k++) {
    const im = immagini[k], g = geom[k], sc = 300 / im.w, w = 300, h = Math.round(im.h * sc);
    let path = "";
    for (let y = g.y0; y <= g.y1; y += 20) path += `M${(g.cx(y) - g.rg(y)) * sc},${y * sc}h1M${(g.cx(y) + g.rg(y)) * sc},${y * sc}h1`;
    for (let u = -g.r0; u <= g.r0; u += 10) path += `M${(g.c0 + u) * sc},${g.alto(u) * sc}h1M${(g.c0 + u) * sc},${g.basso(u) * sc}h1`;
    const svg = Buffer.from(`<svg width="${w}" height="${h}"><path d="${path}" stroke="#0f0" stroke-width="4" stroke-linecap="round"/></svg>`);
    tiles.push({ input: await sharp(im.d, { raw: { width: im.w, height: im.h, channels: 3 } }).resize(w, h).composite([{ input: svg }]).png().toBuffer(), left: k * w, top: 0 });
  }
  await sharp({ create: { width: 300 * immagini.length, height: 400, channels: 3, background: "#000" } }).composite(tiles).jpeg().toFile(process.env.DEBUG + "/bordi.jpg");
}
