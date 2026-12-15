/* Regia dei tre momenti 3D della Home (come js/home.js e js/main.js del sito attuale):
   - avvio pigro: three e pizza3d.js si caricano (import dinamico) solo quando una scena si avvicina allo schermo,
     e solo se c'è WebGL; altrimenti resta la foto di riserva (.senza-3d);
   - "Strato per strato": il progresso dello scorrimento va a scena.posa(t), la sezione resta ferma (sticky);
   - "Come si ordina": la scatola si apre quando è tutta a schermo, si richiude quando esce, un tocco la apre o chiude;
     i passi si accendono con lo scorrimento;
   - "Tre misure": i bottoni dei formati cambiano pannello, metro e pizza sul tagliere.
   Tutto gira dentro scena("home") (gsap.context): i ScrollTrigger si chiudono da soli, il resto con il segnale. */
import { gsap, ScrollTrigger, dur, ridotto } from "../movimento";

type Scena = HTMLElement & { scena?: { posa?: (t: number) => void; imposta?: (id: string) => void } };
interface Modulo { configura: (d: unknown) => void; avvia: (el: HTMLElement) => Promise<void>; ferma: () => void }

let modulo: Promise<Modulo> | null = null;
const carica = () => (modulo ||= import("./pizza3d.js").then((m) => {
  const dati = document.getElementById("dati-3d");
  (m as Modulo).configura(dati ? JSON.parse(dati.textContent || "{}") : {});
  return m as Modulo;
}));

let conWebgl: boolean | null = null;
function webgl() {
  if (conWebgl !== null) return conWebgl;
  try {
    const c = document.createElement("canvas");
    const g = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    conWebgl = !!g;
    g?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { conWebgl = false; }
  return conWebgl;
}
// senza 3D la sezione cambia altezza (niente fermo): le posizioni degli altri ScrollTrigger si ricalcolano
const senza = (el: HTMLElement) => { el.classList.add("senza-3d"); ScrollTrigger.refresh(); };
const tra01 = (x: number) => Math.min(1, Math.max(0, +x || 0));

/* avvio pigro di tutte le scene [data-scena]: si preparano un po' prima di arrivare a schermo */
export function avvia3d(segnale: AbortSignal) {
  const scene = [...document.querySelectorAll<HTMLElement>("[data-scena]")];
  if (!scene.length) return;
  if (!webgl()) { scene.forEach((el) => el.classList.add("senza-3d")); return; }
  scene.forEach((el) => el.classList.add("in-arrivo"));
  const parti = (el: HTMLElement) => carica()
    .then((m) => (segnale.aborted ? undefined : m.avvia(el)))
    .then(() => { if (!segnale.aborted && !el.classList.contains("pronta")) senza(el); })
    .catch(() => { if (!segnale.aborted) senza(el); });
  const io = new IntersectionObserver((voci) => voci.forEach((v) => {
    if (!v.isIntersecting) return;
    io.unobserve(v.target);
    parti(v.target as HTMLElement);
  }), { rootMargin: "120% 0px 120% 0px" });
  scene.forEach((el) => io.observe(el));
  segnale.addEventListener("abort", () => { io.disconnect(); modulo?.then((m) => m.ferma()); });
}

/* Strato per strato: con uno schermo alto la sezione resta ferma e il progresso va dall'alto al fondo della sezione;
   con uno schermo basso (telefono in orizzontale) niente fermo: si apre mentre la scena sale dal 95% al 15%. */
export function strati() {
  const sez = document.querySelector<HTMLElement>(".strati");
  const el = sez?.querySelector<Scena>("[data-scena=strati]");
  if (!sez || !el) return;
  const pin = innerHeight >= 584;
  sez.classList.toggle("pin", pin);
  let tPrima = -1;
  const scrivi = (x: number) => {
    const t = tra01(x);
    if (t === tPrima) return;
    tPrima = t;
    el.dataset.progresso = String(t);
    sez.style.setProperty("--progresso", t.toFixed(4));
    el.scena?.posa?.(t);
  };
  const st = pin
    ? ScrollTrigger.create({ trigger: sez, start: "top top", end: "bottom bottom", onUpdate: (s) => scrivi(s.progress) })
    : ScrollTrigger.create({ trigger: el, start: "top 95%", end: "top 15%", onUpdate: (s) => scrivi(s.progress) });
  el.addEventListener("scena-pronta", () => { tPrima = -1; scrivi(st.progress); });
}

/* Come si ordina: la scatola e i passi */
export function scatola(segnale: AbortSignal) {
  const sez = document.querySelector<HTMLElement>("[data-passi]");
  const el = sez?.querySelector<Scena>("[data-scena=scatola]");
  if (!sez || !el) return;
  const passi = [...sez.querySelectorAll<HTMLElement>(".passo")];
  ScrollTrigger.create({ trigger: el, start: "top 90%", end: "top 30%", onUpdate: (s) => {
    const t = s.progress, k = t < 0.34 ? 0 : t < 0.7 ? 1 : 2;
    passi.forEach((p, i) => p.classList.toggle("attivo", t > 0.02 && i === k));
  } });

  let ora = 0, meta = 0, raf = 0, pronta = false, inVista = false, ultimoTocco = 0, attesa = 0;
  const durata = dur(1.8) * 1000;
  const facile = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const vai = (verso: number) => {
    meta = verso;
    el.setAttribute("aria-pressed", verso ? "true" : "false");
    el.classList.toggle("aperta", !!verso);
    cancelAnimationFrame(raf);
    if (!pronta) { ora = verso; return; }
    const da = ora, inizio = performance.now(), lungo = durata * Math.abs(verso - da);
    if (lungo < 16) { ora = verso; el.scena?.posa?.(ora); return; }
    const passo = (adesso: number) => {
      const k = Math.min(1, (adesso - inizio) / lungo);
      ora = da + (verso - da) * facile(k);
      el.scena?.posa?.(ora);
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
  };
  // "tutta a schermo": almeno l'85% visibile (o tutta l'altezza dello schermo, se la scena è più alta)
  const quotaVista = () => {
    const r = el.getBoundingClientRect();
    const visibile = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    return visibile / Math.max(1, Math.min(r.height, innerHeight));
  };
  const controlla = () => {
    const r = el.getBoundingClientRect();
    const fuori = r.bottom <= 0 || r.top >= innerHeight;
    // si apre se dopo un attimo è ancora (quasi) tutta a schermo: passandoci sopra veloci resta chiusa
    if (quotaVista() >= 0.85 && !inVista) {
      inVista = true;
      if (pronta && !meta) {
        clearTimeout(attesa);
        attesa = window.setTimeout(() => { if (inVista && !meta && quotaVista() >= 0.7) vai(1); else if (inVista) inVista = false; }, 250);
      }
    } else if (fuori && inVista) { inVista = false; vai(0); }
  };
  // il browser avvisa quando la quota visibile passa una soglia (ogni 5%): prima controlla() girava a ogni evento di
  // scorrimento e rileggeva la posizione della scena, un ricalcolo dell'impaginazione per passo sul telefono
  const soglie = new IntersectionObserver(() => controlla(), { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  soglie.observe(el);
  segnale.addEventListener("abort", () => soglie.disconnect());
  addEventListener("resize", controlla, { passive: true, signal: segnale });
  let giu: [number, number] | null = null;      // un trascinamento (per girarla) non conta come tocco
  el.addEventListener("pointerdown", (e) => { giu = [e.clientX, e.clientY]; }, { signal: segnale });
  el.addEventListener("pointerup", (e) => {
    if (!giu) return;
    const mosso = Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) > 10;
    giu = null;
    if (mosso || e.timeStamp - ultimoTocco < 350) return;
    ultimoTocco = e.timeStamp;
    vai(meta ? 0 : 1);
  }, { signal: segnale });
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vai(meta ? 0 : 1); }
  }, { signal: segnale });
  el.addEventListener("scena-pronta", () => {
    pronta = true;
    el.scena?.posa?.(0); ora = 0;
    inVista = false; controlla();                // se è già a schermo quando il 3D è pronto, si apre adesso
  }, { signal: segnale });
  segnale.addEventListener("abort", () => { cancelAnimationFrame(raf); clearTimeout(attesa); });
}

/* Tre misure: bottoni, pannelli, metro, numero dei centimetri e pizza sul tagliere */
export function formati(segnale: AbortSignal) {
  const box = document.querySelector<HTMLElement>("[data-formati]");
  if (!box) return;
  const el = box.querySelector<Scena>("[data-scena=formati]");
  const bottoni = [...box.querySelectorAll<HTMLButtonElement>("[data-formato-scelta]")];
  const pannelli = [...box.querySelectorAll<HTMLElement>("[data-formato-pannello]")];
  const tacche = [...box.querySelectorAll<HTMLElement>(".metro-tacca[data-id]")];
  const cm = box.querySelector<HTMLElement>("[data-cm]");
  const numero = { v: +(cm?.textContent || 0) };
  const imposta = (id: string, cmNuovo: number) => {
    bottoni.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.formatoScelta === id)));
    pannelli.forEach((p) => { p.hidden = p.dataset.formatoPannello !== id; });
    tacche.forEach((t) => t.toggleAttribute("data-attiva", t.dataset.id === id));
    if (cm) gsap.to(numero, { v: cmNuovo, duration: dur(0.7), ease: "power3.out", overwrite: true,
      onUpdate: () => { cm.textContent = String(Math.round(numero.v)); } });
    if (el) { el.dataset.formato = id; el.scena?.imposta?.(id); }
  };
  bottoni.forEach((b) => b.addEventListener("click", () => {
    const testo = b.querySelector(".cifre")?.textContent || "";
    imposta(b.dataset.formatoScelta || "", parseInt(testo, 10) || numero.v);
  }, { signal: segnale }));
  // il pannello entra con un leggero scorrimento anche con "riduci movimento" (più breve)
  gsap.from(box.querySelectorAll(".scheda"), { y: ridotto ? 12 : 24, autoAlpha: 0, duration: dur(0.9), ease: "expo.out", stagger: 0.07,
    scrollTrigger: { trigger: box.querySelector(".schede"), start: "top 90%", toggleActions: "play none none none" } });
}
