/* =========================================================
   "Da bere" in 3D vero: lo stesso modulo del sito di prima (js/bere3d.js), con three da npm.
   Si carica solo quando la sezione si avvicina (import dinamico dalla pagina Menu).

   Modelli costruiti qui, alle misure vere (1 unità = 10 cm):
   - lattina da 33 cl: corpo stampato metallizzato, collo e fondo in alluminio, coperchio con linguetta;
   - bottiglia da 1 litro (PET): plastica trasparente, bibita dentro, etichetta a fascia, tappo;
   - bottiglia di birra da 50 cl: vetro colorato, birra dentro, etichetta, collarino, tappo a corona.
   Le etichette sono disegnate su tela (niente loghi). Se una voce ha foto3d (l'etichetta vera
   fotografata e stesa, già passata da url()), si usa quella.
   Se una voce ha glb (un modello 3D vero, per esempio fatto con Meshy dalle foto e alleggerito da
   scripts/glb.mjs), si carica dopo l'avvio e prende il posto del modello disegnato, alla stessa altezza;
   finché non arriva (o se non si carica) resta il disegno.

   La scena: le voci galleggiano su un arco, inclinate; quella davanti è dritta, più grande,
   gira piano su se stessa e ha sotto un anello di luce del suo colore. Camera un po' dall'alto (si vedono
   coperchi e tappi), riflessi da studio fotografico (pannelli di luce, niente file da scaricare) e condensa
   sui corpi (gocce generate su tela, piene davanti e leggere sulle voci lontane). Si trascina col dito (orizzontale;
   lo scroll verticale della pagina resta libero), oppure frecce e pulsanti Bibite / Birre.
   Un tocco sulla voce davanti la avvicina e la fa girare (si legge anche il retro); un altro la rimette.
   Si disegna solo quando la scena è a schermo. Con "riduci movimento" galleggiamento e giro restano, più piccoli e lenti.
   avvia(box, voci, opz) → i comandi (con ferma() che libera tutto) oppure null se il WebGL non parte.
   ========================================================= */
import * as THREE from "three";

export interface Voce3D {
  nome: string; formato?: string; forma?: string; sotto?: string; marca?: string;
  corpo?: string; vetro?: string; etichetta?: string; scritta?: string; tappo?: string; liquido?: string; tinta?: string;
  gradi?: number | null; colore?: string; gusto?: string; con?: string; foto3d?: string; snella?: boolean;
  glb?: string; glbGira?: number;   // modello 3D vero (url) e quanto girarlo in gradi perché guardi avanti
}
export interface Comandi { vai: (k: number) => void; vaiA: (i: number) => void; vicino: (si: boolean) => void; ferma: () => void }
interface Opzioni { cambia?: (i: number, voce: Voce3D, tinta: string) => void; tocco?: () => void; ridotto?: boolean }
type Ctx = CanvasRenderingContext2D;

const SERIF = "Fraunces, Georgia, serif";
const SANS = "Archivo, Arial, sans-serif";
const caso = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lum = (h: string) => { const c = new THREE.Color(h); return (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) * 255; };
// il colore della luce: la tinta della voce, oppure il primo colore né troppo scuro né troppo chiaro
export const tintaDi = (d: Voce3D) => d.tinta || [d.corpo, d.etichetta, d.scritta, d.tappo].find((c) => c && lum(c) > 45 && lum(c) < 225) || "#C99A3A";

/* ---------- Etichette su tela ---------- */
function tela(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!]; }
const righe = (v: string) => { const s = String(v); if (s.length <= 9 || s.indexOf(" ") < 0) return [s]; const i = s.lastIndexOf(" "); return [s.slice(0, i), s.slice(i + 1)]; };
const misura = (f?: string) => { const m = String(f || "").match(/(\d+(?:[.,]\d+)?\s*(?:cl|litri|litro|l))\b/i); return m ? m[1] : ""; };
const gradi = (g?: number | null) => (g === null || g === undefined || (g as unknown) === "" ? "" : String(g).replace(".", ",") + "% vol.");
function adatta(ctx: Ctx, testo: string, stile: string, massimo: number, larghezza: number) {
  ctx.font = stile.replace("$", massimo + "px");
  const w = ctx.measureText(testo).width;
  const s = w > larghezza ? Math.floor((massimo * larghezza) / w) : massimo;
  ctx.font = stile.replace("$", s + "px");
  return s;
}
// scrive centrato in cx, e anche in cx ± W: così ciò che esce da un bordo rientra dall'altro (giro continuo)
function scrivi(ctx: Ctx, W: number, testo: string, cx: number, y: number) { [cx - W, cx, cx + W].forEach((x) => ctx.fillText(testo, x, y)); }
const spazio = (x: Ctx, v: string) => { if ("letterSpacing" in x) (x as Ctx & { letterSpacing: string }).letterSpacing = v; };

function etichettaLattina(d: Voce3D) {
  const W = 1024, H = 448, [c, x] = tela(W, H);
  const ink = d.scritta || "#fff";
  x.fillStyle = d.corpo || "#C8202C"; x.fillRect(0, 0, W, H);
  x.fillStyle = ink; x.globalAlpha = 0.6; x.fillRect(0, 22, W, 4); x.fillRect(0, H - 26, W, 4); x.globalAlpha = 1;
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  const r = righe(d.nome), lungo = r.reduce((a, b) => (a.length > b.length ? a : b));
  const s = Math.min(adatta(x, lungo, "italic 600 $ " + SERIF, 150, 430), 260 / r.length);
  x.font = `italic 600 ${s}px ${SERIF}`;
  const y0 = H * 0.5 - ((r.length - 1) * s) / 2 + s * 0.3;
  r.forEach((t, i) => scrivi(x, W, t, W / 2, y0 + i * s * 0.98));
  x.font = `600 30px ${SANS}`;
  if (d.sotto) scrivi(x, W, d.sotto, W / 2, y0 + (r.length - 1) * s + 56);
  x.font = `400 26px ${SANS}`; x.globalAlpha = 0.85;
  scrivi(x, W, misura(d.formato), W / 2, H - 50);
  // il retro: di nuovo il nome, piccolo e in verticale
  [0, W].forEach((tx) => {
    x.save(); x.translate(tx, H / 2); x.rotate(-Math.PI / 2); x.font = `italic 600 54px ${SERIF}`; x.globalAlpha = 0.9;
    x.fillText(d.nome, 0, 18); x.restore();
  });
  return c;
}

function etichettaBirra(d: Voce3D) {
  const W = 1024, H = 400, [c, x] = tela(W, H);
  const ink = d.scritta || "#1C1A17";
  x.fillStyle = d.etichetta || "#F1E4C3"; x.fillRect(0, 0, W, H);
  // carta: una grana leggerissima
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,0,0,${0.025 * caso(i)})`; x.fillRect(caso(i + 7) * W, caso(i + 13) * H, 2, 2); }
  x.strokeStyle = ink; x.globalAlpha = 0.7; x.lineWidth = 3; x.strokeRect(W / 2 - 240, 20, 480, H - 40);
  x.lineWidth = 1.2; x.strokeRect(W / 2 - 228, 32, 456, H - 64); x.globalAlpha = 1;
  x.fillStyle = ink; x.textAlign = "center";
  x.font = `600 30px ${SANS}`;
  spazio(x, "8px");
  x.fillText((d.marca || "Birra").toUpperCase(), W / 2 + 4, 92);
  spazio(x, "0px");
  const r = righe(d.nome), lungo = r.reduce((a, b) => (a.length > b.length ? a : b));
  const s = Math.min(adatta(x, lungo, "italic 600 $ " + SERIF, 132, 400), 210 / r.length);
  x.font = `italic 600 ${s}px ${SERIF}`;
  const y0 = (r.length > 1 ? 172 : 222) - ((r.length - 1) * s) / 2 + s * 0.3;
  r.forEach((t, i) => x.fillText(t, W / 2, y0 + i * s * 0.95));
  x.fillRect(W / 2 - 34, 282, 68, 2);
  x.font = `400 28px ${SANS}`;
  x.fillText([misura(d.formato), gradi(d.gradi)].filter(Boolean).join(" · "), W / 2, 330);
  // il retro (si vede quando la bottiglia gira): colore, gusto, abbinamento
  const note = ([["Colore", d.colore], ["Gusto", d.gusto], ["Prova con", d.con]] as Array<[string, string | undefined]>).filter((n) => n[1]);
  x.textAlign = "left";
  [0, W].forEach((cx) => {
    note.forEach((n, i) => {
      x.font = `600 22px ${SANS}`; x.globalAlpha = 0.7; x.fillText(n[0], cx - 190, 110 + i * 82);
      x.font = `400 25px ${SANS}`; x.globalAlpha = 1; x.fillText(String(n[1]).slice(0, 34), cx - 190, 142 + i * 82);
    });
  });
  return c;
}

function collarino(d: Voce3D) {
  const W = 512, H = 112, [c, x] = tela(W, H);
  x.fillStyle = d.etichetta || "#F1E4C3"; x.fillRect(0, 0, W, H);
  x.fillStyle = d.scritta || "#1C1A17"; x.fillRect(0, 10, W, 3); x.fillRect(0, H - 13, W, 3);
  x.textAlign = "center"; x.font = `italic 600 46px ${SERIF}`;
  scrivi(x, W, d.marca || d.nome, W / 2, 72);
  return c;
}

function etichettaFascia(d: Voce3D) {
  const W = 1024, H = 192, [c, x] = tela(W, H);
  const ink = d.scritta || "#fff";
  x.fillStyle = d.etichetta || "#C8202C"; x.fillRect(0, 0, W, H);
  x.fillStyle = ink; x.textAlign = "center";
  const s = adatta(x, d.nome, "italic 600 $ " + SERIF, 112, 440);
  x.font = `italic 600 ${s}px ${SERIF}`;
  scrivi(x, W, d.nome, W / 2, H / 2 + s * 0.33);
  x.font = `600 26px ${SANS}`;
  scrivi(x, W, misura(d.formato), 0, H / 2 + 9);
  return c;
}

/* ---------- Modelli ---------- */
type Punto = [number, number];
// solido di rotazione; la V delle UV segue l'altezza (non l'indice del punto): la condensa resta della stessa misura
function tornio(punti: Punto[], mat: THREE.Material, seg = 72) {
  const g = new THREE.LatheGeometry(punti.map((p) => new THREE.Vector2(p[0], p[1])), seg);
  const pos = g.attributes.position, uv = g.attributes.uv, y0 = Math.min(...punti.map((p) => p[1])), y1 = Math.max(...punti.map((p) => p[1]));
  for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) - y0) / (y1 - y0 || 1));
  return new THREE.Mesh(g, mat);
}

function lattina(trama: THREE.Texture, snella = false) {
  if (snella) return lattinaSnella(trama);
  const g = new THREE.Group();
  const R = 0.33, y0 = 0.1, alto = 0.94;
  const allu = new THREE.MeshStandardMaterial({ color: 0xd6d9dd, metalness: 1, roughness: 0.24, side: THREE.DoubleSide });
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(R, R, alto, 96, 1, true),
    new THREE.MeshPhysicalMaterial({ map: trama, metalness: 0.62, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }));
  corpo.position.y = y0 + alto / 2;
  g.add(corpo);
  g.add(tornio([[0, 0.03], [0.18, 0.004], [0.25, 0], [0.3, 0.025], [0.325, 0.06], [R, y0]], allu));
  g.add(tornio([[R, y0 + alto], [0.318, 1.075], [0.29, 1.118], [0.272, 1.138], [0.278, 1.15], [0.27, 1.156], [0.255, 1.15], [0.25, 1.135]], allu));
  const coperchio = new THREE.Mesh(new THREE.CircleGeometry(0.252, 64), allu);
  coperchio.rotation.x = -Math.PI / 2; coperchio.position.y = 1.134; g.add(coperchio);
  const linguetta = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.16), allu);
  linguetta.position.set(0, 1.142, 0.06); g.add(linguetta);
  g.userData.alto = 1.156;
  return g;
}

// lattina "slim" da 33 cl (come quella fotografata): 5,8 cm di diametro, 14,6 cm di altezza, collo corto
function lattinaSnella(trama: THREE.Texture) {
  const g = new THREE.Group();
  const R = 0.29, y0 = 0.08, alto = 1.23;
  const allu = new THREE.MeshStandardMaterial({ color: 0xd6d9dd, metalness: 1, roughness: 0.22, side: THREE.DoubleSide });
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(R, R, alto, 96, 1, true),
    new THREE.MeshPhysicalMaterial({ map: trama, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 }));
  corpo.position.y = y0 + alto / 2;
  g.add(corpo);
  g.add(tornio([[0, 0.028], [0.15, 0.004], [0.215, 0], [0.262, 0.018], [0.282, 0.045], [R, y0]], allu));
  const t = y0 + alto;
  g.add(tornio([[R, t], [0.284, t + 0.035], [0.27, t + 0.075], [0.258, t + 0.1], [0.264, t + 0.112], [0.256, t + 0.118], [0.242, t + 0.112], [0.238, t + 0.098]], allu));
  const coperchio = new THREE.Mesh(new THREE.CircleGeometry(0.24, 64), allu);
  coperchio.rotation.x = -Math.PI / 2; coperchio.position.y = t + 0.097; g.add(coperchio);
  const linguetta = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.011, 0.15), allu);
  linguetta.position.set(0, t + 0.104, 0.055); g.add(linguetta);
  g.userData.alto = t + 0.118;
  return g;
}

function vetroMat(colore: string, chiaro: boolean) {
  // vetro colorato: scuro e lucido (si vede la birra solo un poco); plastica: quasi invisibile
  return new THREE.MeshPhysicalMaterial({
    color: chiaro ? new THREE.Color(colore) : new THREE.Color(colore).multiplyScalar(0.55), metalness: 0, roughness: 0.03,
    transparent: true, opacity: chiaro ? 0.2 : 0.84, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: chiaro ? 1.8 : 1.35,
    depthWrite: false, side: THREE.FrontSide
  });
}
function liquidoMat(colore: string, scuro: boolean) {
  return new THREE.MeshPhysicalMaterial({ color: colore, roughness: 0.12, metalness: 0, transparent: true,
    opacity: scuro ? 0.97 : 0.92, emissive: new THREE.Color(colore).multiplyScalar(scuro ? 0.02 : 0.1), clearcoat: 0.5, depthWrite: false });
}
// il liquido: lo stesso profilo, un po' più stretto, fino al livello
function profiloLiquido(punti: Punto[], livello: number): Punto[] {
  const dentro = punti.filter((p) => p[1] < livello).map((p): Punto => [p[0] * 0.92, Math.max(0.025, p[1])]);
  const ultimo = dentro[dentro.length - 1];
  return ([[0, 0.025]] as Punto[]).concat(dentro, [[ultimo[0], livello], [0, livello]]);
}

function birra(d: Voce3D, trame: { corpo: THREE.Texture; collo: THREE.Texture }) {
  const g = new THREE.Group();
  const P: Punto[] = [[0, 0], [0.3, 0], [0.345, 0.02], [0.355, 0.07], [0.355, 1.38], [0.35, 1.45], [0.322, 1.56], [0.255, 1.7], [0.185, 1.82],
    [0.142, 1.92], [0.13, 2.05], [0.126, 2.3], [0.132, 2.34], [0.142, 2.36], [0.142, 2.42], [0.126, 2.44]];
  const liq = tornio(profiloLiquido(P, 2.02), liquidoMat(d.liquido || "#E0A53A", lum(d.liquido || "#E0A53A") < 90));
  liq.renderOrder = 1; g.add(liq);
  const vetro = tornio(P, vetroMat(d.vetro || "#4A2A10", false));
  vetro.renderOrder = 2; g.add(vetro);
  const et = new THREE.Mesh(new THREE.CylinderGeometry(0.359, 0.359, 0.84, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: trame.corpo, roughness: 0.62, metalness: 0 }));
  et.position.y = 0.44 + 0.42; g.add(et);
  const collo = new THREE.Mesh(new THREE.CylinderGeometry(0.1305, 0.1325, 0.16, 64, 1, true),
    new THREE.MeshStandardMaterial({ map: trame.collo, roughness: 0.55, metalness: 0 }));
  collo.position.y = 2.12; g.add(collo);
  const tappoMat = new THREE.MeshStandardMaterial({ color: d.tappo || "#C9A23A", metalness: 0.85, roughness: 0.3 });
  const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.156, 0.07, 21, 1), tappoMat);
  corona.position.y = 2.465; g.add(corona);
  g.userData.alto = 2.5;
  return g;
}

function bottiglia(d: Voce3D, trama: THREE.Texture) {
  const g = new THREE.Group();
  const P: Punto[] = [[0, 0.02], [0.2, 0], [0.33, 0.02], [0.39, 0.08], [0.4, 0.2], [0.4, 0.55], [0.372, 0.7], [0.352, 0.82], [0.372, 0.95], [0.4, 1.1],
    [0.4, 1.75], [0.382, 1.95], [0.3, 2.2], [0.205, 2.42], [0.152, 2.55], [0.146, 2.62], [0.175, 2.64], [0.175, 2.665], [0.146, 2.675], [0.146, 2.74]];
  const liq = tornio(profiloLiquido(P, 2.36), liquidoMat(d.liquido || "#2A160C", true));
  liq.renderOrder = 1; g.add(liq);
  const plastica = tornio(P, vetroMat(d.corpo || "#E6ECEE", true));
  plastica.renderOrder = 2; g.add(plastica);
  const et = new THREE.Mesh(new THREE.CylinderGeometry(0.404, 0.404, 0.46, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: trama, roughness: 0.4, metalness: 0.1 }));
  et.position.y = 1.2 + 0.23; g.add(et);
  const tappo = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.2, 48), new THREE.MeshStandardMaterial({ color: d.tappo || "#C8202C", roughness: 0.42 }));
  tappo.position.y = 2.82; g.add(tappo);
  g.userData.alto = 2.92;
  return g;
}

function trama(c: HTMLCanvasElement, renderer: THREE.WebGLRenderer) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.offset.x = 0.5;                    // il centro della tela davanti alla camera
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
// l'etichetta vera fotografata (foto3d), se c'è: sostituisce quella disegnata appena è caricata
function fotoSu(mesh: THREE.Object3D, src: string, renderer: THREE.WebGLRenderer) {
  const mat = (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
  new THREE.TextureLoader().load(src, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.offset.x = 0.5;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    mat.map?.dispose();
    mat.map = t; mat.needsUpdate = true;
  });
}

// altezza nell'arco (1 = circa 10 cm per le bottiglie): le birre come quelle vere, 25 cm la Zötler da mezzo litro,
// 23 le bottigliette da 33 cl (Heineken, Corona), 28 la San Miguel da un litro
const altezzaBirra = (f = "") => (/15\s*cl/i.test(f) ? 1.8 : /33\s*cl/i.test(f) ? 2.3 : /litro/i.test(f) ? 2.8 : 2.5);
const altezzaDi = (d: Voce3D) => (d.forma === "lattina" ? (d.snella ? 2.12 : 1.72) : d.forma === "bottiglia" ? 2.5 : altezzaBirra(d.formato));   // senza forma = birra

// libera geometrie, materiali e TUTTE le loro trame (i GLB hanno anche normalMap, roughnessMap...)
function libera(radice: THREE.Object3D) {
  radice.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => {
      Object.values(mat).forEach((v) => { if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose(); });
      mat.dispose();
    });
  });
}

// ritocchi dei materiali dei GLB fatti in Blender, riconosciuti dal nome (blender/scripts/bottiglia.py):
// "plastica" (PET quasi nero e quasi trasparente): l'opacità sale dove la superficie riflette, così i riflessi e i bordi
//   lucidi si vedono pieni e il resto resta trasparente, senza il velo grigio di una plastica semitrasparente;
// "cola": dove la superficie gira di taglio la cola è sottile e la luce che passa la fa ambrata (controluce).
function ritocca(mat: THREE.MeshStandardMaterial) {
  if (mat.name === "plastica") {
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>",
        "#include <opaque_fragment>\n gl_FragColor.a = clamp(diffuseColor.a + dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)) * 1.4, 0.0, 0.95);");
    };
    mat.customProgramCacheKey = () => "plastica";
    mat.needsUpdate = true;
  } else if (mat.name === "cola") {
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n float taglio = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 4.0);\n totalEmissiveRadiance += vec3(0.30, 0.065, 0.010) * taglio;");
    };
    mat.customProgramCacheKey = () => "cola";
    mat.needsUpdate = true;
  } else if (mat.name === "vetro") {
    // birre (blender/scripts/birra.py): vetro colorato o chiaro, come la plastica: i riflessi lo fanno pieno,
    // il resto lascia vedere la birra
    mat.envMapIntensity = 1.4;
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>",
        "#include <opaque_fragment>\n gl_FragColor.a = clamp(diffuseColor.a + dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)) * 1.2, 0.0, 0.97);");
    };
    mat.customProgramCacheKey = () => "vetro";
    mat.needsUpdate = true;
  } else if (mat.name === "birra") {
    // la birra (opaca, colori nei vertici): ai bordi, dove è sottile, la luce che passa la accende del suo colore
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n float taglio = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);\n totalEmissiveRadiance += diffuseColor.rgb * taglio * 0.7;");
    };
    mat.customProgramCacheKey = () => "birra";
    mat.needsUpdate = true;
  }
}

// i modelli veri (glb), uno alla volta nell'ordine dell'arco: ognuno sostituisce il suo disegno appena è pronto
// una pausa tra un pezzo di lavoro e l'altro: la pagina resta libera di scorrere (niente blocchi lunghi)
const respira = () => new Promise<void>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 150 }) : setTimeout(r, 16)));

// i modelli veri: si scaricano tutti insieme e si montano uno alla volta, con una pausa tra l'uno e l'altro.
// Restituisce le voci il cui modello non è arrivato (per loro si disegna il modello di ripiego)
async function modelliVeri(pezzi: { d: Voce3D; perno: THREE.Group }[], finito: () => boolean, condensa?: THREE.Texture,
  prepara?: (o: THREE.Object3D) => void) {
  const conGlb = pezzi.filter((p) => p.d.glb);
  const mancano: typeof pezzi = [];
  if (!conGlb.length) return mancano;
  let carica: (u: string) => Promise<THREE.Group>;
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/libs/meshopt_decoder.module.js")]);
    MeshoptDecoder.useWorkers?.(2);                 // la decompressione in due worker, fuori dalla pagina
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    // i file si scaricano con priorità bassa: sul telefono con rete lenta passano prima le foto e i testi della pagina
    // (prima partivano tutti insieme, 2,3 MB, e rallentavano il resto del Menu)
    const base = location.href;
    carica = (u) => fetch(new URL(u, base).href, { priority: "low" } as RequestInit)
      .then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return r.arrayBuffer(); })
      .then((b) => loader.parseAsync(b, new URL("./", new URL(u, base)).href))
      .then((g) => g.scene);
  } catch { return conGlb; }
  const arrivi = conGlb.map((p) => carica(p.d.glb!).catch((e) => { console.warn("Modello 3D non caricato, resta il disegno:", p.d.glb, e); return null; }));
  for (let k = 0; k < conGlb.length; k++) {
    const { d, perno } = conGlb[k];
    const m = await arrivi[k];
    if (finito()) { if (m) libera(m); continue; }
    if (!m) { mancano.push(conGlb[k]); continue; }
    await respira();
    try {
      const box = new THREE.Box3().setFromObject(m), dim = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      m.position.set(-c.x, -box.min.y, -c.z);                     // centrato, con la base a terra
      const giro = new THREE.Group(); giro.add(m); giro.rotation.y = THREE.MathUtils.degToRad(d.glbGira || 0);
      const meta = altezzaDi(d), w = new THREE.Group();
      w.add(giro); w.scale.setScalar(meta / (dim.y || 1)); w.position.y = -meta / 2;
      m.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { x.renderOrder = 2; ritocca(x.material as THREE.MeshStandardMaterial); } });
      if (condensa) perno.userData.gocce = rugiada(m, condensa, dim.y, (mat) => mat.name === "etichetta", true);
      const vecchio = perno.children[0];
      if (vecchio) { perno.remove(vecchio); libera(vecchio); }
      perno.add(w);
      prepara?.(w);
    } catch (e) {
      console.warn("Modello 3D non montato, resta il disegno:", d.glb, e);
      mancano.push(conGlb[k]);
    }
  }
  return mancano;
}

function modello(d: Voce3D, renderer: THREE.WebGLRenderer) {
  let g: THREE.Group;
  if (d.forma === "lattina") {
    g = lattina(trama(etichettaLattina(d), renderer), d.snella);
    if (d.foto3d) fotoSu(g.children[0], d.foto3d, renderer);
  } else if (d.forma === "bottiglia") {
    g = bottiglia(d, trama(etichettaFascia(d), renderer));
    if (d.foto3d) fotoSu(g.children[2], d.foto3d, renderer);
  } else {
    g = birra(d, { corpo: trama(etichettaBirra(d), renderer), collo: trama(collarino(d), renderer) });
    if (d.foto3d) fotoSu(g.children[2], d.foto3d, renderer);
  }
  // alte come in altezzaDi (le lattine un po' meno, le birre come quelle vere), con il perno a metà altezza
  const meta = altezzaDi(d);
  g.scale.setScalar(meta / g.userData.alto);
  g.position.y = -meta / 2;
  return g;
}

// anello di luce sotto la voce davanti: un alone morbido disegnato su tela
function alone() {
  const [c, x] = tela(256, 256);
  const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/* ---------- Luce da studio e condensa ---------- */
// l'ambiente che si riflette su metallo e vetro: uno studio buio con pannelli di luce (due strisce alte ai lati,
// un softbox sopra, un controluce dietro, un riflesso caldo dal basso) → fasce lucide nette come nelle foto di prodotto
function studio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x1a1714);           // non nero pieno: i metalli piatti (coperchi) restano grigi
  const geo = new THREE.PlaneGeometry(1, 1);
  const pannello = (w: number, h: number, colore: number, forza: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(colore).multiplyScalar(forza), side: THREE.DoubleSide }));
    m.scale.set(w, h, 1); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  pannello(1.1, 9, 0xffffff, 7, [-4.2, 0.6, 2.8]);     // striscia a sinistra, davanti
  pannello(0.8, 9, 0xffffff, 4.5, [4.6, 0.4, 1.6]);    // striscia a destra
  pannello(8, 8, 0xfff3e6, 2.4, [0, 6.5, 0.5]);        // softbox grande sopra
  pannello(2.4, 9, 0xffffff, 2.6, [1.5, 0.5, -5.5]);   // controluce
  pannello(12, 1.6, 0xffa860, 0.7, [0, -3.2, 3.5]);    // riflesso caldo dal basso (il fuoco del forno)
  return { s, geo };
}

// condensa: gocce grandi e piccole, qualcuna che cola, su una trama che si ripete senza cuciture (mappa delle normali)
function trama_condensa() {
  const N = 512, alt = new Float32Array(N * N);
  let seme = 7;
  const r01 = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const goccia = (cx: number, cy: number, rx: number, ry: number, h: number) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
      if (d >= 1) continue;
      const i = (((y % N) + N) % N) * N + (((x % N) + N) % N);
      alt[i] = Math.max(alt[i], Math.sqrt(1 - d) * h);
    }
  };
  // misure: una trama copre ~6 cm di lattina → 8 px per mm. Velo fine fitto, poche gocce medie, qualcuna che cola
  for (let k = 0; k < 1100; k++) { const r = 1.2 + r01() * 1.6; goccia(r01() * N, r01() * N, r, r, r * 0.3); }  // velo fine
  for (let k = 0; k < 38; k++) { const r = 4.5 + r01() * 6.5; goccia(r01() * N, r01() * N, r, r * (1 + r01() * 0.35), r * 0.32); }
  for (let k = 0; k < 4; k++) {                                                                               // gocce che colano
    const x = r01() * N, y = r01() * N, r = 7 + r01() * 3, lungo = 50 + r01() * 90;
    for (let t = 0; t < lungo; t += 2) goccia(x + Math.sin(t * 0.05) * 1.5, y - t, r * (0.3 + 0.15 * (1 - t / lungo)), r * 0.5, r * 0.22);
    goccia(x, y, r, r * 1.2, r * 0.35);
  }
  const [c, ctx] = tela(N, N), img = ctx.createImageData(N, N);
  const A = (x: number, y: number) => alt[(((y % N) + N) % N) * N + (((x % N) + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (A(x - 1, y) - A(x + 1, y)) * 0.55, ny = (A(x, y + 1) - A(x, y - 1)) * 0.55;
    const l = Math.hypot(nx, ny, 1), p = (y * N + x) * 4;
    img.data[p] = (nx / l * 0.5 + 0.5) * 255; img.data[p + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[p + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// mette la condensa sui corpi (non su tappi, linguette, liquidi): ripetuta in proporzione, gocce della stessa misura ovunque
// Restituisce i materiali toccati: la scena attenua le gocce sulle voci lontane (piccole a schermo diventano rumore).
// gltf: le UV dei GLB hanno la V all'ingiù (convenzione glTF) → la trama non va capovolta, o le gocce "risalgono".
function rugiada(radice: THREE.Object3D, base: THREE.Texture, alto: number, solo?: (m: THREE.Material) => boolean, gltf = false) {
  const lato = alto * 0.42;                       // una trama copre ~0,42 dell'altezza della voce
  const toccati: THREE.MeshPhysicalMaterial[] = [];
  radice.updateMatrixWorld(true);
  const sr = radice.getWorldScale(new THREE.Vector3()), sm = new THREE.Vector3();
  radice.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.renderOrder === 1 || !m.geometry.attributes.uv) return;
    const mat = m.material as THREE.MeshPhysicalMaterial;
    if (!(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial || (solo && !solo(mat))) return;
    m.geometry.computeBoundingBox();
    // misure nello spazio della voce: i GLB compressi (quantizzati) hanno la scala sui nodi, non nella geometria
    m.getWorldScale(sm).divide(sr);
    const b = m.geometry.boundingBox!, h = (b.max.y - b.min.y) * sm.y, r = Math.max(b.max.x * sm.x, b.max.z * sm.z);
    if (h < alto * 0.15) return;   // la fascia della bottiglia da 1 L è il 22% dell'altezza
    const t = base.clone();
    if (gltf) t.flipY = false;
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, Math.round((2 * Math.PI * r) / lato)), Math.max(1, Math.round(h / lato)));
    mat.normalMap = t; mat.normalScale.set(1.2, 1.2);
    if (mat.isMeshPhysicalMaterial && mat.clearcoat > 0) { mat.clearcoatNormalMap = t; mat.clearcoatNormalScale.set(1.5, 1.5); }
    mat.needsUpdate = true;
    toccati.push(mat);
  });
  return toccati;
}
// quanto si vedono le gocce: piene davanti, leggere sulle voci lontane
function gocce(mats: THREE.MeshPhysicalMaterial[] | undefined, quanto: number) {
  mats?.forEach((m) => { m.normalScale.setScalar(0.8 * quanto); if (m.clearcoatNormalMap) m.clearcoatNormalScale.setScalar(1.1 * quanto); });
}

/* ---------- La scena ---------- */
export async function avvia(box: HTMLElement, voci: Voce3D[], opz: Opzioni = {}): Promise<Comandi | null> {
  const tela3d = box.querySelector("canvas");
  if (!tela3d || !voci.length) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: tela3d, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch { return null; }
  const tocco = matchMedia("(pointer: coarse)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tocco ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  await Promise.all(["italic 600 100px Fraunces", "600 30px Archivo", "400 30px Archivo"].map((f) => document.fonts.load(f).catch(() => null)));
  await respira();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = studio();
  const envTex = pmrem.fromScene(ambiente.s, 0.02).texture;
  libera(ambiente.s); ambiente.geo.dispose();
  scene.environment = envTex;
  pmrem.dispose();
  await respira();
  const condensa = trama_condensa();
  await respira();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);

  // luce principale bianca, due controluce del colore della voce davanti
  const chiave = new THREE.DirectionalLight(0xffffff, 1.6); chiave.position.set(3, 5, 6); scene.add(chiave);
  const contro1 = new THREE.PointLight(0xffffff, 40, 0, 2); contro1.position.set(-3.2, 1.5, -2.2); scene.add(contro1);
  const contro2 = new THREE.PointLight(0xffffff, 40, 0, 2); contro2.position.set(3.2, -0.5, -2.2); scene.add(contro2);

  const disco = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: alone(), transparent: true, opacity: 0.6, depthWrite: false }));
  disco.rotation.x = -Math.PI / 2; scene.add(disco);
  const anello = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.66, 96), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  anello.rotation.x = -Math.PI / 2; scene.add(anello);

  // il modello disegnato (con le etichette dipinte su tela) solo per chi non ha il modello vero: prima si
  // disegnavano tutti e poi si buttavano all'arrivo dei glb. Era il lavoro che fermava la pagina per qualche
  // istante, e la voce cambiava aspetto sotto gli occhi (la Corona disegnata, poi quella vera)
  const disegna = (d: Voce3D, perno: THREE.Group) => {
    const m = modello(d, renderer);
    perno.userData.gocce = rugiada(m, condensa, m.userData.alto);
    perno.add(m);
    return m;
  };
  const pezzi = voci.map((d, i) => {
    const perno = new THREE.Group();
    scene.add(perno);
    return { d, perno, fase: i * 1.7, piega: (caso(i + 5) - 0.5) * 0.9, piegaX: (caso(i + 9) - 0.5) * 0.5, giro: 0 };
  });
  for (const p of pezzi) if (!p.d.glb) { await respira(); disegna(p.d, p.perno); }
  const n = pezzi.length;
  const tinta = new THREE.Color(tintaDi(voci[0])), tintaMeta = tinta.clone();
  const bianco = new THREE.Color(0xffffff);

  /* stato */
  let pos = 0, meta = 0, attiva = -1, vicino = false, zoom = 0;
  // altezza della voce davanti (davanti è grande 1,12): avvicinata, la camera si ferma dove la voce entra tutta
  let altaDavanti = altezzaDi(voci[0]) * 1.12, altaMeta = altaDavanti;
  let largo = 1, alto = 1, stretto = true;
  // "riduci movimento": tutto resta, ma il galleggiamento è più piccolo
  const ondeggia = opz.ridotto ? 0.55 : 1;
  const giraPiano = opz.ridotto ? 0.6 : 0.42;     // giro della voce davanti, rad/s prima di "ondeggia" (resta anche ridotto)
  const indice = (p: number) => ((Math.round(p) % n) + n) % n;

  function misuraBox() {
    // clientWidth/Height: le misure vere, senza le trasformazioni (entrata, scala) del contenitore
    largo = Math.max(1, box.clientWidth); alto = Math.max(1, box.clientHeight);
    stretto = largo / alto < 1.1;
    renderer.setSize(largo, alto, false);
    camera.aspect = largo / alto;
    camera.updateProjectionMatrix();
    sveglia();
  }

  function aggiorna(t: number, dt: number) {
    pos += (meta - pos) * (1 - Math.exp(-dt * 7.5));
    if (Math.abs(meta - pos) < 0.0005) pos = meta;
    zoom += ((vicino ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 5));
    const passo = stretto ? 1.32 : 1.5;
    pezzi.forEach((p, i) => {
      let k = i - pos;
      k = ((k % n) + n * 1.5) % n - n / 2;           // distanza sull'anello: da -n/2 a n/2
      const a = Math.abs(k), dentro = Math.min(1, a);
      // quanto la voce è "di lato" (0 davanti, 1 di fianco), senza gradini: con la voce avvicinata, passando alla
      // successiva distanza e grandezza saltavano di colpo a metà strada (a = 0,5) e si vedeva uno scatto
      const lato = a <= 0.15 ? 0 : a >= 0.85 ? 1 : ((a - 0.15) / 0.7) ** 2 * (3 - 2 * ((a - 0.15) / 0.7));
      const x = Math.sign(k) * (a < 1 ? a : 1 + (a - 1) * 0.8) * passo;
      const z = -Math.pow(a, 1.2) * 1.05 - lato * zoom * 3.5;
      const y = Math.sin(t * 1.1 + p.fase) * 0.07 * ondeggia + dentro * 0.12 - a * 0.04;
      p.perno.position.set(x, y, z);
      // inclinate come cadute sull'arco; davanti dritta
      p.perno.rotation.z = p.piega * dentro + Math.sin(t * 0.7 + p.fase) * 0.03 * ondeggia;
      p.perno.rotation.x = p.piegaX * dentro;
      // davanti gira piano su se stessa (più svelta se avvicinata); le altre tornano dritte e guardano il centro
      if (a < 0.5) p.giro += dt * (giraPiano + zoom * 0.4) * ondeggia;
      else { const giusto = Math.round(p.giro / (Math.PI * 2)) * Math.PI * 2; p.giro += (giusto - p.giro) * (1 - Math.exp(-dt * 3)); }
      p.perno.rotation.y = p.giro + Math.sin(t * 0.55 + p.fase) * 0.4 * ondeggia * (1 - zoom) * Math.min(1, a * 2) + k * 0.55;
      const s = (1 - Math.min(a, 3) * 0.11) * (1 + (1 - dentro) * 0.12) * (a > 3.2 ? Math.max(0, 1 - (a - 3.2) * 2) : 1);
      p.perno.scale.setScalar(Math.max(0.001, s * (1 - lato * zoom * 0.35)));
      p.perno.visible = s > 0.01;
      gocce(p.perno.userData.gocce, 1 - 0.75 * Math.min(1, a));
    });
    // camera: dall'alto (si vedono coperchi e tappi); avvicinata, scende verso l'etichetta ma non più vicino di
    // quanto serve a vedere tutta la voce, tappo compreso: prima si avvicinava sempre allo stesso modo e le birre
    // più alte (la San Miguel da 1 L, le Zötler da mezzo litro) uscivano in alto dal riquadro, sul computer tagliate
    altaDavanti += (altaMeta - altaDavanti) * (1 - Math.exp(-dt * 6));
    const lontano = stretto ? 10.6 : 9.4;
    const tutta = (altaDavanti * 0.5 * 1.3) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));   // la voce occupa ~3/4 dell'altezza
    const vicinoD = Math.max(lontano * (stretto ? 0.7 : 0.6), tutta);
    camera.position.set(0, 2.5 - zoom * 2.05, lontano + (vicinoD - lontano) * zoom);
    camera.lookAt(0, -0.3 + zoom * 0.45, 0);
    // luce e anello del colore della voce davanti
    tinta.lerp(tintaMeta, 1 - Math.exp(-dt * 4));
    contro1.color.copy(tinta); contro2.color.copy(tinta);
    disco.material.color.copy(tinta); anello.material.color.copy(tinta).lerp(bianco, 0.35);
    const sotto = -1.42 - (stretto ? 0 : 0.02);
    disco.position.set(0, sotto - 0.02, 0); anello.position.set(0, sotto, 0);
    const respiro = 1 + Math.sin(t * 1.6) * 0.03 * ondeggia;
    anello.scale.setScalar(respiro * (1 - zoom * 0.2)); disco.scale.setScalar(respiro);
    anello.material.opacity = 0.85 * (1 - zoom * 0.7); disco.material.opacity = 0.6 * (1 - zoom * 0.5);

    const i = indice(pos);
    if (i !== attiva) {
      attiva = i;
      tintaMeta.set(tintaDi(voci[i]));
      altaMeta = altezzaDi(voci[i]) * 1.12;
      opz.cambia?.(i, voci[i], tintaDi(voci[i]));
    }
  }

  /* ciclo: solo a schermo e con la scheda del browser in vista */
  let vivo = false, visibile = false, finito = false, ultimo = 0;
  let trascina: { x: number; y: number; m: number; mosso: boolean; id: number } | null = null;
  /* risoluzione dinamica: se la mediana di 30 fotogrammi supera 24 ms (telefono che non regge), meno pixel,
     a passi di 0,25 fino a 1. Non risale, così non oscilla */
  let tempi: number[] = [];
  const controlla = (passo: number) => {
    if (passo > 0 && passo < 250) tempi.push(passo);
    if (tempi.length < 30) return;
    const m = tempi.sort((a, b) => a - b)[15];
    tempi = [];
    const pr = renderer.getPixelRatio();
    if (m > 24 && pr > 1) {
      renderer.setPixelRatio(Math.max(1, pr - 0.25));
      renderer.setSize(largo, alto, false);
    }
  };
  function ciclo(now: number) {
    if (!vivo || finito) return;
    controlla(now - ultimo);
    const dt = Math.min(0.05, (now - ultimo) / 1000 || 0.016);
    ultimo = now;
    aggiorna(now / 1000, dt);
    renderer.render(scene, camera);
    if (!visibile || document.hidden) { vivo = false; return; }
    requestAnimationFrame(ciclo);
  }
  function sveglia() {
    if (finito || vivo || !visibile || document.hidden) return;
    vivo = true; ultimo = performance.now();
    requestAnimationFrame(ciclo);
  }
  const ac = new AbortController();
  const { signal } = ac;
  const io = new IntersectionObserver((v) => { visibile = v.some((x) => x.isIntersecting); sveglia(); }, { rootMargin: "100px 0px" });
  io.observe(box);
  document.addEventListener("visibilitychange", sveglia, { signal });
  const ro = new ResizeObserver(misuraBox);
  ro.observe(box);

  /* comandi */
  const vai = (k: number) => { vicino = false; meta = Math.round(meta) + k; sveglia(); };
  const vaiA = (i: number) => { vicino = false; const ora = indice(meta); let d = i - ora; if (d > n / 2) d -= n; if (d < -n / 2) d += n; meta = Math.round(meta) + d; sveglia(); };
  tela3d.addEventListener("pointerdown", (e) => {
    trascina = { x: e.clientX, y: e.clientY, m: meta, mosso: false, id: e.pointerId };
    sveglia();
  }, { signal });
  tela3d.addEventListener("pointermove", (e) => {
    if (!trascina || e.pointerId !== trascina.id) return;
    const dx = e.clientX - trascina.x, dy = e.clientY - trascina.y;
    if (!trascina.mosso && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      trascina.mosso = true; vicino = false;
      try { tela3d.setPointerCapture(e.pointerId); } catch { /* niente */ }
    }
    if (trascina.mosso) meta = trascina.m - dx / (largo * (stretto ? 0.4 : 0.16));
  }, { signal });
  const lascia = (e: PointerEvent) => {
    if (!trascina) return;
    const t = trascina; trascina = null;
    if (t.mosso) { meta = Math.round(meta); sveglia(); return; }
    if (e.type !== "pointerup") return;
    // tocco: al centro avvicina / allontana, ai lati passa alla voce di fianco
    const r = tela3d.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (Math.abs(x - 0.5) < (stretto ? 0.22 : 0.1)) { vicino = !vicino; sveglia(); }
    else vai(x < 0.5 ? -1 : 1);
    opz.tocco?.();
  };
  tela3d.addEventListener("pointerup", lascia, { signal });
  tela3d.addEventListener("pointercancel", lascia, { signal });

  // al cambio pagina (ClientRouter) si libera tutto: niente contesti WebGL orfani
  function ferma() {
    if (finito) return;
    finito = true; vivo = false;
    io.disconnect(); ro.disconnect(); ac.abort();
    libera(scene);
    envTex.dispose(); condensa.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  // ogni modello va subito sulla scheda grafica (trame e shader): altrimenti ci andava la prima volta che entrava
  // nell'inquadratura, cioè mentre l'arco girava verso di lui, e quel fotogramma lungo si vedeva come uno scatto
  const prepara = (o: THREE.Object3D) => {
    o.traverse((x) => {
      const mesh = x as THREE.Mesh; if (!mesh.isMesh) return;
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) =>
        Object.values(m).forEach((v) => { if ((v as THREE.Texture)?.isTexture) renderer.initTexture(v as THREE.Texture); }));
    });
    renderer.compileAsync(o, camera, scene).catch(() => {});
  };
  pezzi.forEach((p) => { if (!p.d.glb) prepara(p.perno); });
  // la scena si mostra solo con i modelli veri già al loro posto; per quelli che non arrivano, il disegno
  const mancano = await modelliVeri(pezzi, () => finito, condensa, prepara);
  for (const p of mancano) { await respira(); if (finito) break; prepara(disegna(p.d, p.perno)); }
  misuraBox();
  aggiorna(0, 0.016);
  renderer.render(scene, camera);
  return { vai, vaiA, vicino: (si: boolean) => { vicino = si; sveglia(); }, ferma };
}
