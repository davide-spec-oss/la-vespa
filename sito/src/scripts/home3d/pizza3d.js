/* =========================================================
   Oggetti 3D – Three.js r160 (MIT): js/vendor/three.module.min.js + RoomEnvironment.js
   - "scatola": la scatola da asporto che si apre e mostra la pizza (Home)
   - "formati": la pizza che cambia diametro 33 / 40 / 50 cm (Home e Menu), appoggiata su un tagliere di legno
     tutto in 3D (disco + manico, spesso 2 cm, smussato) che gira con lei: legno, venature, segni del coltello
     e farina sono disegnati a mano su tela; sul manico il marchio a fuoco (testa della mascotte + "La Vespa").
     Il tagliere è solo l'appoggio della scena, non racconta come si serve in negozio.
   - "strati": la pizza che allo scroll si apre nei suoi strati (Home)
   La pizza è battuta, sottile come quella vera: il volume viene dai condimenti,
   in rilievo ricavato dalla foto (data/foto.js → pizza3d), e dal bordo sottile arrotondato.
   Sui computer si usa la foto grande se c'è (data/foto.js → pizza3dGrande).
   Il coperchio usa la foto del cartone vero se c'è (data/foto.js → scatola).
   Animazioni con GSAP. Si disegna solo quando qualcosa si muove.

   PORTING NEL SITO NUOVO (Astro, sito/): stesso codice di js/pizza3d.js del sito attuale, con
   - three e RoomEnvironment dal pacchetto npm "three", GSAP dal pacchetto npm (stessa istanza di movimento.ts);
   - i dati (FOTO, INFO, MENU.formati) passati da configura() invece che da window.*, con i percorsi già
     risolti da url() (base di GitHub Pages);
   - palco scuro: una luce calda da dietro anche su scatola e formati;
   - il disegno si ferma quando la tela è fuori schermo; pixel ratio al massimo 1.5 sul telefono;
   - ferma() chiude tutti i renderer prima del cambio pagina (ClientRouter di Astro).
   Con "riduci movimento" le animazioni restano, solo più brevi (dur() di movimento.ts).
   ========================================================= */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gsap as G, dur } from "../movimento";

// "riduci movimento" non ferma il 3D: il cliente vuole vedere scatola e pizza muoversi anche così (2026-12-07)
const riduci = false;
// le stesse curve di prima: uscita morbida (potenza p) e entrata/uscita quadratica
const fuori = (p) => (t) => 1 - Math.pow(1 - t, p);
const dentroFuori = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const A = { animate: (o, v) => {
  const { duration = 1000, delay = 0, ease, ...resto } = v;
  return G.to(o, { ...resto, duration: dur(duration / 1000), delay: dur(delay / 1000), ease: typeof ease === "function" ? ease : "none", overwrite: "auto" });
} };
const EASE = fuori(5);
let FOTO = {};
let INFO = {};
let FORMATI = null;
/* dati dalla pagina: { foto: { pizza3d, pizza3dGrande?, scatola, logo, mascotte }, info: { telefono }, formati: [...] } */
export function configura(d = {}) {
  FOTO = d.foto || {};
  INFO = d.info || {};
  FORMATI = d.formati || null;
}

const carica = (src) => new Promise((ok, ko) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src;
});
// la foto della pizza per le scene 3D: quella grande solo sui computer, se c'è; se non si carica, quella normale.
// Una sola volta per pagina: le scene se la passano.
let fotoPizza = null;
const caricaPizza = () => {
  if (fotoPizza) return fotoPizza;
  const normale = FOTO.pizza3d || "img/3d/pizza.jpg";
  const grande = FOTO.pizza3dGrande && matchMedia("(min-width: 1024px) and (pointer: fine)").matches;
  fotoPizza = grande ? carica(FOTO.pizza3dGrande).catch(() => carica(normale)) : carica(normale);
  return fotoPizza;
};
const respira = () => new Promise((ok) => setTimeout(ok, 0));
const tratto = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
// numeri casuali ripetibili: la pizza viene uguale a ogni visita
const casuale = (seme) => {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const tela = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const tex = (c, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
// macchia sfumata disegnata con l'ombra (funziona su tutti i browser)
const macchia = (g, x, y, rx, ry, rot, colore, sfuma) => {
  g.save();
  g.shadowColor = colore; g.shadowBlur = sfuma; g.shadowOffsetX = 10000;
  g.fillStyle = "#000";
  g.beginPath(); g.ellipse(x - 10000, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2); g.fill();
  g.restore();
};

// sfocatura a scatola separabile di una mappa M×M, raggio r
function sfocaM(a, M, r) {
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

/* ---------- motore comune: luci, riflessi, ombre, disegno su richiesta ----------
   esposizione e cielo (luce diffusa) cambiano per scena: strati sta sul fondo scuro, scatola e formati sulla carta.
   Sui telefoni (puntatore grossolano) meno pixel e ombre più leggere. */
const motori = new Set();
function motore(canvas, fov, { esposizione = 0.88, cielo = 0.4 } = {}) {
  const tocco = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tocco ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = esposizione;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;   // PCFSoft tolto in three r18x
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

  let raf = 0, fino = 0, visibile = true, spento = false;
  const passi = [], misure = [];
  const disegna = () => renderer.render(scene, camera);
  const ciclo = () => {
    raf = 0;
    if (spento || !visibile) return;   // fuori schermo non si disegna
    passi.forEach((f) => f());
    disegna();
    if (performance.now() < fino) raf = requestAnimationFrame(ciclo);
  };
  const sveglia = (ms = 600) => {
    fino = Math.max(fino, performance.now() + ms);
    if (!raf && visibile && !spento) raf = requestAnimationFrame(ciclo);
  };
  const misura = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    misure.forEach((f) => f());
    sveglia(60);
  };
  const ro = new ResizeObserver(misura);
  ro.observe(canvas);
  const io = new IntersectionObserver((v) => {
    visibile = v[v.length - 1].isIntersecting;
    if (visibile) sveglia(120);
  }, { rootMargin: "80px 0px" });
  io.observe(canvas);
  motori.add({ chiudi: () => {
    spento = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    renderer.dispose(); renderer.forceContextLoss();
  } });

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2b2a26, cielo));
  const sole = new THREE.DirectionalLight(0xffe6c8, 2.1);
  sole.position.set(4.4, 5.4, 3.8);
  sole.castShadow = true;
  const mappa = tocco ? 1024 : 2048;
  sole.shadow.mapSize.set(mappa, mappa);
  Object.assign(sole.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 });
  sole.shadow.camera.updateProjectionMatrix();
  sole.shadow.bias = -0.0004;
  sole.shadow.normalBias = 0.025;
  scene.add(sole);
  misura();

  return {
    renderer, scene, camera, sole, sveglia,
    ogniFrame: (f) => passi.push(f),
    aOgniMisura: (f) => { misure.push(f); f(); }
  };
}

/* trascinare per girare (orizzontale); in verticale la pagina scorre */
function trascina(el, sveglia, iniziale = 0) {
  const s = { y: iniziale, x: 0 };
  let giu = null;
  el.addEventListener("pointerdown", (e) => {
    giu = { x: e.clientX, y: e.clientY, ry: s.y, rx: s.x };
    el.setPointerCapture(e.pointerId);
    el.classList.add("presa");
  });
  el.addEventListener("pointermove", (e) => {
    if (!giu) return;
    s.y = giu.ry + (e.clientX - giu.x) * 0.009;
    s.x = Math.max(-0.22, Math.min(0.22, giu.rx + (e.clientY - giu.y) * 0.004));
    sveglia(900);
  });
  const su = () => { giu = null; el.classList.remove("presa"); };
  el.addEventListener("pointerup", su);
  el.addEventListener("pointercancel", su);
  return s;
}

/* ombra morbida finta sotto gli oggetti */
function ombra(r, forza) {
  const c = tela(256), g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, `rgba(0,0,0,${forza})`);
  gr.addColorStop(0.55, `rgba(0,0,0,${forza * 0.45})`);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}

/* =========================================================
   La pizza, raggio 1 (il chiamante la scala).
   Pizza battuta: sottile e senza cornicione, come nella foto.
   Il volume viene dai condimenti: un rilievo calcolato dalla foto stessa
   (mozzarella, salumi e verdure sporgono, il pomodoro resta in basso),
   più un bordo sottile e arrotondato che mostra lo spessore della base.
   ========================================================= */
async function pizza() {
  const foto = await caricaPizza();
  const K = 0.97;        // la foto si usa fino al 97% del raggio, così non si prende lo sfondo
  const H0 = 0.026;      // spessore della base: sottile
  const HT = 0.065;      // altezza massima dei condimenti
  const RE = 0.985;      // dove comincia il bordo arrotondato

  // 1. colore: la foto, appena più viva perché regga la luce 3D
  const N = 1024, colore = tela(N), g = colore.getContext("2d", { willReadFrequently: true });
  g.drawImage(foto, 0, 0, N, N);
  const im = g.getImageData(0, 0, N, N), px = im.data;
  for (let i = 0; i < px.length; i += 4) {
    const m = (px[i] + px[i + 1] + px[i + 2]) / 3;
    for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, (m + (px[i + c] - m) * 1.16 - 128) * 1.04 + 128));
  }
  g.putImageData(im, 0, 0);

  // 2. rilievo dei condimenti (256×256): alto dove non c'è solo pomodoro, più alto sulla mozzarella
  const M = 256, pic = tela(M), pg = pic.getContext("2d", { willReadFrequently: true });
  pg.imageSmoothingQuality = "high";
  pg.drawImage(foto, 0, 0, M, M);
  const d = pg.getImageData(0, 0, M, M).data;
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
  // i condimenti hanno più dettaglio del pomodoro liscio: anche questo li alza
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
  const altezza = (u, v) => {
    const x = Math.min(M - 1.001, Math.max(0, u * M - 0.5)), y = Math.min(M - 1.001, Math.max(0, (1 - v) * M - 0.5));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, a = (xx, yy) => rilievo[yy * M + xx];
    const val = (a(x0, y0) * (1 - fx) + a(x0 + 1, y0) * fx) * (1 - fy) + (a(x0, y0 + 1) * (1 - fx) + a(x0 + 1, y0 + 1) * fx) * fy;
    return Math.min(1, Math.max(0, (val - lo) / (hi - lo || 1)));
  };

  // rilievo fine per la luce (bump): la luminosità della foto a 512
  const fine = tela(512), fgc = fine.getContext("2d", { willReadFrequently: true });
  fgc.drawImage(foto, 0, 0, 512, 512);
  const fi = fgc.getImageData(0, 0, 512, 512), fp = fi.data;
  for (let i = 0; i < fp.length; i += 4) {
    const L = 0.299 * fp[i] + 0.587 * fp[i + 1] + 0.114 * fp[i + 2];
    fp[i] = fp[i + 1] = fp[i + 2] = L;
  }
  fgc.putImageData(fi, 0, 0);

  // 3. forma: anelli a uguale area (triangoli regolari), bordo sottile arrotondato, fondo piatto
  const rnd = casuale(1733);
  const f = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const onda = (a) => Math.sin(3 * a + f[0]) * 0.55 + Math.sin(7 * a + f[1]) * 0.3 + Math.sin(13 * a + f[2]) * 0.15;
  const S = 320, NI = 110, NS = 8, NB = 4;
  const prof = [];
  for (let k = 0; k <= NI; k++) prof.push({ tipo: "sopra", rho: RE * Math.sqrt(k / NI) });
  for (let k = 1; k <= NS; k++) prof.push({ tipo: "bordo", al: (k / NS) * Math.PI });
  for (let k = 1; k <= NB; k++) prof.push({ tipo: "fondo", rho: RE * (1 - k / NB) });
  const pos = new Float32Array(prof.length * S * 3), uv = new Float32Array(prof.length * S * 2);
  prof.forEach((p, k) => {
    for (let j = 0; j < S; j++) {
      const a = (j / S) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      let rho, y;
      if (p.tipo === "sopra") {
        rho = p.rho;
        const sfuma = 1 - tratto(rho, 0.86, 0.96);
        y = H0 + HT * altezza(0.5 + 0.5 * K * rho * ca, 0.5 + 0.5 * K * rho * sa) * sfuma;
      } else if (p.tipo === "bordo") {
        rho = RE + (1 - RE) * Math.sin(p.al);
        y = (H0 / 2) * (1 + Math.cos(p.al));
      } else {
        rho = p.rho; y = 0;
      }
      const giro = 1 + 0.006 * onda(a) * tratto(rho, 0.85, 0.98);
      const x = rho * giro * ca, z = rho * giro * sa, i = k * S + j;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      uv[i * 2] = 0.5 + 0.5 * K * x; uv[i * 2 + 1] = 0.5 + 0.5 * K * z;
    }
  });
  const idx = [];
  for (let k = 0; k < prof.length - 1; k++) {
    for (let j = 0; j < S; j++) {
      const a = k * S + j, b = k * S + ((j + 1) % S), c2 = (k + 1) * S + j, e = (k + 1) * S + ((j + 1) % S);
      idx.push(a, b, c2, b, e, c2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const facceSopra = NI * S * 6;
  geo.addGroup(0, facceSopra, 0);
  geo.addGroup(facceSopra, idx.length - facceSopra, 1);
  geo.computeVertexNormals();

  // 4. materiali: sopra la foto (lucida come mozzarella e olio), il bordo e il fondo cotti
  const fondo = tela(256), fg = fondo.getContext("2d");
  fg.fillStyle = "#c98f55"; fg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) macchia(fg, rnd() * 256, rnd() * 256, 2 + rnd() * 9, 2 + rnd() * 6, rnd() * 3, `rgba(70,38,18,${0.2 + rnd() * 0.45})`, 6);
  const sopra = new THREE.MeshPhysicalMaterial({
    map: tex(colore), bumpMap: tex(fine, false), bumpScale: 1.6, roughness: 0.6,
    clearcoat: 0.14, clearcoatRoughness: 0.5, envMapIntensity: 0.55
  });
  const sotto = new THREE.MeshStandardMaterial({ map: tex(fondo), roughness: 0.85, envMapIntensity: 0.5 });
  const mesh = new THREE.Mesh(geo, [sopra, sotto]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* uno sbuffo di vapore: macchia bianca sfumata */
function sbuffo() {
  const c = tela(128), g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,0.9)");
  gr.addColorStop(0.4, "rgba(255,255,255,0.35)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return tex(c);
}

/* vapore: qualche sbuffo che sale una volta sola quando si apre la scatola */
function vapore(scene, sveglia) {
  const mappa = sbuffo(), rnd = casuale(99), da = new THREE.Vector3();
  const sbuffi = Array.from({ length: 14 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mappa, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    return { s, x: (rnd() - 0.5) * 1.6, z: (rnd() - 0.5) * 1.1, rit: rnd() * 0.4, fase: rnd() * 6.28, dim: 0.55 + rnd() * 0.6 };
  });
  const posa = (k) => sbuffi.forEach((b) => {
    const t = Math.min(1, Math.max(0, (k - b.rit) / (1 - b.rit)));
    b.s.visible = t > 0 && t < 1;
    b.s.position.set(da.x + b.x + Math.sin(b.fase + t * 3) * 0.18, da.y + 0.15 + t * 1.9, da.z + b.z);
    b.s.scale.setScalar(b.dim * (0.5 + t * 1.7));
    b.s.material.opacity = Math.sin(t * Math.PI) * 0.2;
  });
  let corsa = null;
  return (origine) => {
    if (!A || riduci) return;
    da.copy(origine);
    if (corsa) corsa.pause();
    const st = { k: 0 };
    sveglia(3900);
    corsa = A.animate(st, { k: 1, duration: 3600, ease: fuori(1.6), onUpdate: () => posa(st.k), onComplete: () => posa(1) });
  };
}

/* Braci: scintille calde che salgono dalla scatola appena aperta, come dalla bocca del forno a legna.
   Punti additivi (sul nero si accendono, senza alone grigio); il colore sfuma a nero = sparisce. */
const rimbalzo = (x) => { const c = 1.25, k = x - 1; return 1 + (c + 1) * k * k * k + c * k * k; };
function braci(scene, sveglia) {
  const N = matchMedia("(pointer: coarse)").matches ? 36 : 60, rnd = casuale(7), da = new THREE.Vector3();
  const c = tela(64), g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,240,210,1)"); r.addColorStop(0.25, "rgba(255,160,70,.9)"); r.addColorStop(1, "rgba(255,90,20,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const punti = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, map: tex(c), vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  punti.visible = false; punti.frustumCulled = false;
  scene.add(punti);
  const b = Array.from({ length: N }, () => ({ a: rnd() * 6.28, d: Math.sqrt(rnd()) * 1.4, rit: rnd() * 0.45, su: 1.4 + rnd() * 1.6,
    fase: rnd() * 6.28, giri: 1 + rnd() * 2, caldo: 0.65 + rnd() * 0.35 }));
  const posa = (k) => {
    b.forEach((e, i) => {
      const t = Math.min(1, Math.max(0, (k - e.rit) / (1 - e.rit)));
      const x = da.x + Math.cos(e.a) * e.d + Math.sin(e.fase + t * e.giri * 6) * 0.12 * t;
      const z = da.z + Math.sin(e.a) * e.d * 0.75;
      pos.set([x, da.y + 0.1 + t * e.su, z], i * 3);
      const luce = t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI) * (0.75 + 0.25 * Math.sin(e.fase + t * 40)) * e.caldo;
      col.set([luce, luce * 0.55, luce * 0.18], i * 3);
    });
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    punti.visible = k > 0 && k < 1;
  };
  let corsa = null;
  return (origine) => {
    if (!A || riduci) return;
    da.copy(origine);
    if (corsa) corsa.pause();
    const st = { k: 0 };
    sveglia(4200);
    corsa = A.animate(st, { k: 1, duration: 3900, ease: fuori(1.3), onUpdate: () => posa(st.k), onComplete: () => posa(1) });
  };
}

/* =========================================================
   Scatola da asporto
   ========================================================= */
// la scritta stampata sul cartone di riserva: Bodoni come il resto del sito
const LETTERA_COPERCHIO = '600 64px "Fraunces", Georgia, serif';
const LETTERA_FIANCO = '600 52px "Fraunces", Georgia, serif';
// coperchio: la foto del cartone vero se c'è, altrimenti il logo stampato.
// Della foto si prende solo il quadrato in alto a sinistra (58% del lato): così restano fuori
// le scritte BURGERS e PINSA della stampa (verificato su img/3d/scatola.jpg, 0–594 px su 1024).
// I fianchi (fascia) campionano questo ritaglio, quindi sono puliti anche loro. I colori della stampa non si toccano.
async function coperchio() {
  const N = 1024, c = tela(N), g = c.getContext("2d");
  if (FOTO.scatola) {
    try {
      const f = await carica(FOTO.scatola);
      const lato = Math.min(f.width, f.height) * 0.58;
      g.drawImage(f, 0, 0, lato, lato, 0, 0, N, N);
      return { tela: c, foto: f };
    } catch (e) { /* foto mancante: si usa il coperchio stampato */ }
  }
  g.fillStyle = "#f3f1ea"; g.fillRect(0, 0, N, N);
  const d = g.getImageData(0, 0, N, N);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 9;
    d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
  // il logo si carica solo qui, quando serve davvero; se manca resta il numero di telefono
  try {
    const logo = await carica(FOTO.logo || "img/logo/logo.png");
    const lh = 740, lw = (lh * logo.width) / logo.height;
    g.drawImage(logo, (N - lw) / 2, 70, lw, lh);
  } catch (e) { /* senza logo */ }
  g.fillStyle = "#1c1a17";
  g.font = LETTERA_COPERCHIO;
  g.textAlign = "center";
  g.fillText("Tel. " + (INFO.telefono || ""), N / 2, 920);
  return { tela: c, foto: null };
}
function cartone(w, h, colore) {
  const c = tela(w, h), g = c.getContext("2d");
  g.fillStyle = colore; g.fillRect(0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 9;
    d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
  return c;
}
// una fascia orizzontale della stampa del coperchio, per i fianchi della scatola (come sul cartone vero)
function fascia(img, da, a) {
  const c = tela(1024, 128), g = c.getContext("2d");
  g.drawImage(img, 0, img.height * da, img.width, img.height * (a - da), 0, 0, 1024, 128);
  return c;
}

async function scatola(el, canvas) {
  // meno luce di prima (0.95 / 0.55): era tarata sulla carta chiara del vecchio sito, sul nero la pizza sembrava slavata
  const { scene, camera, sole, sveglia, ogniFrame } = motore(canvas, 30, { esposizione: 0.8, cielo: 0.34 });
  sole.intensity = 1.75;
  camera.position.set(0, 6.6, 7.6);
  camera.lookAt(0, 1.05, 0);
  // luce verde dell'insegna, da dietro: debole, perché sulla carta una luce forte tinge di verde la scatola
  const contro = new THREE.DirectionalLight(0x8cc63e, 0.5);
  contro.position.set(-5, 3, -4);
  scene.add(contro);
  // palco scuro (sito nuovo): la luce calda del forno da dietro accende i bordi del cartone
  const calda = new THREE.DirectionalLight(0xffa25a, 1.1);
  calda.position.set(3.5, 2.4, -4.5);
  scene.add(calda);

  const S = 3.4, H = 0.42, T = 0.035;
  // il Bodoni deve essere pronto prima di scrivere sul cartone di riserva
  if (document.fonts) {
    await Promise.all([document.fonts.load(LETTERA_COPERCHIO), document.fonts.load(LETTERA_FIANCO)].map((p) => p.catch(() => null)));
    await document.fonts.ready;
  }
  const cop = await coperchio();
  const mat = (c, rough = 0.88) => new THREE.MeshStandardMaterial({ map: tex(c), roughness: rough, envMapIntensity: 0.6 });

  let mCart, mDentro, mFronte, latoA, latoB, latoC;
  if (cop.foto) {
    // cartone vero (data/foto.js → scatola): stampa sul coperchio e sui fianchi, dentro cartone chiaro senza stampa
    mCart = mat(cartone(256, 256, "#e6e0cc"));
    mDentro = mat(cartone(256, 256, "#eeebe4"), 0.95);
    mFronte = mat(fascia(cop.tela, 0.62, 0.75));
    latoA = mat(fascia(cop.tela, 0.42, 0.55));
    latoB = mat(fascia(cop.tela, 0.05, 0.18));
    latoC = mat(fascia(cop.tela, 0.24, 0.37));
  } else {
    const cFronte = cartone(1024, 128, "#f3f1ea"), gf = cFronte.getContext("2d");
    gf.fillStyle = "#1c1a17";   // inchiostro, come la stampa del resto del sito
    gf.font = LETTERA_FIANCO;
    gf.textAlign = "center"; gf.textBaseline = "middle";
    gf.fillText("La Vespa · pizzeria da asporto", 512, 66);
    mCart = mat(cartone(256, 256, "#f1eee6"), 0.9);
    mDentro = mat(cartone(256, 256, "#e7e0cf"), 0.95);
    mFronte = mat(cFronte, 0.9);
    latoA = latoB = latoC = mCart;
  }
  const mTop = mat(cop.tela, 0.85);
  // sul nero il cartone quasi bianco abbagliava: interno e cartone un tono più scuri (la stampa del coperchio appena)
  [mCart, mDentro].forEach((m) => m.color.multiplyScalar(0.8));
  mTop.color.multiplyScalar(0.92);
  const box = (w, h, d, m) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.castShadow = true; o.receiveShadow = true;
    return o;
  };

  const giro = new THREE.Group();     // girato dal trascinamento
  const corpo = new THREE.Group();    // animato all'apertura
  giro.add(corpo);
  scene.add(giro);
  scene.add(ombra(2.7, 0.35));

  // facce di BoxGeometry: [+x, -x, +y, -y, +z, -z]
  const fondo = box(S, T, S, [mCart, mCart, mDentro, mCart, mCart, mCart]);
  fondo.position.y = T / 2;
  corpo.add(fondo);
  [
    [S, H, T, 0, H / 2, S / 2 - T / 2, [mCart, mCart, mCart, mCart, latoA, mDentro]],    // davanti
    [S, H, T, 0, H / 2, -S / 2 + T / 2, [mCart, mCart, mCart, mCart, mDentro, latoB]],   // dietro
    [T, H, S, -S / 2 + T / 2, H / 2, 0, [mDentro, latoC, mCart, mCart, mCart, mCart]],   // sinistra
    [T, H, S, S / 2 - T / 2, H / 2, 0, [latoC, mDentro, mCart, mCart, mCart, mCart]]     // destra
  ].forEach(([w, h, d, x, y, z, m]) => { const p = box(w, h, d, m); p.position.set(x, y, z); corpo.add(p); });

  const cerniera = new THREE.Group();
  cerniera.position.set(0, H, -S / 2);
  corpo.add(cerniera);
  const lid = box(S + 0.02, T, S + 0.02, [mCart, mCart, mTop, mDentro, mCart, mCart]);
  lid.position.set(0, T / 2, S / 2);
  cerniera.add(lid);
  const hf = H - 0.04;
  const aletta = box(S + 0.02, hf, T, [mCart, mCart, mCart, mCart, mFronte, mDentro]);
  aletta.position.set(0, T - hf / 2, S + T / 2 + 0.006);
  cerniera.add(aletta);
  [-1, 1].forEach((lato) => {
    const a = box(T, hf, S, lato < 0 ? [mDentro, latoC, mCart, mCart, mCart, mCart] : [latoC, mDentro, mCart, mCart, mCart, mCart]);
    a.position.set(lato * (S / 2 + T / 2 + 0.006), T - hf / 2, S / 2);
    cerniera.add(a);
  });

  // la pizza dentro
  const p = await pizza();
  p.scale.setScalar(1.5);
  // nella scatola la pizza sta in ombra: colori un po' più profondi e meno lucido sulla mozzarella
  p.traverse((o) => {
    if (!o.material?.isMeshPhysicalMaterial) return;
    o.material.color.multiplyScalar(0.86);
    o.material.clearcoat *= 0.5;
  });
  const yP = T + 0.002;
  p.position.y = yP;
  corpo.add(p);

  const stato = trascina(canvas, sveglia, 0);
  ogniFrame(() => {
    giro.rotation.y += (stato.y - giro.rotation.y) * 0.12;
    giro.rotation.x += (stato.x - giro.rotation.x) * 0.12;
  });

  /* posa(t): 0 = scatola chiusa col coperchio in vista, 1 = aperta con la pizza sollevata.
     Con data-modo="scroll" (Home) la guida lo script di pagina: chiama el.scena.posa(t) a ogni frame
     e aspetta l'evento "scena-pronta". Senza, si apre da sola. Con il movimento ridotto resta aperta. */
  const soffia = vapore(scene, sveglia);
  const brucia = braci(scene, sveglia);
  const centro = new THREE.Vector3();
  let fumato = false, ultimo = null;
  const posa = (t) => {
    t = Math.min(1, Math.max(0, +t || 0));
    if (t === ultimo) return;          // lo scroll chiama a ogni frame: se non cambia nulla, non si ridisegna
    ultimo = t;
    corpo.rotation.y = -0.12 - 0.32 * tratto(t, 0, 1);
    cerniera.rotation.x = -1.95 * rimbalzo(tratto(t, 0.2, 0.62));   // il coperchio va un filo oltre e torna
    const su = tratto(t, 0.55, 0.9);
    p.position.y = yP + 0.55 * su;
    p.rotation.x = 0.34 * su;
    p.rotation.y = 0.9 * su;            // gira un po' verso la luce
    sole.position.x = 4.4 - 2.2 * su;   // il riflesso scorre sulla mozzarella
    if (t > 0.7 && !fumato) { fumato = true; p.getWorldPosition(centro); soffia(centro); brucia(centro); }
    if (t < 0.3) fumato = false;
    sveglia(120);
  };
  // la guida lo script di pagina anche con il movimento ridotto: si muove solo quando lo chiede l'utente
  el.scena = { posa };
  el.classList.add("pronta");
  if (el.dataset.modo === "scroll" || el.dataset.modo === "tocco") {
    // scroll: parte dal punto in cui si trova la pagina; tocco: chiusa finché non la si tocca
    posa(el.dataset.modo === "tocco" ? 0 : +el.dataset.progresso || 0);
    el.dispatchEvent(new CustomEvent("scena-pronta"));
    return;
  }
  if (riduci || !A) { posa(1); return; }
  const corsa = { t: 0 };
  posa(0);
  A.animate(corsa, { t: 1, duration: 2600, delay: 300, ease: dentroFuori, onUpdate: () => posa(corsa.t) });
}

/* =========================================================
   Formati 33 / 40 / 50 cm, su un tagliere di legno col marchio a fuoco
   È solo l'appoggio della scena 3D (non dice come si serve in negozio).
   Scala: la pizza da 50 cm ha raggio 2, quindi 1 unità = 12,5 cm.
   Il tagliere: disco + manico arrotondato col foro per appenderlo, spesso 2 cm,
   spigoli smussati; listelli incollati lungo il manico, venature, segni del coltello,
   un velo di farina; sul manico la testa della mascotte e "La Vespa" a fuoco.
   Le tele si disegnano una volta sola per pagina (cacheTagliere).
   ========================================================= */
const TAGLIERE = {
  bordo: 0.26,      // legno attorno alla pizza più grande (3,25 cm)
  spessore: 0.16,   // 2 cm
  smusso: 0.045,    // raggio dello smusso sugli spigoli
  manico: 0.4,      // metà larghezza del manico (10 cm in tutto)
  fine: 0.5,        // dal bordo del disco al centro del foro
  raccordo: 0.34,   // curva fra disco e manico
  foro: 0.068,      // foro per appenderlo
  marchio: 0.14     // centro del marchio, oltre il bordo del disco
};
const LETTERA_MARCHIO = '500 66px "Fraunces", Georgia, serif';   // 500: il peso più forte caricato dalle pagine (niente grassetto finto)
const LETTERA_MOTTO = '600 18px "Archivo", Arial, sans-serif';
const LETTERA_ORLO = '600 17px "Archivo", Arial, sans-serif';

// il profilo visto dall'alto: x lungo il manico, y di traverso (poi y diventa -z)
function formaTagliere(RB) {
  const { manico: h, fine, raccordo: f, foro } = TAGLIERE;
  const xc = RB + fine;                                    // centro del foro e dell'arco in punta
  const xf = Math.sqrt((RB + f) ** 2 - (h + f) ** 2);      // dove il raccordo tocca il manico
  const t0 = Math.atan2(h + f, xf);                        // dove il raccordo tocca il disco
  const giro = new THREE.Path();
  giro.moveTo(RB * Math.cos(t0), RB * Math.sin(t0));
  giro.absarc(0, 0, RB, t0, Math.PI * 2 - t0, false);
  giro.absarc(xf, -(h + f), f, Math.PI - t0, Math.PI / 2, true);
  giro.lineTo(xc, -h);
  giro.absarc(xc, 0, h, -Math.PI / 2, Math.PI / 2, false);
  giro.lineTo(xf, h);
  giro.absarc(xf, h + f, f, -Math.PI / 2, t0 - Math.PI, true);
  const buco = new THREE.Path();
  buco.absarc(xc, 0, foro, 0, Math.PI * 2, true);
  // dove due archi si toccano restano punti quasi doppi: lo smusso lì farebbe una tacca, quindi si tolgono
  const pulisci = (pts) => pts.filter((p, i) => (i === 0 || p.distanceTo(pts[i - 1]) > 1e-4) && (i < pts.length - 1 || p.distanceTo(pts[0]) > 1e-4));
  const forma = new THREE.Shape(pulisci(giro.getPoints(48)));
  forma.holes.push(new THREE.Path(pulisci(buco.getPoints(48))));
  return { forma, punta: xc + h };
}

// lettere distanziate a mano (letterSpacing non c'è su tutti i browser)
const spaziato = (g, testo, x, y, sp) => {
  const ls = [...testo], w = ls.map((ch) => g.measureText(ch).width);
  let cx = x - (w.reduce((a, b) => a + b, 0) + sp * (ls.length - 1)) / 2;
  g.save(); g.textAlign = "left";
  ls.forEach((ch, i) => { g.fillText(ch, cx, y); cx += w[i] + sp; });
  g.restore();
};
// lettere lungo un arco attorno a (cx, cy): la base sul raggio r, la testa verso fuori, centrate sull'angolo "centro"
const adArco = (g, testo, cx, cy, r, centro, sp) => {
  const ls = [...testo], w = ls.map((ch) => g.measureText(ch).width);
  let a = centro - (w.reduce((s, x) => s + x, 0) + sp * (ls.length - 1)) / r / 2;
  g.save(); g.textAlign = "center"; g.textBaseline = "alphabetic";
  ls.forEach((ch, i) => {
    const m = a + w[i] / r / 2;
    g.save(); g.translate(cx + Math.cos(m) * r, cy + Math.sin(m) * r); g.rotate(m + Math.PI / 2);
    g.fillText(ch, 0, 0); g.restore();
    a += (w[i] + sp) / r;
  });
  g.restore();
};

/* il legno, 1024 px sul riquadro del tagliere (da -RB alla punta del manico):
   colore, rilievo (bump) e ruvidezza; il fianco è il colore più scuro, come la testa oliata dei listelli */
async function legnoTagliere(RB) {
  const N = 1024, rnd = casuale(4271);
  const { forma, punta } = formaTagliere(RB);
  const s = N / (punta + RB);
  const px = (x) => (x + RB) * s, py = (y) => N / 2 - y * s;
  const c = tela(N), g = c.getContext("2d", { willReadFrequently: true });

  // 1. listelli incollati lungo il manico: quello centrale fa tutto il manico, gli altri larghi 4,5–8 cm
  const toni = ["#b9824c", "#c8945e", "#a87240", "#d0a16b", "#b47c47", "#c28c56", "#9f6a3a"];
  const mezzo = TAGLIERE.manico + 0.06, listelli = [[-mezzo, mezzo]];
  for (let y = mezzo; y < RB + 0.2;) { const w = 0.36 + rnd() * 0.26; listelli.push([y, y + w]); y += w; }
  for (let y = -mezzo; y > -RB - 0.2;) { const w = 0.36 + rnd() * 0.26; listelli.push([y - w, y]); y -= w; }
  listelli.forEach(([a, b], i) => {
    const y0 = py(b), hh = py(a) - y0;
    g.save(); g.beginPath(); g.rect(0, y0, N, hh); g.clip();
    g.fillStyle = toni[(i * 3 + ((rnd() * 2) | 0)) % toni.length]; g.fillRect(0, y0, N, hh);
    const lg = g.createLinearGradient(0, 0, N, 0);     // il tono cambia lungo la fibra
    for (let k = 0; k <= 4; k++) lg.addColorStop(k / 4, rnd() > 0.5 ? `rgba(255,236,205,${rnd() * 0.08})` : `rgba(90,50,20,${rnd() * 0.1})`);
    g.fillStyle = lg; g.fillRect(0, y0, N, hh);
    // venature dritte, appena ondulate
    const fitte = Math.round(hh / (3 + rnd() * 4));
    for (let k = 0; k < fitte; k++) {
      const yb = y0 + rnd() * hh, amp = 0.6 + rnd() * 2.5, f1 = 0.002 + rnd() * 0.006, f2 = 0.01 + rnd() * 0.02, ph = rnd() * 6.28, deriva = (rnd() - 0.5) * 0.02;
      g.strokeStyle = rnd() > 0.25 ? `rgba(74,40,16,${0.05 + rnd() * 0.14})` : `rgba(255,226,182,${0.05 + rnd() * 0.08})`;
      g.lineWidth = 0.5 + rnd() * 1.8;
      g.beginPath();
      for (let x = -8; x <= N + 8; x += 12) {
        const y = yb + x * deriva + amp * Math.sin(x * f1 + ph) + amp * 0.35 * Math.sin(x * f2 + ph * 2);
        if (x < 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    // in metà dei listelli le "fiamme" del taglio tangenziale: archi annidati che si aprono lungo la fibra
    if (rnd() > 0.45) {
      const verso = rnd() > 0.5 ? 1 : -1, xa = N * (0.1 + rnd() * 0.8), yc = y0 + hh * (0.35 + rnd() * 0.3);
      const n = 5 + ((rnd() * 5) | 0), passo = hh / (2.6 * n), bordoX = verso > 0 ? N + 10 : -10;
      for (let j = 1; j <= n; j++) {
        const ry = j * passo * (0.85 + rnd() * 0.3), rx = 40 + j * (25 + rnd() * 30), ax = xa - verso * j * (12 + rnd() * 10);
        g.strokeStyle = `rgba(70,36,14,${0.07 + rnd() * 0.13})`; g.lineWidth = 0.8 + rnd() * 1.6;
        g.beginPath(); g.moveTo(bordoX, yc - ry * 1.05);
        for (let k = 0; k <= 32; k++) { const t = -Math.PI / 2 + (k / 32) * Math.PI; g.lineTo(ax + verso * rx * (1 - Math.cos(t)), yc + ry * Math.sin(t)); }
        g.lineTo(bordoX, yc + ry * 1.05); g.stroke();
      }
    }
    // pori: trattini lungo la fibra
    for (let k = 0; k < hh * 6; k++) {
      g.fillStyle = `rgba(60,32,12,${0.08 + rnd() * 0.16})`;
      g.fillRect(rnd() * N, y0 + rnd() * hh, 1.5 + rnd() * 5, 0.8 + rnd() * 0.6);
    }
    g.restore();
  });
  g.fillStyle = "rgba(70,38,16,0.35)";                    // linee di colla
  listelli.forEach(([a]) => g.fillRect(0, py(a) - 0.6, N, 1.2));
  await respira();

  // 2. grana fine, rilievo e ruvidezza dalla luminosità (passa-alto: conta la venatura, non il tono del listello)
  const im = g.getImageData(0, 0, N, N), d = im.data, L = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const n = (rnd() - 0.5) * 10;
    d[i * 4] += n; d[i * 4 + 1] += n * 0.9; d[i * 4 + 2] += n * 0.8;
    L[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
  }
  g.putImageData(im, 0, 0);
  const B = sfocaM(L, N, 4);
  const ril = tela(N), rg = ril.getContext("2d"), ri = rg.createImageData(N, N);
  const ruv = tela(N), ug = ruv.getContext("2d"), ui = ug.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const h = Math.min(255, Math.max(0, 128 + (L[i] - B[i]) * 500));
    const r = Math.min(255, Math.max(0, (0.62 + (B[i] - L[i]) * 0.9 + (rnd() - 0.5) * 0.04) * 255));
    ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = h; ri.data[i * 4 + 3] = 255;
    ui.data[i * 4] = ui.data[i * 4 + 1] = ui.data[i * 4 + 2] = r; ui.data[i * 4 + 3] = 255;
  }
  rg.putImageData(ri, 0, 0);
  ug.putImageData(ui, 0, 0);
  await respira();

  // 3. bordi più scuri: olio e mani
  const { shape: bordo, holes } = forma.extractPoints(24);
  g.save(); g.beginPath();
  [bordo, ...holes].forEach((pts) => { pts.forEach((p, i) => (i ? g.lineTo(px(p.x), py(p.y)) : g.moveTo(px(p.x), py(p.y)))); g.closePath(); });
  g.strokeStyle = "rgba(64,34,14,0.10)"; g.lineWidth = 34; g.stroke();
  g.lineWidth = 14; g.stroke();
  g.restore();

  // 4. segni del coltello (solo sul disco): i tagli della rotella passano per il centro, più qualche segno corto
  const cx = px(0), cy = py(0), tagli = [];
  for (let k = 0; k < 44; k++) {
    const lungo = k < 9, r0 = lungo ? rnd() * 0.25 * s : Math.sqrt(rnd()) * (RB - 0.35) * s, a0 = rnd() * 6.283, ang = rnd() * Math.PI;
    const l = (lungo ? 3.2 + rnd() * 1.2 : 0.25 + rnd() * 1.1) * s / 2, mx = cx + Math.cos(a0) * r0, my = cy + Math.sin(a0) * r0;
    tagli.push([mx - Math.cos(ang) * l, my - Math.sin(ang) * l, mx + Math.cos(ang) * l, my + Math.sin(ang) * l, 0.4 + rnd() * 0.6]);
  }
  const incidi = (gg, colore, larg, dx) => {
    gg.save(); gg.beginPath(); gg.arc(cx, cy, (RB - 0.12) * s, 0, Math.PI * 2); gg.clip();
    gg.lineWidth = larg;
    tagli.forEach(([x1, y1, x2, y2, f]) => {
      gg.strokeStyle = colore(f);
      gg.beginPath(); gg.moveTo(x1 + dx, y1 + dx); gg.lineTo(x2 + dx, y2 + dx); gg.stroke();
    });
    gg.restore();
  };
  incidi(g, (f) => `rgba(255,236,205,${0.22 * f})`, 0.9, 0);    // fibra tagliata, chiara
  incidi(g, (f) => `rgba(70,38,16,${0.14 * f})`, 0.8, 1);        // e il suo filo d'ombra
  incidi(rg, (f) => `rgba(30,30,30,${0.55 * f})`, 1.2, 0);       // solco
  incidi(ug, (f) => `rgba(255,255,255,${0.15 * f})`, 1.2, 0);    // un po' più ruvido

  // 5. marchio piccolo sull'orlo, dalla parte opposta al manico: "LA VESPA · PIZZERIA DA ASPORTO" a fuoco
  const orlo = (gg, colore, alone, sfuma) => {
    gg.save(); gg.font = LETTERA_ORLO; gg.fillStyle = colore;
    if (alone) { gg.shadowColor = alone; gg.shadowBlur = sfuma; }
    adArco(gg, "LA VESPA · PIZZERIA DA ASPORTO", cx, cy, (RB - 0.165) * s, Math.PI, 2.6);
    gg.restore();
  };
  orlo(g, "rgba(48,26,12,0.85)", "rgba(110,60,24,0.6)", 4);
  orlo(rg, "#262626", "rgba(0,0,0,0.5)", 2);
  orlo(ug, "#c8c8c8", null, 0);

  // 6. un velo di farina attorno alla pizza (non sul manico)
  for (let k = 0; k < 16; k++) {
    let a = rnd() * 6.283;
    if (Math.cos(a) > 0.86) a += Math.PI;
    const r = (1.38 + rnd() * 0.75) * s, qx = cx + Math.cos(a) * r, qy = cy + Math.sin(a) * r;
    const rx = 14 + rnd() * 30, ry = 8 + rnd() * 16, rot = rnd() * 3, al = 0.1 + rnd() * 0.12;
    macchia(g, qx, qy, rx, ry, rot, `rgba(248,242,230,${al})`, 14);
    macchia(ug, qx, qy, rx, ry, rot, `rgba(255,255,255,${al * 1.6})`, 14);
    for (let j = 0; j < 30; j++) {
      const gx = qx + (rnd() + rnd() + rnd() - 1.5) * 26, gy = qy + (rnd() + rnd() + rnd() - 1.5) * 26, gr = 0.5 + rnd() * 1.3;
      [[g, `rgba(250,246,236,${0.2 + rnd() * 0.35})`], [rg, "rgba(255,255,255,0.35)"], [ug, "rgba(255,255,255,0.8)"]].forEach(([gg, col]) => {
        gg.fillStyle = col; gg.beginPath(); gg.arc(gx, gy, gr, 0, Math.PI * 2); gg.fill();
      });
    }
  }

  // 7. il fianco: lo stesso legno, più scuro e caldo (le teste dei listelli bevono più olio)
  const fianco = tela(512), fg = fianco.getContext("2d");
  fg.drawImage(c, 0, 0, 512, 512);
  fg.globalCompositeOperation = "multiply";
  fg.fillStyle = "#d2b89c"; fg.fillRect(0, 0, 512, 512);
  return { colore: c, rilievo: ril, ruvido: ruv, fianco };
}

/* il marchio a fuoco sul manico, 512 px su 0,8 × 0,8 unità, in alto verso il centro del tagliere:
   la testa della mascotte (img/logo/mascotte.png, senza scritte), "La Vespa" in Bodoni, filetto, motto.
   Il tratto nero del disegno brucia forte, le campiture appena; attorno un alone tostato. */
async function marchioTagliere() {
  const N = 512, rnd = casuale(587);
  const c = tela(N), g = c.getContext("2d", { willReadFrequently: true });
  const I = new Float32Array(N * N);
  const m = await carica(FOTO.mascotte || "img/logo/mascotte.png").catch(() => null);
  if (m) {
    const sy = m.height * 0.06, sh = m.height * 0.77, w = 250, h = Math.round((w * sh) / m.width), x0 = (N - w) / 2, y0 = 40;
    g.drawImage(m, 0, sy, m.width, sh, x0, y0, w, h);
    const d = g.getImageData(0, 0, N, N).data;
    for (let y = y0; y < y0 + h; y++) {
      const sfuma = 1 - tratto(y, y0 + h * 0.88, y0 + h);    // sotto la barba niente camicia
      for (let x = x0; x < x0 + w; x++) {
        const i = y * N + x, a = d[i * 4 + 3] / 255;
        if (!a) continue;
        const L = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
        I[i] = a * sfuma * Math.pow(Math.min(1, Math.max(0, (0.92 - L) / 0.78)), 1.1);
      }
    }
    g.clearRect(0, 0, N, N);
  }
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.font = LETTERA_MARCHIO;
  const k = Math.min(1, 330 / g.measureText("La Vespa").width);
  g.save(); g.translate(N / 2, 318); g.scale(k, k); g.fillText("La Vespa", 0, 0);
  g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.lineJoin = "round"; g.strokeText("La Vespa", 0, 0); g.restore();   // un filo di contorno: il marchio brucia più pieno
  g.fillRect(N / 2 - 92, 341, 72, 2); g.fillRect(N / 2 + 20, 341, 72, 2);
  g.save(); g.translate(N / 2, 342); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore();
  g.font = LETTERA_MOTTO;
  spaziato(g, "PIZZERIA DA ASPORTO", N / 2, 378, 3.2);
  const t = g.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N; i++) {
    I[i] = Math.max(I[i], (t[i * 4 + 3] / 255) * 0.95);
    if (I[i]) I[i] *= 0.84 + rnd() * 0.16;                   // la punta a fuoco non brucia mai uguale
  }
  const alone = sfocaM(I, N, 5), morbido = sfocaM(I, N, 1);
  const col = g.createImageData(N, N), o = col.data;
  const ril = tela(N), rg = ril.getContext("2d"), ri = rg.createImageData(N, N);
  const ruv = tela(N), ug = ruv.getContext("2d"), ui = ug.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const q = Math.min(1, morbido[i] * 0.95 + alone[i] * 0.4), b = Math.pow(q, 0.8);
    o[i * 4] = 176 - 140 * b; o[i * 4 + 1] = 116 - 97 * b; o[i * 4 + 2] = 60 - 51 * b; o[i * 4 + 3] = Math.min(255, q * 330);
    ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = 255 - 170 * Math.min(1, morbido[i] * 1.1); ri.data[i * 4 + 3] = 255;
    ui.data[i * 4] = ui.data[i * 4 + 1] = ui.data[i * 4 + 2] = (0.62 + 0.22 * q) * 255; ui.data[i * 4 + 3] = 255;
  }
  g.putImageData(col, 0, 0);
  rg.putImageData(ri, 0, 0);
  ug.putImageData(ui, 0, 0);
  return { colore: c, rilievo: ril, ruvido: ruv };
}

// le tele del tagliere: una volta sola per pagina
const cacheTagliere = new Map();
function teleTagliere(RB) {
  const chiave = RB.toFixed(3);
  if (!cacheTagliere.has(chiave)) {
    cacheTagliere.set(chiave, (async () => {
      if (document.fonts) {
        await Promise.all([LETTERA_MARCHIO, LETTERA_MOTTO, LETTERA_ORLO].map((f) => document.fonts.load(f).catch(() => null)));
      }
      const legno = await legnoTagliere(RB);
      await respira();
      return { legno, marchio: await marchioTagliere() };
    })());
  }
  return cacheTagliere.get(chiave);
}

// il tagliere pronto: disco + manico estrusi con lo smusso, top a y = 0, manico lungo +x
function tagliereMesh(RB, tele) {
  const { forma, punta } = formaTagliere(RB);
  const { spessore, smusso } = TAGLIERE, bt = smusso * 1.1, span = punta + RB;
  // stessa proiezione dall'alto della tela del legno, anche sui fianchi
  const uv = (v, i) => new THREE.Vector2((v[i * 3] + RB) / span, 0.5 + v[i * 3 + 1] / span);
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: spessore - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: smusso, bevelOffset: -smusso,
    bevelSegments: 5, curveSegments: 48,
    UVGenerator: {
      generateTopUV: (gg, v, a, b, c) => [uv(v, a), uv(v, b), uv(v, c)],
      generateSideWallUV: (gg, v, a, b, c, d) => [uv(v, a), uv(v, b), uv(v, c), uv(v, d)]
    }
  });
  // fianchi e smussi lisci: si mediano le normali dei vertici nello stesso punto
  const P = geo.attributes.position, NR = geo.attributes.normal, fianchi = geo.groups.find((x) => x.materialIndex === 1);
  const somme = new Map(), chiave = (i) => `${Math.round(P.getX(i) * 2e3)},${Math.round(P.getY(i) * 2e3)},${Math.round(P.getZ(i) * 2e3)}`;
  for (let i = fianchi.start; i < fianchi.start + fianchi.count; i++) {
    const k = chiave(i), t = somme.get(k) || [0, 0, 0];
    t[0] += NR.getX(i); t[1] += NR.getY(i); t[2] += NR.getZ(i);
    somme.set(k, t);
  }
  for (let i = fianchi.start; i < fianchi.start + fianchi.count; i++) {
    const t = somme.get(chiave(i)), l = Math.hypot(t[0], t[1], t[2]) || 1;
    NR.setXYZ(i, t[0] / l, t[1] / l, t[2] / l);
  }
  geo.rotateX(-Math.PI / 2);                 // la forma si stende: y della forma → -z, spessore → +y
  geo.translate(0, -(spessore - bt), 0);     // faccia di sopra a y = 0, sotto a -spessore

  const { legno, marchio } = tele;
  const ruvido = tex(legno.ruvido, false), rilievo = tex(legno.rilievo, false);
  const olio = { roughnessMap: ruvido, roughness: 1, bumpMap: rilievo, bumpScale: 1, clearcoat: 0.1, clearcoatRoughness: 0.55, envMapIntensity: 0.7 };
  // facce dell'estrusione: [sopra e sotto, fianchi e smussi]
  const asse = new THREE.Mesh(geo, [
    new THREE.MeshPhysicalMaterial({ map: tex(legno.colore), ...olio }),
    new THREE.MeshPhysicalMaterial({ map: tex(legno.fianco), ...olio })
  ]);
  asse.castShadow = true;
  asse.receiveShadow = true;

  // il marchio: una decalcomania appena sopra il manico, con il suo rilievo (inciso) e la sua ruvidezza
  const stemma = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshStandardMaterial({
    map: tex(marchio.colore), bumpMap: tex(marchio.rilievo, false), bumpScale: 1.2,
    roughnessMap: tex(marchio.ruvido, false), roughness: 1, envMapIntensity: 0.7,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  }));
  stemma.rotation.set(-Math.PI / 2, 0, Math.PI / 2);   // in alto (nella tela) verso il centro del tagliere
  stemma.position.set(RB + TAGLIERE.marchio, 0.001, 0);
  stemma.receiveShadow = true;
  const gruppo = new THREE.Group();
  gruppo.add(asse, stemma);
  return { gruppo, punta };
}

const ANELLO = { spento: 0x4a443b, opaco: 0.45, acceso: 0x8cc63e };   // inchiostro-2 a riposo, lime sul formato scelto

async function formati(el, canvas) {
  const { scene, camera, sveglia, ogniFrame, aOgniMisura } = motore(canvas, 30, { esposizione: 0.95, cielo: 0.55 });
  // palco scuro (sito nuovo): luce calda da dietro sul bordo del tagliere e della pizza
  const calda = new THREE.DirectionalLight(0xffa25a, 1.2);
  calda.position.set(-3.5, 2.6, -4.5);
  scene.add(calda);
  const elenco = FORMATI || [{ id: "classica", cm: 33 }];
  const cmMax = Math.max(...elenco.map((f) => f.cm));
  const R = (cm) => (cm / cmMax) * 2.0;
  const RB = R(cmMax) + TAGLIERE.bordo;   // il tagliere sta sempre largo attorno alla pizza più grande
  const ALTO = 1.5;                       // spessore della pizza: uguale per tutti i formati
  const tele = await teleTagliere(RB);

  const giro = new THREE.Group();
  scene.add(giro);
  const SOTTO = -TAGLIERE.spessore - 0.006;
  const sottoDisco = ombra(RB * 1.15, 0.22);
  sottoDisco.position.y = SOTTO;
  scene.add(sottoDisco);
  // l'ombra del manico gira col tagliere, ma solo attorno all'asse verticale (resta stesa sotto)
  const ombraGiro = new THREE.Group();
  const sottoManico = ombra(0.6, 0.2);
  sottoManico.scale.set(0.75, 1.0, 1);
  sottoManico.position.set(0, SOTTO + 0.001, RB + TAGLIERE.fine - 0.06);
  ombraGiro.add(sottoManico);
  scene.add(ombraGiro);

  // il manico verso chi guarda: il marchio si legge dritto
  const { gruppo: tagliere, punta } = tagliereMesh(RB, tele);
  tagliere.rotation.y = -Math.PI / 2;
  giro.add(tagliere);

  // anelli segnati sul legno, uno per formato
  const anelli = {};
  elenco.forEach((f) => {
    const r = R(f.cm) * 1.014;
    const m = new THREE.Mesh(new THREE.RingGeometry(r + 0.015, r + 0.04, 192),
      new THREE.MeshBasicMaterial({ color: ANELLO.spento, transparent: true, opacity: ANELLO.opaco }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.003;
    giro.add(m);
    anelli[f.id] = m;
  });

  const disco = await pizza();
  disco.position.y = 0.004;
  giro.add(disco);

  // la camera si allontana quanto serve perché tagliere e pizza stiano sempre dentro.
  // Il tagliere gira: la punta del manico può stare da ogni lato, quindi si controlla tutto il suo cerchio
  // (con un margine più stretto, così la pizza non diventa troppo piccola).
  const bersaglio = new THREE.Vector3(0, 0, 0.1), dir = new THREE.Vector3(0, 4.6, 5.8).normalize();
  const punti = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    for (const y of [SOTTO, 0.34]) punti.push([new THREE.Vector3(ca * RB, y, sa * RB), 0.9, 0.86]);
    for (const y of [SOTTO, 0]) punti.push([new THREE.Vector3(ca * punta, y, sa * punta), 0.97, 0.95]);
  }
  // trascinando in verticale il tagliere si inclina fino a ±0.11 rad (stato.x ≤ 0.22, per 0.5 in ogniFrame):
  // si controllano anche i punti inclinati, così la punta del manico non esce dal riquadro
  const INCLINA = 0.22 * 0.5, asseX = new THREE.Vector3(1, 0, 0);
  for (const [p, lx, ly] of punti.slice()) {
    for (const s of [-1, 1]) punti.push([p.clone().applyAxisAngle(asseX, s * INCLINA), lx, ly]);
  }
  const v = new THREE.Vector3();
  const dentro = (d) => {
    camera.position.copy(dir).multiplyScalar(d).add(bersaglio);
    camera.lookAt(bersaglio);
    camera.updateMatrixWorld();
    return punti.every(([p, lx, ly]) => { v.copy(p).project(camera); return Math.abs(v.x) < lx && Math.abs(v.y) < ly; });
  };
  aOgniMisura(() => {
    let lo = 3, hi = 40;
    for (let k = 0; k < 24; k++) { const d = (lo + hi) / 2; if (dentro(d)) hi = d; else lo = d; }
    dentro(hi);
  });

  const stato = trascina(canvas, sveglia, 0.3);
  giro.rotation.y = ombraGiro.rotation.y = 0.3;
  ogniFrame(() => {
    giro.rotation.y += (stato.y - giro.rotation.y) * 0.1;
    giro.rotation.x += (stato.x * 0.5 - giro.rotation.x) * 0.1;
    ombraGiro.rotation.y = giro.rotation.y;
  });

  let attuale = null;
  const imposta = (id) => {
    const f = elenco.find((x) => x.id === id) || elenco[0];
    const r = R(f.cm);
    Object.entries(anelli).forEach(([k, m]) => {
      m.material.color.set(k === f.id ? ANELLO.acceso : ANELLO.spento);
      m.material.opacity = k === f.id ? 1 : ANELLO.opaco;
    });
    sveglia(1300);
    if (attuale === null || riduci || !A) {
      disco.scale.set(r, ALTO, r);
    } else if (attuale !== f.id) {
      A.animate(disco.scale, { x: r, z: r, duration: 700, ease: EASE });
      const salto = { k: 0 };   // la pizza si alza un attimo e si riappoggia
      A.animate(salto, { k: 1, duration: 680, ease: "none", onUpdate: () => (disco.position.y = 0.004 + 0.32 * Math.sin(salto.k * Math.PI)) });
      stato.y += Math.PI / 3;  // e gira di un sesto
    }
    attuale = f.id;
  };
  imposta(el.dataset.formato || elenco[0].id);
  el.scena = { imposta };
  el.classList.add("pronta");
  el.dispatchEvent(new CustomEvent("scena-pronta"));
}

/* =========================================================
   Strato per strato (Home): la pizza della foto si apre come in un esploso.
   Gli strati vengono dalla foto stessa (data/foto.js → pizza3d):
   - condimenti e mozzarella sono ritagliati in base al colore;
   - il pomodoro sotto viene ricostruito dai colori vicini;
   - l'impasto è sottile, con il bordo vero della foto (niente cornicione).
   Da chiusa è identica alla foto; allo scroll gli strati salgono,
   la mozzarella fila e a fianco compare cosa c'è in ogni strato.
   ========================================================= */
// riempie i buchi di un'immagine (dove il peso è 0) con i colori vicini, su una piramide di mezze risoluzioni
function riempi(rgb, peso, N) {
  const c0 = new Float32Array(N * N * 3);
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) c0[i * 3 + k] = rgb[i * 3 + k] * peso[i];
  const liv = [{ n: N, c: c0, w: peso }];
  while (liv[liv.length - 1].n > 1) {
    const p = liv[liv.length - 1], n = p.n / 2, c = new Float32Array(n * n * 3), w = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const o = y * n + x;
      for (let q = 0; q < 4; q++) {
        const i = (2 * y + (q >> 1)) * p.n + 2 * x + (q & 1);
        w[o] += p.w[i];
        for (let k = 0; k < 3; k++) c[o * 3 + k] += p.c[i * 3 + k];
      }
    }
    liv.push({ n, c, w });
  }
  let su = null;
  for (let l = liv.length - 1; l >= 0; l--) {
    const { n, c, w } = liv[l], area = 4 ** l, out = new Float32Array(n * n * 3);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const o = y * n + x, a = su ? Math.min(1, (w[o] / area) * 3) : 1;
      let x0 = 0, y0 = 0, x1 = 0, y1 = 0, fx = 0, fy = 0;
      if (su) {
        const m = su.n, sx = Math.min(m - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), sy = Math.min(m - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        x0 = sx | 0; y0 = sy | 0; x1 = Math.min(m - 1, x0 + 1); y1 = Math.min(m - 1, y0 + 1); fx = sx - x0; fy = sy - y0;
      }
      for (let k = 0; k < 3; k++) {
        const proprio = w[o] > 1e-6 ? c[o * 3 + k] / w[o] : 0;
        let alto = proprio;
        if (su) {
          const s = su.c, m = su.n;
          alto = (s[(y0 * m + x0) * 3 + k] * (1 - fx) + s[(y0 * m + x1) * 3 + k] * fx) * (1 - fy) +
                 (s[(y1 * m + x0) * 3 + k] * (1 - fx) + s[(y1 * m + x1) * 3 + k] * fx) * fy;
        }
        out[o * 3 + k] = proprio * a + alto * (1 - a);
      }
    }
    su = { n, c: out };
  }
  return su.c;
}

// legge la foto e la divide in strati: colori, maschere, rilievi, punti dei fili di mozzarella
/* pezzi separati: ogni condimento e ogni pezzo di mozzarella diventa un oggetto a sé.
   cupola = rilievo (piatto sopra, arrotondato ai bordi); volo = quota e inclinazione del pezzo quando si apre */
function pezzi(alfa, N, { raggio, seme, inclina }) {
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
function filiDi(aMoz, aCon, rho, N) {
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

/* Gli strati dalle foto vere (data/foto.js → strati3d): impasto steso, pomodoro, mozzarella e würstel fotografati
   uno per uno in pizzeria, raddrizzati da scripts/strati-foto.mjs nella stessa inquadratura. Ogni strato prende
   la sua foto: il pomodoro è la spirale vera, la mozzarella i fili veri, i condimenti i pezzi di würstel. */
async function stratiVeri(src) {
  const N = 512, NN = N * N, K = 0.97;
  const [fImp, fPom, fMoz, fCon] = await Promise.all([src.impasto, src.pomodoro, src.mozzarella, src.condimenti].map(carica));
  const leggi = (img) => {
    const c = tela(N), g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, N, N);
    const px = g.getImageData(0, 0, N, N).data;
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
  const P = leggi(fPom); await respira();
  const M = leggi(fMoz); await respira();
  const C = leggi(fCon); await respira();
  const rho = new Float32Array(NN), sugo = new Float32Array(NN), moz = new Float32Array(NN), con = new Float32Array(NN);
  const rossi = (H) => H < 28 || H > 330;
  for (let i = 0; i < NN; i++) {
    rho[i] = Math.hypot((i % N + 0.5) / N - 0.5, ((i / N | 0) + 0.5) / N - 0.5) / (0.5 * K);
    sugo[i] = rossi(P.H[i]) ? tratto(P.S[i], 0.4, 0.58) * (1 - tratto(P.L[i], 0.6, 0.72)) : 0;            // pomodoro
    moz[i] = tratto(M.L[i], 0.5, 0.66) * (1 - tratto(M.S[i], 0.3, 0.46));                                   // mozzarella
    con[i] = rossi(C.H[i]) ? tratto(C.S[i], 0.18, 0.26) * (1 - tratto(C.S[i], 0.5, 0.6)) * tratto(C.L[i], 0.45, 0.55) : 0;  // würstel
  }
  await respira();
  const pS = sfocaM(sugo, N, 2), mS = sfocaM(moz, N, 1), cS = sfocaM(con, N, 3);
  await respira();
  const aSugo = new Float32Array(NN), aMoz = new Float32Array(NN), aCon = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    const dentro = 1 - tratto(rho[i], 0.95, 0.98);
    aSugo[i] = tratto(pS[i], 0.3, 0.46) * dentro;
    aMoz[i] = tratto(mS[i], 0.22, 0.38) * dentro;
    aCon[i] = tratto(cS[i], 0.42, 0.56) * dentro;
  }
  await respira();
  const colore = (fn) => {
    const cv = tela(N), cg = cv.getContext("2d"), im = cg.createImageData(N, N);
    for (let i = 0; i < NN; i++) {
      for (let k = 0; k < 3; k++) im.data[i * 4 + k] = Math.max(0, Math.min(255, fn(i, k) * 255));
      im.data[i * 4 + 3] = 255;
    }
    cg.putImageData(im, 0, 0);
    return cv;
  };
  // a passi, con una pausa tra l'uno e l'altro: tutto insieme bloccava lo scorrimento per mezzo secondo
  const pC = pezzi(aCon, N, { raggio: 7, seme: 77, inclina: 0.006 });
  await respira();
  const pM = pezzi(aMoz, N, { raggio: 5, seme: 78, inclina: 0.004 });
  await respira();
  const hC = sfocaM(pC.cupola, N, 2), hM = sfocaM(pM.cupola, N, 1);
  const campiona = (arr) => (u, v) => {
    const x = Math.min(N - 1.001, Math.max(0, u * N - 0.5)), y = Math.min(N - 1.001, Math.max(0, (1 - v) * N - 0.5));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    return (arr[y0 * N + x0] * (1 - fx) + arr[y0 * N + x0 + 1] * fx) * (1 - fy) + (arr[(y0 + 1) * N + x0] * (1 - fx) + arr[(y0 + 1) * N + x0 + 1] * fx) * fy;
  };
  const sCon = campiona(hC), sMoz = campiona(hM);
  await respira();
  const { fili1, fili2 } = filiDi(aMoz, aCon, rho, N);
  // le foto sono state fatte sotto una luce calda e piatta: in scena, con le luci del palco, sembravano slavate.
  // Più saturazione e contrasto, un filo più scure (i würstel venivano quasi bianchi)
  const vivo = (rgb, sat, contrasto, luce) => (i, k) => {
    const m = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 3;
    return ((m + (rgb[i * 3 + k] - m) * sat - 0.5) * contrasto + 0.5) * luce;
  };
  // le tele una alla volta, con una pausa tra l'una e l'altra
  const tele = {};
  for (const [k, fn] of Object.entries({
    colSugo: vivo(P.rgb, 1.3, 1.1, 0.88), colMoz: vivo(M.rgb, 1.0, 1.06, 0.93), colCon: vivo(C.rgb, 1.5, 1.12, 0.86),
    aCon: (i) => aCon[i], aMoz: (i) => aMoz[i], aSugo: (i) => aSugo[i], bump: (i) => M.L[i], bumpCon: (i) => C.L[i],
    voloCon: (i) => pC.volo[i], voloMoz: (i) => pM.volo[i]
  })) { await respira(); tele[k] = colore(fn); }
  return {
    foto: fImp, impasto: fImp, K, ...tele,
    quotaCon: campiona(pC.volo), quotaMoz: campiona(pM.volo),
    hCon: (u, v) => 0.008 + 0.04 * sCon(u, v),
    hMoz: (u, v) => 0.006 + 0.03 * sMoz(u, v),
    hSugo: () => 0.004,
    fili1, fili2
  };
}

async function stratiFoto() {
  if (FOTO.strati3d) {
    try { return await stratiVeri(FOTO.strati3d); }
    catch (e) { console.warn("Foto degli strati non caricate, uso la foto della pizza:", e); }
  }
  const foto = await caricaPizza();
  const N = 512, NN = N * N, K = 0.97;
  const c = tela(N), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(foto, 0, 0, N, N);
  const px = g.getImageData(0, 0, N, N).data;
  const rgb = new Float32Array(NN * 3), moz = new Float32Array(NN), con = new Float32Array(NN), rho = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    const r = px[i * 4] / 255, gg = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
    const m = (r + gg + b) / 3;
    rgb[i * 3] = r; rgb[i * 3 + 1] = gg; rgb[i * 3 + 2] = b;
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.max(0, Math.min(1, (m + (rgb[i * 3 + k] - m) * 1.16 - 0.5) * 1.04 + 0.5));
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), L = 0.299 * r + 0.587 * gg + 0.114 * b;
    const S = mx > 0 ? (mx - mn) / mx : 0;
    let h = 0;
    if (mx > mn) {
      if (mx === r) h = (60 * ((gg - b) / (mx - mn)) + 360) % 360;
      else if (mx === gg) h = 60 * ((b - r) / (mx - mn)) + 120;
      else h = 60 * ((r - gg) / (mx - mn)) + 240;
    }
    const bianco = tratto(L, 0.62, 0.78) * (1 - tratto(S, 0.3, 0.5));                         // mozzarella
    const rosso = (h < 15 || h > 200) ? tratto(S, 0.35, 0.55) * tratto(L, 0.2, 0.28) : 0;    // salumi, radicchio
    const scuro = 1 - tratto(L, 0.16, 0.24);                                                  // radicchio, noci
    const grigio = (1 - tratto(S, 0.45, 0.6)) * tratto(L, 0.26, 0.34);                        // salsiccia, cipolla
    moz[i] = bianco;
    con[i] = Math.max(rosso, scuro, grigio) * (1 - bianco);
    rho[i] = Math.hypot((i % N + 0.5) / N - 0.5, ((i / N | 0) + 0.5) / N - 0.5) / (0.5 * K);
  }
  await respira();
  const mS = sfocaM(moz, N, 2), cS = sfocaM(con, N, 3);
  const aCon = new Float32Array(NN), aMoz = new Float32Array(NN), aSugo = new Float32Array(NN), peso = new Float32Array(NN);
  const rnd = casuale(512), f = [rnd() * 6.28, rnd() * 6.28];
  for (let i = 0; i < NN; i++) {
    const dentro = 1 - tratto(rho[i], 0.82, 0.86);
    aCon[i] = tratto(cS[i], 0.32, 0.48) * dentro;
    aMoz[i] = tratto(mS[i], 0.34, 0.5) * dentro;
    peso[i] = (1 - tratto(cS[i], 0.25, 0.45)) * (1 - tratto(mS[i], 0.25, 0.45)) * (1 - tratto(rho[i], 0.78, 0.84));
    const a = Math.atan2(((i / N | 0) + 0.5) / N - 0.5, (i % N + 0.5) / N - 0.5);
    const bordo = 0.872 + 0.01 * Math.sin(5 * a + f[0]) + 0.006 * Math.sin(11 * a + f[1]);
    aSugo[i] = 1 - tratto(rho[i], bordo - 0.012, bordo + 0.008);
  }
  await respira();
  // il pomodoro sotto i condimenti: dove la foto mostra altro, lo si ricostruisce dai colori vicini
  const pieno = riempi(rgb, peso, N), sugo = new Float32Array(NN * 3);
  for (let i = 0; i < NN; i++) {
    const tieni = tratto(peso[i], 0.5, 0.9), grana = 1 + (rnd() - 0.5) * 0.07 * (1 - tieni);
    for (let k = 0; k < 3; k++) sugo[i * 3 + k] = (rgb[i * 3 + k] * tieni + pieno[i * 3 + k] * (1 - tieni)) * grana;
  }
  const colore = (fn) => {
    const cv = tela(N), cg = cv.getContext("2d"), im = cg.createImageData(N, N);
    for (let i = 0; i < NN; i++) {
      for (let k = 0; k < 3; k++) im.data[i * 4 + k] = Math.max(0, Math.min(255, fn(i, k) * 255));
      im.data[i * 4 + 3] = 255;
    }
    cg.putImageData(im, 0, 0);
    return cv;
  };
  const crema = [0.965, 0.945, 0.9];
  const L = (i) => 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  // rilievi: i pezzi più grandi stanno più in alto, al centro di ogni pezzo
  const pC = pezzi(aCon, N, { raggio: 7, seme: 77, inclina: 0.006 }), pM = pezzi(aMoz, N, { raggio: 9, seme: 78, inclina: 0.004 });
  const hC = sfocaM(pC.cupola, N, 2), hM = sfocaM(pM.cupola, N, 2);
  const campiona = (arr) => (u, v) => {
    const x = Math.min(N - 1.001, Math.max(0, u * N - 0.5)), y = Math.min(N - 1.001, Math.max(0, (1 - v) * N - 0.5));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    return (arr[y0 * N + x0] * (1 - fx) + arr[y0 * N + x0 + 1] * fx) * (1 - fy) + (arr[(y0 + 1) * N + x0] * (1 - fx) + arr[(y0 + 1) * N + x0 + 1] * fx) * fy;
  };
  const sCon = campiona(hC), sMoz = campiona(hM);
  await respira();

  await respira();
  const { fili1, fili2 } = filiDi(aMoz, aCon, rho, N);

  await respira();
  const tele = {
    colCon: colore((i, k) => rgb[i * 3 + k]),
    colMoz: colore((i, k) => rgb[i * 3 + k] * 0.78 + crema[k] * 0.22),
    colSugo: colore((i, k) => sugo[i * 3 + k])
  };
  await respira();
  return {
    foto, K, ...tele,
    aCon: colore((i) => aCon[i]), aMoz: colore((i) => aMoz[i]), aSugo: colore((i) => aSugo[i]),
    bump: colore((i) => L(i)),
    voloCon: colore((i) => pC.volo[i]), voloMoz: colore((i) => pM.volo[i]),
    quotaCon: campiona(pC.volo), quotaMoz: campiona(pM.volo),
    hCon: (u, v) => 0.008 + 0.04 * sCon(u, v),
    hMoz: (u, v) => 0.006 + 0.038 * sMoz(u, v),
    hSugo: () => 0.004,
    fili1, fili2
  };
}

// uno strato ritagliato: superficie in rilievo + una copia più scura sotto, che fa da spessore
function lastra(F, colore, alfa, altezza, { spessore = 0.012, rough = 0.6, clear = 0.1, clearRough = 0.5, bump = null, sotto = 0x8a8a8a, volo = null, quota = null } = {}) {
  const n = volo ? 256 : 160, K = F.K, geo = new THREE.PlaneGeometry(2, 2, n, n);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = 0.5 + 0.5 * K * p.getX(i), v = 0.5 + 0.5 * K * p.getZ(i);
    uv.setXY(i, u, v);
    p.setY(i, altezza(u, v));
  }
  geo.computeVertexNormals();
  const mappa = tex(colore), maschera = tex(alfa, false);
  const su = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
    map: mappa, alphaMap: maschera, alphaTest: 0.5, roughness: rough,
    clearcoat: clear, clearcoatRoughness: clearRough, envMapIntensity: 0.55,
    bumpMap: bump ? tex(bump, false) : null, bumpScale: 1.4
  }));
  const giu = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: mappa, alphaMap: maschera, alphaTest: 0.5, color: sotto, roughness: 0.85, envMapIntensity: 0.4
  }));
  giu.position.y = -spessore;
  // l'ombra segue il ritaglio, non il quadrato
  const profondita = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: maschera, alphaTest: 0.5 });
  su.customDepthMaterial = giu.customDepthMaterial = profondita;
  su.castShadow = su.receiveShadow = giu.castShadow = true;
  const gr = new THREE.Group();
  gr.add(su, giu);
  gr.userData.altezza = altezza;
  gr.userData.quota = quota || (() => 0);
  gr.userData.volo = 0;
  gr.userData.vola = () => {};
  if (volo) {
    // ogni pezzo sale alla sua quota: spostamento solo in verticale, letto dalla mappa "volo"
    const vt = tex(volo, false), mats = [su.material, giu.material, profondita];
    mats.forEach((m) => {
      m.displacementMap = vt; m.displacementScale = 0;
      m.customProgramCacheKey = () => "volo-y";
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = "varying float vVolo;\n" + sh.vertexShader.replace("#include <displacementmap_vertex>",
          "#ifdef USE_DISPLACEMENTMAP\n vVolo = texture2D( displacementMap, vDisplacementMapUv ).x;\n transformed.y += vVolo * displacementScale;\n#endif");
        // tra due pezzi a quote diverse la griglia si stira: quei punti si scartano, così non restano "tendine"
        sh.fragmentShader = "varying float vVolo;\nuniform sampler2D displacementMap;\nuniform float displacementScale;\n" + sh.fragmentShader.replace("#include <alphamap_fragment>",
          "#include <alphamap_fragment>\n if ( abs( texture2D( displacementMap, vAlphaMapUv ).x - vVolo ) * displacementScale > 0.01 ) discard;");
      };
    });
    gr.userData.vola = (s) => { gr.userData.volo = s; mats.forEach((m) => { m.displacementScale = s; }); };
  }
  return gr;
}

// l'impasto: disco sottile con il bordo arrotondato; sopra pasta cotta, al bordo la foto vera
function impasto(F) {
  const N = 1024, K = F.K, c = tela(N), g = c.getContext("2d"), rnd = casuale(4242);
  if (F.impasto) {   // la pasta vera, stesa sul banco
    g.filter = "saturate(1.15) contrast(1.06) brightness(0.9)"; g.drawImage(F.impasto, 0, 0, N, N); g.filter = "none";
    // il bordo della foto non è un cerchio perfetto: dove spunterebbe il granito, sfumo nel colore della pasta
    const m = g.getImageData(N / 2 - 64, N / 2 - 64, 128, 128).data, col = [0, 0, 0];
    for (let i = 0; i < m.length; i += 4) for (let k = 0; k < 3; k++) col[k] += m[i + k] / (m.length / 4);
    const anello = g.createRadialGradient(N / 2, N / 2, 0.44 * N, N / 2, N / 2, 0.468 * N), c = col.map((v) => v | 0).join(",");
    anello.addColorStop(0, `rgba(${c},0)`); anello.addColorStop(1, `rgba(${c},1)`);
    g.fillStyle = anello; g.fillRect(0, 0, N, N);
  }
  else {
  // pasta cotta: dorata, con le zone più tostate, la farina e le macchie scure della cottura
  g.fillStyle = "#c08a4a"; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 520; i++) macchia(g, rnd() * N, rnd() * N, 5 + rnd() * 26, 4 + rnd() * 14, rnd() * 3, `rgba(${150 + rnd() * 40 | 0},${92 + rnd() * 30 | 0},${42 + rnd() * 22 | 0},${0.14 + rnd() * 0.26})`, 14);
  for (let i = 0; i < 300; i++) macchia(g, rnd() * N, rnd() * N, 3 + rnd() * 12, 2 + rnd() * 8, rnd() * 3, `rgba(226,186,122,${0.12 + rnd() * 0.2})`, 10);
  for (let i = 0; i < 220; i++) macchia(g, rnd() * N, rnd() * N, 1 + rnd() * 3, 1 + rnd() * 2, 0, `rgba(255,248,230,${0.2 + rnd() * 0.3})`, 3);
  for (let i = 0; i < 130; i++) macchia(g, rnd() * N, rnd() * N, 2 + rnd() * 7, 1.5 + rnd() * 5, rnd() * 3, `rgba(${62 + rnd() * 30 | 0},${34 + rnd() * 16 | 0},${16 + rnd() * 10 | 0},${0.3 + rnd() * 0.4})`, 5);
  const r = tela(N), rg = r.getContext("2d");
  rg.filter = "saturate(1.16) contrast(1.04)";
  rg.drawImage(F.foto, 0, 0, N, N);
  rg.filter = "none";
  rg.globalCompositeOperation = "destination-in";
  const gr = rg.createRadialGradient(N / 2, N / 2, 0.5 * K * N * 0.885, N / 2, N / 2, 0.5 * K * N * 0.925);
  gr.addColorStop(0, "rgba(0,0,0,0)");
  gr.addColorStop(1, "rgba(0,0,0,1)");
  rg.fillStyle = gr; rg.fillRect(0, 0, N, N);
  g.drawImage(r, 0, 0);
  }

  const H0 = 0.026, RE = 0.985, pts = [new THREE.Vector2(0, 0), new THREE.Vector2(RE, 0)];
  for (let k = 1; k < 8; k++) {
    const a = -Math.PI / 2 + (k / 8) * Math.PI;
    pts.push(new THREE.Vector2(RE + (1 - RE) * Math.cos(a), H0 / 2 + (H0 / 2) * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(RE, H0), new THREE.Vector2(0, H0));
  const geo = new THREE.LatheGeometry(pts, 160);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + 0.5 * K * p.getX(i), 0.5 + 0.5 * K * p.getZ(i));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(c), bumpMap: tex(c, false), bumpScale: 2.2, roughness: 0.8, envMapIntensity: 0.55, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  m.userData.altezza = () => H0;
  return m;
}

async function strati(el, canvas) {
  const { renderer, scene, camera, sveglia, ogniFrame, aOgniMisura } = motore(canvas, 30);
  el.classList.add("in-arrivo");   // i cartellini aspettano il 3D invece di apparire come elenco
  const calda = new THREE.DirectionalLight(0xffa25a, 1.5);   // luce calda da dietro: i bordi degli strati si accendono
  calda.position.set(-3, 2.6, -4.5);
  scene.add(calda);

  const F = await stratiFoto();
  const giro = new THREE.Group();
  scene.add(giro);
  const base = impasto(F);
  const sugo = lastra(F, F.colSugo, F.aSugo, F.hSugo, { spessore: 0.01, rough: 0.34, clear: 0.55, clearRough: 0.25, bump: F.colSugo, sotto: 0x6a6a6a });
  const moz = lastra(F, F.colMoz, F.aMoz, F.hMoz, { spessore: 0.016, rough: 0.4, clear: 0.32, bump: F.bump, sotto: 0xb4aea2, volo: F.voloMoz, quota: F.quotaMoz });
  const con = lastra(F, F.colCon, F.aCon, F.hCon, { spessore: 0.018, rough: 0.55, clear: 0.16, bump: F.bumpCon || F.bump, sotto: 0x7a7a7a, volo: F.voloCon, quota: F.quotaCon });
  const Y = { sugo: 0.026, moz: 0.03, con: 0.034 };
  sugo.position.y = Y.sugo; moz.position.y = Y.moz; con.position.y = Y.con;
  giro.add(base, sugo, moz, con);

  /* la prima vista: la pizza cotta vera (data/foto.js → pizza3d, la stessa della foto di riserva), in rilievo.
     Gli strati sono fotografati crudi, uno per uno: messi insieme sembravano una pizza vuota e slavata.
     Appena si scorre la pizza cotta si alza e svanisce, e sotto si aprono gli strati. */
  await respira();
  const cotta = await pizza();
  await respira();
  const mCotta = cotta.material;
  mCotta.forEach((m) => { m.transparent = true; });
  cotta.castShadow = false;            // svanendo non deve lasciare l'ombra sugli strati
  const QC = 0.062;                    // sopra ai pezzi più alti dei condimenti: non li attraversa
  cotta.position.y = QC;
  giro.add(cotta);

  // fili di mozzarella: si allungano, si assottigliano e si rompono quando gli strati si allontanano
  const rnd = casuale(808), KK = 0.5 * F.K;
  const punto = (strato, u, v, dy) => new THREE.Vector3((u - 0.5) / KK, strato.userData.altezza(u, v) + dy, (v - 0.5) / KK);
  const fili = [
    ...F.fili1.map((f) => ({ lo: sugo, hi: moz, a: punto(sugo, f.u2, f.v2, 0), b: punto(moz, f.u, f.v, -0.01), qa: 0, qb: moz.userData.quota(f.u, f.v), r: 0.011 + f.r * 0.012, rompe: 0.3 + rnd() * 0.55 })),
    ...F.fili2.map((f) => ({ lo: moz, hi: con, a: punto(moz, f.u2, f.v2, 0), b: punto(con, f.u, f.v, -0.012), qa: moz.userData.quota(f.u2, f.v2), qb: con.userData.quota(f.u, f.v), r: 0.009 + f.r * 0.01, rompe: 0.28 + rnd() * 0.6 }))
  ];
  const prof = [];
  for (let k = 0; k <= 12; k++) prof.push(new THREE.Vector2(1 - 0.6 * Math.sin(Math.PI * k / 12), k / 12 - 0.5));
  const filo = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xf7f1e3, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.4, envMapIntensity: 0.7 }),
    Math.max(1, fili.length));
  filo.frustumCulled = false;
  scene.add(filo);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0);
  const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), dir = new THREE.Vector3(), mezzo = new THREE.Vector3(), sc = new THREE.Vector3();
  const nulla = new THREE.Matrix4().makeScale(0, 0, 0);
  const aggiornaFili = () => {
    fili.forEach((f, i) => {
      A3.copy(f.a); A3.y += f.qa * f.lo.userData.volo; A3.applyMatrix4(f.lo.matrixWorld);
      B3.copy(f.b); B3.y += f.qb * f.hi.userData.volo; B3.applyMatrix4(f.hi.matrixWorld);
      dir.subVectors(B3, A3);
      const len = dir.length();
      const r = f.r * Math.max(0.3, Math.sqrt(0.05 / Math.max(0.05, len))) * (1 - tratto(len, f.rompe * 0.75, f.rompe));
      if (len < 0.012 || r <= 0.0004 || dir.y <= 0) { filo.setMatrixAt(i, nulla); return; }
      dir.divideScalar(len);
      q.setFromUnitVectors(su, dir);
      mezzo.addVectors(A3, B3).multiplyScalar(0.5);
      filo.setMatrixAt(i, m4.compose(mezzo, q, sc.set(r, len, r)));
    });
    filo.instanceMatrix.needsUpdate = true;
  };

  // vapore che sale mentre si scorre
  const nuvola = sbuffo(), rv = casuale(31);
  const sbuffi = Array.from({ length: 9 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nuvola, transparent: true, depthWrite: false, opacity: 0 }));
    scene.add(s);
    return { s, x: (rv() - 0.5) * 1.4, z: (rv() - 0.5) * 1.0, off: rv(), dim: 0.5 + rv() * 0.6 };
  });

  // inquadratura: da vicinissimo, dall'alto, a tre quarti con tutti gli strati in vista
  const stato = { t: 0, c: 0, e: 0, k: 0, s: [0, 0, 0, 0], giro: -0.5 };
  // riquadro libero per la pizza chiusa (1) e per quella aperta con i cartellini (2), in frazioni dello schermo
  const L = { lato: 1, cx1: 0.5, cy1: 0.5, ax1: 0.8, ay1: 0.8, cx2: 0.5, cy2: 0.5, ax2: 0.4, ay2: 0.7, d0: 3, d1: 6, d2: 8 };
  const EL0 = 1.42, EL1 = 0.52, TY1 = 0.87;
  const bersaglio = new THREE.Vector3(), v3 = new THREE.Vector3();
  const metti = (e, d, ty) => {
    bersaglio.set(0, ty, 0);
    camera.position.set(0, ty + Math.sin(e) * d, Math.cos(e) * d);
    camera.lookAt(bersaglio);
    camera.updateMatrixWorld();
  };
  // la distanza cambia in modo che la grandezza a schermo vari con continuità:
  // primo piano → pizza chiusa ben inquadrata → si allontana mentre gli strati salgono
  const verso = (a, b, k) => 1 / (1 / a + (1 / b - 1 / a) * k);
  const inquadra = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, { c, e, k } = stato;
    metti(EL0 + (EL1 - EL0) * c, verso(verso(L.d0, L.d1, c), L.d2, k), 0.04 + (TY1 - 0.04) * e);
    const cx = 0.5 + (L.cx1 + (L.cx2 - L.cx1) * k - 0.5) * c, cy = 0.5 + (L.cy1 + (L.cy2 - L.cy1) * k - 0.5) * c;
    camera.setViewOffset(w, h, (0.5 - cx) * w, (0.5 - cy) * h, w, h);
  };
  const bordi = [], chiusa = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (const y of [-0.02, 0.59, 1.12, 1.98]) bordi.push(new THREE.Vector3(Math.cos(a) * 1.02, y, Math.sin(a) * 1.02));
    for (const y of [-0.02, 0.1]) chiusa.push(new THREE.Vector3(Math.cos(a) * 1.02, y, Math.sin(a) * 1.02));
  }
  // la distanza minima a cui i punti stanno nel riquadro libero
  const adatta = (punti, ty, ax, ay) => {
    let lo = 1.5, hi = 60;
    for (let k = 0; k < 26; k++) {
      const d = (lo + hi) / 2;
      metti(EL1, d, ty);
      const dentro = punti.every((p) => { v3.copy(p).project(camera); return Math.abs(v3.x) < ax && Math.abs(v3.y) < ay; });
      if (dentro) hi = d; else lo = d;
    }
    return hi;
  };
  // spazio libero per la pizza: tra il titolo e i cartellini (largo) o sotto il titolo (stretto)
  const testa = el.parentElement.querySelector(".strati-testa > div");
  aOgniMisura(() => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const largo = w >= 900 && w > h * 1.15;
    const cb = canvas.getBoundingClientRect(), tb = testa ? testa.getBoundingClientRect() : null;
    if (largo) {
      // a sinistra il titolo; a destra, quando la pizza si apre, i cartellini
      const da = tb ? Math.min(0.45, (tb.right - cb.left + 32) / w) : 0.38, a = 1 - Math.min(310, w * 0.28) / w;
      Object.assign(L, { lato: 1, cx1: (da + 0.97) / 2, cy1: 0.54, ax1: 0.97 - da, ay1: 0.78,
        cx2: (da + a) / 2, cy2: 0.54, ax2: a - da, ay2: 0.78 });
    } else {
      // sopra il titolo; a sinistra, quando la pizza si apre, i cartellini
      const da = tb ? Math.min(0.5, (tb.bottom - cb.top + 12) / h) : 0.38, sx = Math.max(0.38, 150 / w);
      Object.assign(L, { lato: -1, cx1: 0.5, cy1: (da + 0.96) / 2, ax1: 0.92, ay1: 0.96 - da,
        cx2: (sx + 0.97) / 2, cy2: (da + 0.96) / 2, ax2: 0.97 - sx, ay2: 0.96 - da });
    }
    camera.clearViewOffset();
    L.d2 = adatta(bordi, TY1, L.ax2, L.ay2);
    // sul telefono la pizza intera riempie quasi tutta la larghezza
    L.d1 = adatta(chiusa, 0.04, L.ax1 * (largo ? 0.86 : 0.97), L.ay1 * (largo ? 0.86 : 0.97));
    L.d0 = 0.62 / (Math.tan(THREE.MathUtils.degToRad(15)) * Math.min(1, camera.aspect));
    // schermo stretto (telefono): niente primo piano, la pizza parte intera dentro lo schermo e si inclina
    if (!largo) L.d0 = Math.max(L.d0, L.d1);
    inquadra();
  });

  // cartellini HTML accanto a ogni strato
  const etichette = [...el.querySelectorAll("[data-strato]")].map((li) => ({ li, i: +li.dataset.strato }));
  const quota = (i) => [0.013, sugo.position.y + 0.004, moz.position.y + 0.03 + 0.5 * moz.userData.volo, con.position.y + 0.05 + 0.5 * con.userData.volo][i];
  const aggiornaEtichette = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const pos = etichette.map(({ li, i }) => {
      v3.set(L.lato * 1.04, quota(i), 0).project(camera);
      li.classList.toggle("a-sinistra", L.lato < 0);
      return { li, x: ((v3.x + 1) / 2) * w, y: ((1 - v3.y) / 2) * h, alto: li.offsetHeight || 40, a: tratto(stato.s[i] || 0, 0.5, 1) };
    });
    // niente cartellini sovrapposti: dal più basso in su, ognuno sta almeno un cartellino sopra il precedente
    // (sugli schermi stretti gli strati, a metà apertura, sono vicini sullo schermo)
    pos.slice().sort((p, q) => q.y - p.y).forEach((p, k, lista) => {
      if (k) p.y = Math.min(p.y, lista[k - 1].y - lista[k - 1].alto - 6);
    });
    pos.forEach(({ li, x, y, a }) => {
      li.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${L.lato < 0 ? "-100%" : "0"}, -100%)`;
      li.style.opacity = a.toFixed(3);
    });
  };

  const presa = trascina(canvas, sveglia, 0);
  ogniFrame(() => {
    giro.rotation.y += (stato.giro + presa.y - giro.rotation.y) * 0.12;
    giro.rotation.x += (presa.x * 0.6 - giro.rotation.x) * 0.12;
    scene.updateMatrixWorld();
    aggiornaFili();
    const forza = tratto(stato.t, 0.04, 0.24) * (1 - 0.5 * tratto(stato.t, 0.8, 1)), cima = con.position.y + 0.1;
    sbuffi.forEach((b) => {
      const p = (stato.t * 2.4 + b.off) % 1;
      b.s.position.set(b.x + Math.sin(b.off * 9 + p * 3) * 0.15, cima + p * 1.3, b.z);
      b.s.scale.setScalar(b.dim * (0.5 + p * 1.5));
      b.s.material.opacity = Math.sin(p * Math.PI) * 0.1 * forza;
      b.s.visible = b.s.material.opacity > 0.003;
    });
    aggiornaEtichette();
  });

  /* posa(t): 0 = pizza intera vista dall'alto da vicino, 1 = strati separati.
     Prima salgono i condimenti, poi la mozzarella, poi il pomodoro. */
  const posa = (t) => {
    const s3 = tratto(t, 0.2, 0.58), s2 = tratto(t, 0.28, 0.68), s1 = tratto(t, 0.36, 0.78);
    Object.assign(stato, { t, c: tratto(t, 0, 0.3), e: (s1 + s2 + s3) / 3, k: s3, s: [s1, s1, s2, s3], giro: -0.5 + 0.9 * t });
    // la pizza cotta svanisce quasi sul posto e lascia uscire gli strati; finché copre tutto gli strati non si disegnano
    const via = tratto(t, 0.12, 0.3);   // svanisce mentre i condimenti cominciano a salire: gli strati crudi non si vedono mai chiusi
    cotta.position.y = QC + 0.05 * via;
    cotta.scale.setScalar(1 + 0.02 * via);
    mCotta.forEach((m) => { m.opacity = 1 - via; m.depthWrite = via < 0.5; });
    cotta.visible = via < 0.995;
    sugo.visible = moz.visible = con.visible = via > 0.001;
    sugo.position.y = Y.sugo + 0.56 * s1;
    moz.position.y = Y.moz + 0.56 * s1 + 0.5 * s2;
    con.position.y = Y.con + 0.56 * s1 + 0.5 * s2 + 0.4 * s3;
    // i pezzi si staccano uno a uno: ognuno sale alla sua quota
    con.userData.vola(0.4 * s3);
    moz.userData.vola(0.15 * s2);
    con.rotation.set(0.06 * s3, 0.38 * s3, 0);
    moz.rotation.set(0, -0.2 * s2, -0.035 * s2);
    sugo.rotation.set(0, 0.12 * s1, 0);
    inquadra();
    sveglia(220);
  };
  el.scena = { posa };
  posa(+el.dataset.progresso || 0);
  giro.rotation.y = stato.giro;
  scene.updateMatrixWorld();
  aggiornaFili();
  // gli shader si preparano in parallelo, così il primo disegno non blocca lo scroll
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  el.classList.add("pronta");
  // guidata dallo scroll anche con il movimento ridotto: la scomposizione segue il dito o la rotella
  if (el.dataset.modo === "scroll") { el.dispatchEvent(new CustomEvent("scena-pronta")); return; }
  if (riduci || !A) { posa(0.86); return; }
  // senza scroll guidato si apre da sola quando arriva a schermo
  const io = new IntersectionObserver((voci) => {
    if (!voci[0].isIntersecting) return;
    io.disconnect();
    const corsa = { t: 0 };
    A.animate(corsa, { t: 0.86, duration: 3400, ease: dentroFuori, onUpdate: () => posa(corsa.t) });
  }, { threshold: 0.35 });
  io.observe(el);
}

/* ---------- avvio e chiusura ---------- */
// prima del cambio pagina: tutti i renderer si chiudono (i contesti WebGL del browser sono pochi)
export function ferma() {
  motori.forEach((m) => { try { m.chiudi(); } catch (e) { /* già chiuso */ } });
  motori.clear();
}
export async function avvia(el) {
  const canvas = el.querySelector("canvas");
  if (!canvas) return;
  try {
    if (el.dataset.scena === "scatola") await scatola(el, canvas);
    else if (el.dataset.scena === "formati") await formati(el, canvas);
    else if (el.dataset.scena === "strati") await strati(el, canvas);
  } catch (e) {
    el.classList.add("senza-3d");
    console.warn("3D non disponibile:", e);
  }
}
