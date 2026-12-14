/* =========================================================
   Calcoli sui pixel del 3D della Home, senza DOM né three: girano nel worker (calcoli.worker.js), così la
   pagina resta libera di scorrere. Se il worker non c'è (browser vecchi) li fa pizza3d.js sulla pagina, uguali.
   Prima giravano tutti sulla pagina mentre si scorreva la copertina: sul telefono la fermavano a tratti
   per un decimo o mezzo secondo alla volta.
   Gli ingressi sono i pixel RGBA delle foto già ridotte alla misura giusta (Uint8ClampedArray).
   ========================================================= */

// numeri casuali ripetibili: la pizza viene uguale a ogni visita
export const casuale = (seme) => {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const tratto = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

// sfocatura a scatola separabile di una mappa M×M, raggio r
export function sfocaM(a, M, r) {
  const t = new Float32Array(M * M), o = new Float32Array(M * M), w = 2 * r + 1;
  for (let y = 0; y < M; y++) {
    let s = 0;
    for (let x = -r; x <= r; x++) s += a[y * M + Math.min(M - 1, Math.max(0, x))];
    for (let x = 0; x < M; x++) {
      t[y * M + x] = s / w;
      s += a[y * M + Math.min(M - 1, x + r + 1)] - a[y * M + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < M; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[Math.min(M - 1, Math.max(0, y)) * M + x];
    for (let y = 0; y < M; y++) {
      o[y * M + x] = s / w;
      s += t[Math.min(M - 1, y + r + 1) * M + x] - t[Math.max(0, y - r) * M + x];
    }
  }
  return o;
}

/* pezzi separati: ogni condimento e ogni pezzo di mozzarella diventa un oggetto a sé.
   cupola = rilievo (piatto sopra, arrotondato ai bordi); volo = quota e inclinazione del pezzo quando si apre */
export function pezzi(alfa, N, { raggio, seme, inclina }) {
  const NN = N * N, lab = new Int32Array(NN).fill(-1), pila = new Int32Array(NN), info = [];
  const pieno = (j) => alfa[j] >= 0.5;
  for (let i = 0; i < NN; i++) {
    if (!pieno(i) || lab[i] >= 0) continue;
    const k = info.length;
    let sp = 0, n = 0, sx = 0, sy = 0;
    pila[sp++] = i; lab[i] = k;
    while (sp) {
      const j = pila[--sp], x = j % N, y = j / N | 0;
      n++; sx += x; sy += y;
      if (x > 0 && lab[j - 1] < 0 && pieno(j - 1)) { lab[j - 1] = k; pila[sp++] = j - 1; }
      if (x < N - 1 && lab[j + 1] < 0 && pieno(j + 1)) { lab[j + 1] = k; pila[sp++] = j + 1; }
      if (y > 0 && lab[j - N] < 0 && pieno(j - N)) { lab[j - N] = k; pila[sp++] = j - N; }
      if (y < N - 1 && lab[j + N] < 0 && pieno(j + N)) { lab[j + N] = k; pila[sp++] = j + N; }
    }
    info.push({ cx: sx / n, cy: sy / n });
  }
  // distanza dal bordo del pezzo (chamfer a due passate)
  const d = new Float32Array(NN), R2 = Math.SQRT2;
  for (let i = 0; i < NN; i++) d[i] = pieno(i) ? 1e6 : 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (!d[i]) continue;
    let m = d[i];
    if (x > 0) m = Math.min(m, d[i - 1] + 1);
    if (y > 0) { m = Math.min(m, d[i - N] + 1); if (x > 0) m = Math.min(m, d[i - N - 1] + R2); if (x < N - 1) m = Math.min(m, d[i - N + 1] + R2); }
    d[i] = m;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x; if (!d[i]) continue;
    let m = d[i];
    if (x < N - 1) m = Math.min(m, d[i + 1] + 1);
    if (y < N - 1) { m = Math.min(m, d[i + N] + 1); if (x < N - 1) m = Math.min(m, d[i + N + 1] + R2); if (x > 0) m = Math.min(m, d[i + N - 1] + R2); }
    d[i] = m;
  }
  const cupola = new Float32Array(NN);
  for (let i = 0; i < NN; i++) cupola[i] = d[i] ? Math.sqrt(Math.min(1, d[i] / raggio)) : 0;
  // ogni pezzo ha la sua quota e una leggera inclinazione; fuori dai pezzi vale il pezzo più vicino
  const rnd = casuale(seme);
  info.forEach((p) => { p.q = 0.2 + 0.8 * rnd(); p.tx = (rnd() - 0.5) * inclina; p.ty = (rnd() - 0.5) * inclina; });
  const vicino = lab.slice(), coda = new Int32Array(NN);
  let testa = 0, fine = 0;
  for (let i = 0; i < NN; i++) if (vicino[i] >= 0) coda[fine++] = i;
  while (testa < fine) {
    const j = coda[testa++], x = j % N, k = vicino[j];
    for (const v of [x > 0 ? j - 1 : -1, x < N - 1 ? j + 1 : -1, j - N, j + N]) {
      if (v < 0 || v >= NN || vicino[v] >= 0) continue;
      vicino[v] = k; coda[fine++] = v;
    }
  }
  const volo = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    const p = info[vicino[i]];
    if (p) volo[i] = Math.min(1, Math.max(0, p.q + p.tx * (i % N - p.cx) + p.ty * ((i / N | 0) - p.cy)));
  }
  return { cupola, volo };
}

// punti dei fili: mozzarella → pomodoro, e condimenti → mozzarella vicina
export function filiDi(aMoz, aCon, rho, N) {
  const vicinoMoz = sfocaM(aMoz, N, 8);
  const scegli = (prova, quanti, seme, giu) => {
    const r2 = casuale(seme), out = [];
    for (let k = 0; k < 6000 && out.length < quanti; k++) {
      const x = r2() * N | 0, y = r2() * N | 0, i = y * N + x;
      if (!prova(i)) continue;
      const u = (x + 0.5) / N, v = 1 - (y + 0.5) / N;
      if (out.some((p) => Math.hypot(p.u - u, p.v - v) < 0.06)) continue;
      const b = giu(x, y, r2);
      if (b) out.push({ u, v, u2: b[0], v2: b[1], r: r2() });
    }
    return out;
  };
  const fili1 = scegli((i) => aMoz[i] > 0.95 && rho[i] < 0.76, 26, 5, (x, y, r2) => {
    const dx = (r2() - 0.5) * 14, dy = (r2() - 0.5) * 14;
    return [(x + dx + 0.5) / N, 1 - (y + dy + 0.5) / N];
  });
  const fili2 = scegli((i) => aCon[i] > 0.95 && vicinoMoz[i] > 0.25 && rho[i] < 0.76, 16, 6, (x, y) => {
    let best = null, bd = 1e9;
    for (let yy = Math.max(0, y - 14); yy <= Math.min(N - 1, y + 14); yy += 2) {
      for (let xx = Math.max(0, x - 14); xx <= Math.min(N - 1, x + 14); xx += 2) {
        if (aMoz[yy * N + xx] < 0.95) continue;
        const d = (xx - x) ** 2 + (yy - y) ** 2;
        if (d < bd) { bd = d; best = [(xx + 0.5) / N, 1 - (yy + 0.5) / N]; }
      }
    }
    return best;
  });
  return { fili1, fili2 };
}

/* La pizza intera (scatola, tagliere, strati): dalla stessa foto letta a 1024 (colore), 256 (rilievo) e 512 (luce).
   colore: la foto appena più viva perché regga la luce 3D; rilievo: alto dove non c'è solo pomodoro, più alto sulla
   mozzarella e dove c'è più dettaglio; fine: la luminosità per il rilievo fine della luce (bump). */
export function calcolaPizza(px1024, px256, px512) {
  const px = px1024;
  for (let i = 0; i < px.length; i += 4) {
    const m = (px[i] + px[i + 1] + px[i + 2]) / 3;
    for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, (m + (px[i + c] - m) * 1.16 - 128) * 1.04 + 128));
  }
  const M = 256, d = px256;
  const passa = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lum = new Float32Array(M * M), alto = new Float32Array(M * M);
  for (let i = 0; i < M * M; i++) {
    const r = d[i * 4] / 255, gg = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), L = 0.299 * r + 0.587 * gg + 0.114 * b;
    const S = mx > 0 ? (mx - mn) / mx : 0;
    let h = 0;
    if (mx > mn) {
      if (mx === r) h = (60 * ((gg - b) / (mx - mn)) + 360) % 360;
      else if (mx === gg) h = 60 * ((b - r) / (mx - mn)) + 120;
      else h = 60 * ((r - gg) / (mx - mn)) + 240;
    }
    const dh = Math.min(Math.abs(h - 14), 360 - Math.abs(h - 14));
    const sugo = (1 - passa(dh, 12, 24)) * passa(S, 0.45, 0.7) * passa(L, 0.16, 0.28) * (1 - passa(L, 0.6, 0.76));
    const mozzarella = passa(L, 0.62, 0.84) * (1 - passa(S, 0.22, 0.42));
    lum[i] = L;
    alto[i] = (1 - sugo) * 0.62 + mozzarella * 0.38;
  }
  const sfoca = (a, r) => sfocaM(a, M, r);
  const media = sfoca(lum, 3), dett = new Float32Array(M * M);
  for (let i = 0; i < M * M; i++) dett[i] = Math.abs(lum[i] - media[i]);
  const dettS = sfoca(dett, 2);
  let maxD = 1e-6;
  for (let i = 0; i < M * M; i++) maxD = Math.max(maxD, dettS[i]);
  for (let i = 0; i < M * M; i++) alto[i] = alto[i] * 0.75 + Math.min(1, (dettS[i] / maxD) * 1.6) * 0.25;
  const rilievo = sfoca(alto, 2);
  let lo = 1, hi = 0;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const dx = (x + 0.5) / M - 0.5, dy = (y + 0.5) / M - 0.5;
    if (dx * dx + dy * dy < 0.2) { const v = rilievo[y * M + x]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  const fp = px512;
  for (let i = 0; i < fp.length; i += 4) {
    const L = 0.299 * fp[i] + 0.587 * fp[i + 1] + 0.114 * fp[i + 2];
    fp[i] = fp[i + 1] = fp[i + 2] = L;
  }
  return { colore: px, rilievo, lo, hi, fine: fp };
}

/* Gli strati dalle foto vere (pomodoro, mozzarella, condimenti, lette a 512): colori, maschere, rilievi,
   pezzi che si staccano e punti dei fili. Le tele escono come pixel RGBA 512×512. */
export function calcolaStrati(pxPom, pxMoz, pxCon) {
  const N = 512, NN = N * N, K = 0.97;
  const leggi = (px) => {
    const rgb = new Float32Array(NN * 3), H = new Float32Array(NN), S = new Float32Array(NN), L = new Float32Array(NN);
    for (let i = 0; i < NN; i++) {
      const r = px[i * 4] / 255, gg = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
      rgb[i * 3] = r; rgb[i * 3 + 1] = gg; rgb[i * 3 + 2] = b;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      L[i] = 0.299 * r + 0.587 * gg + 0.114 * b; S[i] = mx > 0 ? (mx - mn) / mx : 0;
      if (mx > mn) H[i] = mx === r ? (60 * ((gg - b) / (mx - mn)) + 360) % 360 : mx === gg ? 60 * ((b - r) / (mx - mn)) + 120 : 60 * ((r - gg) / (mx - mn)) + 240;
    }
    return { rgb, H, S, L };
  };
  const P = leggi(pxPom), M = leggi(pxMoz), C = leggi(pxCon);
  const rho = new Float32Array(NN), sugo = new Float32Array(NN), moz = new Float32Array(NN), con = new Float32Array(NN);
  const rossi = (H) => H < 28 || H > 330;
  for (let i = 0; i < NN; i++) {
    rho[i] = Math.hypot((i % N + 0.5) / N - 0.5, ((i / N | 0) + 0.5) / N - 0.5) / (0.5 * K);
    sugo[i] = rossi(P.H[i]) ? tratto(P.S[i], 0.4, 0.58) * (1 - tratto(P.L[i], 0.6, 0.72)) : 0;            // pomodoro
    moz[i] = tratto(M.L[i], 0.5, 0.66) * (1 - tratto(M.S[i], 0.3, 0.46));                                   // mozzarella
    con[i] = rossi(C.H[i]) ? tratto(C.S[i], 0.18, 0.26) * (1 - tratto(C.S[i], 0.5, 0.6)) * tratto(C.L[i], 0.45, 0.55) : 0;  // würstel
  }
  const pS = sfocaM(sugo, N, 2), mS = sfocaM(moz, N, 1), cS = sfocaM(con, N, 3);
  const aSugo = new Float32Array(NN), aMoz = new Float32Array(NN), aCon = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    const dentro = 1 - tratto(rho[i], 0.95, 0.98);
    aSugo[i] = tratto(pS[i], 0.3, 0.46) * dentro;
    aMoz[i] = tratto(mS[i], 0.22, 0.38) * dentro;
    aCon[i] = tratto(cS[i], 0.42, 0.56) * dentro;
  }
  const pC = pezzi(aCon, N, { raggio: 7, seme: 77, inclina: 0.006 });
  const pM = pezzi(aMoz, N, { raggio: 5, seme: 78, inclina: 0.004 });
  const hC = sfocaM(pC.cupola, N, 2), hM = sfocaM(pM.cupola, N, 1);
  const { fili1, fili2 } = filiDi(aMoz, aCon, rho, N);
  // le foto sono state fatte sotto una luce calda e piatta: in scena, con le luci del palco, sembravano slavate.
  // Più saturazione e contrasto, un filo più scure (i würstel venivano quasi bianchi)
  const vivo = (rgb, sat, contrasto, luce) => (i, k) => {
    const m = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 3;
    return ((m + (rgb[i * 3 + k] - m) * sat - 0.5) * contrasto + 0.5) * luce;
  };
  const colore = (fn) => {
    const out = new Uint8ClampedArray(NN * 4);
    for (let i = 0; i < NN; i++) {
      for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.max(0, Math.min(255, fn(i, k) * 255));
      out[i * 4 + 3] = 255;
    }
    return out;
  };
  const tele = {};
  for (const [k, fn] of Object.entries({
    colSugo: vivo(P.rgb, 1.3, 1.1, 0.88), colMoz: vivo(M.rgb, 1.0, 1.06, 0.93), colCon: vivo(C.rgb, 1.5, 1.12, 0.86),
    aCon: (i) => aCon[i], aMoz: (i) => aMoz[i], aSugo: (i) => aSugo[i], bump: (i) => M.L[i], bumpCon: (i) => C.L[i],
    voloCon: (i) => pC.volo[i], voloMoz: (i) => pM.volo[i]
  })) tele[k] = colore(fn);
  return { N, K, tele, voloCon: pC.volo, voloMoz: pM.volo, hC, hM, fili1, fili2 };
}

// gli array da trasferire al worker / dal worker senza copiarli
export const daTrasferire = (o, out = []) => {
  if (!o || typeof o !== "object") return out;
  if (ArrayBuffer.isView(o)) { if (!out.includes(o.buffer)) out.push(o.buffer); return out; }
  Object.values(o).forEach((v) => daTrasferire(v, out));
  return out;
};
