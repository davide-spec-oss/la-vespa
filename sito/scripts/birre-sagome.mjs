/* Birre in 3D, passo 1: misura la bottiglia sulla "sagoma" di Nano Banana (Materiali/birre-3d/<id>/nb-sagoma.jpg:
   la stessa bottiglia 4 volte su fondo bianco, proiezione ortografica: fronte, lato destro, retro, lato sinistro).
   Dalla vista di fronte: il profilo (raggio per quota, riga per riga), il tappo, il livello della birra.
   Le quote delle etichette (corpo davanti, corpo dietro, collo) sono lette riga per riga sull'asse della bottiglia
   con il modo "esamina" e scritte qui sotto in pixel dell'immagine: così si controllano a occhio e restano ferme.
   Le cinque Zötler sono la stessa bottiglia "Euro" da 0,5 l: il profilo è la media delle cinque sagome.
   Esce un JSON per birra in blender/out/birre-dati/<id>.json (misure in metri, quote dal fondo) e un foglio di
   controllo <id>-controllo.jpg con le linee trovate disegnate sopra la sagoma.

   Uso (dalla cartella sito):  node scripts/birre-sagome.mjs            → tutte
                               node scripts/birre-sagome.mjs esamina <id>  → stampa i cambi di colore lungo l'asse */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const BASE = path.resolve("../Materiali/birre-3d");
const OUT = path.resolve("../blender/out/birre-dati");

/* Per ogni birra: altezza vera (m, stimata dal formato: le misure in pixel danno le proporzioni), famiglia
   (bottiglie uguali → profilo medio), quote in pixel della sagoma (y dell'immagine 2688 × 1512, dall'alto):
   fronte/retro = etichetta del corpo vista davanti e dietro, collo = etichetta del collo sull'asse (alto, basso),
   colloLato = la fascia del collo vista a lato del medaglione (alto, basso). null = non c'è.
   Le quote sono state lette con "esamina" e controllate sui fogli di controllo. tappoPx / livelloPx: fondo del tappo e
   livello della birra scritti a mano dove la ricerca automatica sbaglia (tappo a vite, collo verde, riga confusa). */
const BIRRE = {
  "zotler-gold": { altezza: 0.250, famiglia: "euro", fronte: [796, 1325], retro: [894, 1325], collo: [366, 591], colloLato: [400, 553] },
  "zotler-pils": { altezza: 0.250, famiglia: "euro", fronte: [799, 1333], retro: [903, 1331], collo: [366, 584], colloLato: [395, 551] },
  "zotler-korbinian-dunkel": { altezza: 0.250, famiglia: "euro", fronte: [792, 1338], retro: [892, 1334], collo: [382, 585], colloLato: [400, 553] },
  "zotler-hefeweizen-hell": { altezza: 0.250, famiglia: "euro", fronte: [792, 1342], retro: [905, 1342], collo: [364, 582], colloLato: [390, 551] },
  "zotler-festbier": { altezza: 0.250, famiglia: "euro", fronte: [801, 1342], retro: [905, 1342], collo: [368, 577], colloLato: [406, 562], livelloPx: 356 },
  "heineken-33cl": { altezza: 0.230, fronte: [776, 1270], retro: [796, 1238], collo: [276, 520], colloLato: null, tappoPx: 159, livelloPx: 423 },
  "san-miguel-1-litro": { altezza: 0.280, fronte: [744, 1258], retro: null, collo: null, colloLato: null, tappoPx: 147, livelloPx: 392 },
  "corona-cero-33cl": { altezza: 0.228, fronte: [822, 1279], retro: [842, 1253], collo: null, colloLato: null }
};

async function leggi(f) {
  const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
}
const px = (im, x, y) => { const i = (y * im.w + x) * 3; return [im.d[i], im.d[i + 1], im.d[i + 2]]; };
// fondo: bianco o grigio chiarissimo e poco colorato (il vetro trasparente della Corona ha i bordi più scuri)
const fondo = (c) => Math.min(...c) > 226 && Math.max(...c) - Math.min(...c) < 24;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const media = (v) => v.reduce((s, x) => s + x, 0) / (v.length || 1);
const mediana = (v) => { const s = v.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// le quattro bottiglie: colonne con abbastanza pixel non di fondo
function viste(im) {
  const conta = new Array(im.w).fill(0);
  for (let x = 0; x < im.w; x++) for (let y = 0; y < im.h; y += 2) if (!fondo(px(im, x, y))) conta[x]++;
  const pezzi = [];
  let a = -1;
  for (let x = 0; x <= im.w; x++) {
    const pieno = x < im.w && conta[x] > 12;
    if (pieno && a < 0) a = x;
    if (!pieno && a >= 0) { if (x - a > 60) pezzi.push([a, x - 1]); a = -1; }
  }
  return pezzi;
}

// bordi riga per riga di una vista: primo e ultimo pixel non di fondo (due di fila, contro il rumore)
function bordi(im, [x0, x1]) {
  const righe = [];
  for (let y = 0; y < im.h; y++) {
    let l = -1, r = -1;
    for (let x = x0; x < x1; x++) if (!fondo(px(im, x, y)) && !fondo(px(im, x + 1, y))) { l = x; break; }
    for (let x = x1; x > x0; x--) if (!fondo(px(im, x, y)) && !fondo(px(im, x - 1, y))) { r = x; break; }
    righe.push(l >= 0 && r - l > 16 ? [l, r] : null);
  }
  let alto = righe.findIndex((v) => v), basso = righe.length - 1;
  while (!righe[basso]) basso--;
  return { righe, alto, basso };
}

// colore medio di una striscia orizzontale (fra le frazioni a e b del raggio, dai due lati dell'asse)
function colore(im, y, cx, r, a = 0, b = 0.35) {
  const s = [0, 0, 0]; let n = 0;
  for (const seg of [-1, 1]) for (let x = Math.round(cx + seg * a * r); seg * (x - (cx + seg * b * r)) <= 0; x += seg) {
    const c = px(im, x, y); s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; n++;
  }
  return s.map((v) => v / (n || 1));
}

async function misura(id) {
  const im = await leggi(path.join(BASE, id, "nb-sagoma.jpg"));
  const v = viste(im);
  if (v.length < 3) throw new Error(`${id}: trovate ${v.length} bottiglie invece di 4`);
  const fr = bordi(im, v[0]), re = bordi(im, v[2]);
  const H = fr.basso - fr.alto + 1;
  // asse: mediana dei centri nella metà bassa (corpo)
  const centri = [];
  for (let y = fr.alto + Math.round(H * 0.5); y < fr.basso - 10; y++) if (fr.righe[y]) centri.push((fr.righe[y][0] + fr.righe[y][1]) / 2);
  const cx = mediana(centri);
  const centriR = [];
  for (let y = re.alto + Math.round(H * 0.5); y < re.basso - 10; y++) if (re.righe[y]) centriR.push((re.righe[y][0] + re.righe[y][1]) / 2);
  const cxR = mediana(centriR);
  // raggio simmetrico per riga (media dei due lati rispetto all'asse)
  const raggio = fr.righe.map((b) => (b ? ((cx - b[0]) + (b[1] - cx)) / 2 + 0.5 : 0));
  return { id, im, v, fr, re, H, cx, cxR, raggio };
}

// cambi di colore lungo l'asse (e a lato), per leggere le quote delle etichette
function esamina(m) {
  const { im, fr, re, cx, cxR, raggio } = m;
  console.log(`${m.id}: viste ${JSON.stringify(m.v)}, fronte da y=${fr.alto} a ${fr.basso} (alto ${m.H} px), asse ${cx}, retro asse ${cxR}`);
  for (const [nome, b, c, a0, a1] of [["asse fronte", fr, cx, 0, 0.3], ["lato fronte 0,55-0,8 R", fr, cx, 0.55, 0.8], ["asse retro", re, cxR, 0, 0.3]]) {
    console.log("--", nome);
    let prima = null;
    for (let y = b.alto; y <= b.basso; y += 2) {
      const r = raggio[y] || 10;
      const col = colore(im, y, c, r, a0, a1);
      if (!prima || dist(col, prima) > 28) { console.log(`  y ${y}  r ${r.toFixed(0)}  rgb ${col.map((x) => x.toFixed(0)).join(",")}`); prima = col; }
    }
  }
}

// tappo: dall'alto, finché il colore resta quello del tappo; livello: il cambio di colore più forte nel collo
function tappoELivello(m, fine) {
  const { im, fr, cx, raggio, H } = m;
  const cTappo = [0, 1, 2].map((k) => media(Array.from({ length: 8 }, (_, i) => colore(im, fr.alto + 6 + i, cx, raggio[fr.alto + 6 + i], 0, 0.6)[k])));
  let fondoTappo = fr.alto + 10, fuori = 0;
  for (let y = fr.alto + 10; y < fr.alto + H * 0.12; y++) {
    if (dist(colore(im, y, cx, raggio[y], 0, 0.6), cTappo) > 55) { if (++fuori >= 3) { fondoTappo = y - 2; break; } } else fuori = 0;
  }
  // il livello: fra 4% sotto il tappo e l'inizio dell'etichetta del collo (o della spalla)
  let livello = null, meglio = 0;
  const a = fondoTappo + Math.round(H * 0.04), b = fine;
  for (let y = a + 6; y < b - 6; y++) {
    const su = [0, 1, 2].map((k) => media(Array.from({ length: 6 }, (_, i) => colore(im, y - 1 - i, cx, raggio[y - 1 - i])[k])));
    const giu = [0, 1, 2].map((k) => media(Array.from({ length: 6 }, (_, i) => colore(im, y + 1 + i, cx, raggio[y + 1 + i])[k])));
    const d = dist(su, giu);
    if (d > meglio) { meglio = d; livello = y; }
  }
  return { fondoTappo, livello, forza: meglio };
}

// profilo in metri (raggio, quota dal fondo), un punto ogni 2 px, lisciato (mediana 5 poi media 3)
function profilo(m, altezza) {
  const { fr, raggio, H } = m;
  const s = altezza / H;
  const grezzo = [];
  for (let y = fr.basso; y >= fr.alto; y--) grezzo.push([raggio[y], fr.basso - y]);
  const med = grezzo.map((p, i) => [mediana(grezzo.slice(Math.max(0, i - 2), i + 3).map((q) => q[0])), p[1]]);
  const lis = med.map((p, i) => [media(med.slice(Math.max(0, i - 1), i + 2).map((q) => q[0])), p[1]]);
  const out = [];
  for (let i = 0; i < lis.length; i += 2) out.push([+(lis[i][0] * s).toFixed(5), +(lis[i][1] * s).toFixed(5)]);
  const ultimo = lis[lis.length - 1];
  if (out[out.length - 1][1] < ultimo[1] * s - 1e-6) out.push([+(ultimo[0] * s).toFixed(5), +(ultimo[1] * s).toFixed(5)]);
  return out;
}

// foglio di controllo: la vista di fronte con le quote disegnate (rosso tappo, azzurro livello, verde etichette)
async function controllo(m, dati, cfg) {
  const { fr, v } = m;
  const x0 = Math.max(0, v[0][0] - 40), x1 = Math.min(m.im.w - 1, v[2][1] + 40);
  const linee = [];
  const riga = (y, col, xa = x0, xb = x1) => linee.push(`<line x1="${xa - x0}" y1="${y}" x2="${xb - x0}" y2="${y}" stroke="${col}" stroke-width="3"/>`);
  riga(dati.px.fondoTappo, "#e00");
  if (dati.px.livello) riga(dati.px.livello, "#0af");
  for (const [k, col, vista] of [["fronte", "#0c0", 0], ["collo", "#c0c", 0], ["colloLato", "#fa0", 0], ["retro", "#0c0", 2]]) {
    if (!cfg[k]) continue;
    for (const y of cfg[k]) riga(y, col, v[vista][0] - 30, v[vista][1] + 30);
  }
  // il profilo misurato, ridisegnato sopra il bordo sinistro
  const s = dati.altezza / m.H;
  const pts = dati.profilo.map(([r, z]) => `${(m.cx - r / s - x0).toFixed(1)},${(fr.basso - z / s).toFixed(1)}`).join(" ");
  linee.push(`<polyline points="${pts}" fill="none" stroke="#f0f" stroke-width="2"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${x1 - x0}" height="${m.im.h}">${linee.join("")}</svg>`;
  const pezzo = await sharp(m.im.d, { raw: { width: m.im.w, height: m.im.h, channels: 3 } }).extract({ left: x0, top: 0, width: x1 - x0, height: m.im.h })
    .composite([{ input: Buffer.from(svg) }]).png().toBuffer();
  await sharp(pezzo).resize({ width: 1400 }).jpeg({ quality: 80 }).toFile(path.join(OUT, `${m.id}-controllo.jpg`));
}

const [modo, quale] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
if (modo === "esamina") {
  esamina(await misura(quale));
  process.exit(0);
}

const tutte = {};
for (const [id, cfg] of Object.entries(BIRRE)) {
  const m = await misura(id);
  const fineCollo = cfg.collo ? cfg.collo[0] : m.fr.alto + Math.round(m.H * 0.45);
  const tl = tappoELivello(m, fineCollo);
  if (cfg.tappoPx) tl.fondoTappo = cfg.tappoPx;
  if (cfg.livelloPx) { tl.livello = cfg.livelloPx; tl.forza = 0; }
  const s = cfg.altezza / m.H;
  const z = (y) => +((m.fr.basso - y) * s).toFixed(5);      // quota in metri dal fondo
  const zz = (q) => (q ? [z(q[1]), z(q[0])] : null);        // [basso, alto]
  tutte[id] = {
    m, cfg,
    dati: {
      id, altezza: cfg.altezza, famiglia: cfg.famiglia || null,
      metriPerPixel: +s.toFixed(7),
      profilo: profilo(m, cfg.altezza),
      tappo: { basso: z(tl.fondoTappo), alto: cfg.altezza, raggio: +(m.raggio[tl.fondoTappo - 4] * s).toFixed(5) },
      livello: tl.livello ? z(tl.livello) : null,
      etichette: { fronte: zz(cfg.fronte), retro: zz(cfg.retro), collo: zz(cfg.collo), colloLato: zz(cfg.colloLato) },
      px: { alto: m.fr.alto, basso: m.fr.basso, asse: m.cx, fondoTappo: tl.fondoTappo, livello: tl.livello, forzaLivello: +tl.forza.toFixed(1) }
    }
  };
}

// famiglia "euro": il profilo è la media delle sagome (stessa bottiglia vera), ricampionato alle stesse quote
const fam = Object.values(tutte).filter((t) => t.dati.famiglia === "euro");
if (fam.length > 1) {
  const rA = (prof, z) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= z) { const [r0, z0] = prof[i - 1], [r1, z1] = prof[i]; return r0 + (r1 - r0) * (z - z0) / (z1 - z0 || 1); } return prof[prof.length - 1][0]; };
  const alt = fam[0].dati.altezza, quote = fam[0].dati.profilo.map((p) => p[1]).filter((q) => q <= alt);
  const medio = quote.map((q) => [+media(fam.map((t) => rA(t.dati.profilo, q))).toFixed(5), q]);
  const scarti = fam.map((t) => Math.max(...quote.map((q) => Math.abs(rA(t.dati.profilo, q) - rA(medio, q)))));
  console.log("famiglia euro: scarto massimo dal profilo medio (mm):", scarti.map((x) => (x * 1000).toFixed(2)).join(", "));
  const tappo = mediana(fam.map((t) => t.dati.tappo.basso));
  for (const t of fam) { t.dati.profilo = medio; t.dati.tappo.basso = +tappo.toFixed(5); }
}

for (const { m, cfg, dati } of Object.values(tutte)) {
  fs.writeFileSync(path.join(OUT, `${dati.id}.json`), JSON.stringify(dati, null, 1) + "\n");
  await controllo(m, dati, cfg);
  const r = Math.max(...dati.profilo.map((p) => p[0]));
  console.log(`${dati.id}: alto ${(dati.altezza * 1000).toFixed(0)} mm, diametro ${(2 * r * 1000).toFixed(1)} mm, tappo da ${(dati.tappo.basso * 1000).toFixed(1)} mm,`
    + ` livello ${dati.livello ? (dati.livello * 1000).toFixed(1) + " mm (forza " + dati.px.forzaLivello + ")" : "?"}, ${dati.profilo.length} punti`);
}
