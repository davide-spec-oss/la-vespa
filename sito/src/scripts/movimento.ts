/* Movimento comune a tutte le pagine: scorrimento morbido (Lenis), GSAP + ScrollTrigger + SplitText,
   intestazione che si nasconde, barra "Chiama", indice, bottoni magnetici, stato di apertura, sipario.
   Con "riduci movimento" le animazioni restano (richiesta del cliente) ma più brevi e senza Lenis.
   Ogni pagina registra le sue scene con scena(): girano a ogni "astro:page-load" dentro un gsap.context
   che si chiude prima del cambio pagina (niente ScrollTrigger orfani). */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { statoApertura, dataIso, type OrariConFeste } from "../lib/orari";

gsap.registerPlugin(ScrollTrigger, SplitText);
export { gsap, ScrollTrigger, SplitText };

export const ridotto = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const telefono = () => matchMedia("(max-width: 899px)").matches;
export const dur = (s: number) => (ridotto ? s * 0.6 : s);

let lenis: Lenis | null = null;
export const scorri = (dove: string | HTMLElement | number) =>
  // senza Lenis (telefono, riduci movimento) lo scorrimento nativo del browser: morbido, tranne con "riduci movimento"
  lenis ? lenis.scrollTo(dove as never, { offset: -8 }) : (typeof dove === "number" ? scrollTo({ top: dove, behavior: ridotto ? "auto" : "smooth" })
    : (typeof dove === "string" ? document.querySelector(dove) : dove)?.scrollIntoView({ behavior: ridotto ? "auto" : "smooth" }));
/* cambiaAltezza(el, fn): un pezzo di pagina cambia altezza (per esempio Bibite e birre quando arrivano le bottiglie 3D).
   Se quel pezzo è già passato (sta sopra lo schermo, o ne occupa al più la metà alta), il contenuto sotto salirebbe o scenderebbe di colpo: lo scorrimento
   morbido (Lenis) tiene il numero e non il contenuto, e Safari su iPhone non ha l'ancoraggio del browser.
   Qui si tiene fermo quello che si sta guardando, uguale su tutti i telefoni. */
export function cambiaAltezza(el: HTMLElement, fn: () => void) {
  // "passato": dopo un salto con lo scorrimento morbido il fondo resta qualche pixel sotto il bordo dello schermo
  const r = el.getBoundingClientRect(), sopra = r.top < 0 && r.bottom <= innerHeight * 0.5, h0 = el.offsetHeight;
  const html = document.documentElement;
  if (sopra) html.style.overflowAnchor = "none";   // niente doppia correzione dove l'ancoraggio c'è (Chrome)
  fn();
  const d = el.offsetHeight - h0;
  if (sopra && d) {
    const y = scrollY + d;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: "instant" });
  }
  if (sopra) requestAnimationFrame(() => html.style.removeProperty("overflow-anchor"));
}
// un piccolo spostamento morbido fino a y (anche senza Lenis, cioè con "riduci movimento": è breve e guidato dal tocco)
export const scorriA = (y: number) => (lenis ? lenis.scrollTo(y, { duration: 0.6 }) : scrollTo({ top: y, behavior: "smooth" }));

/* foto pigre: arrivano in dissolvenza (globale.css). Il "load" non risale il DOM: si ascolta in cattura.
   Anche l'errore mostra la foto (meglio l'icona rotta che un buco), e le foto già in cache si mostrano subito. */
const arrivata = (e: Event) => { const t = e.target; if (t instanceof HTMLImageElement) t.classList.add("arrivata"); };
document.addEventListener("load", arrivata, true);
document.addEventListener("error", arrivata, true);
function fotoPigre() {
  document.documentElement.classList.add("foto-pigre");
  document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]:not(.arrivata)').forEach((img) => {
    if (img.complete) img.classList.add("arrivata");
  });
}

/* Indietro/Avanti: Astro rimette lo scorrimento dov'era; la pagina non va riportata in cima */
let ritorno = false;
document.addEventListener("astro:before-preparation", (e) => { ritorno = (e as Event & { navigationType?: string }).navigationType === "traverse"; });

/* Safari su iPhone mostra lo stato :active (la "pressione" dei bottoni, globale.css) solo se la pagina ascolta il tocco */
document.addEventListener("touchstart", () => {}, { passive: true });

type Scena = () => void | (() => void);
const scene = new Map<string, Scena[]>();        // per pagina: gli script di pagina girano una volta sola, le scene a ogni visita
const qui = (pagina: string) => !!document.querySelector(`[data-pagina="${pagina}"]`);
export function scena(pagina: string, fn: Scena) {
  scene.set(pagina, [...(scene.get(pagina) || []), fn]);
  if (pronto && qui(pagina)) avviaScena(fn);
}

let ctx: gsap.Context | null = null;
let pulizie: Array<() => void> = [];
let pronto = false;
let ac: AbortController | null = null;

function avviaScena(fn: Scena) {
  ctx?.add(() => { const fine = fn(); if (typeof fine === "function") pulizie.push(fine); });
}

/* scorrimento morbido solo con mouse e rotella. Sui dispositivi solo touch Lenis non ammorbidisce niente (si scorre col
   dito, in modo nativo) ma restava acceso: a ogni passo rileggeva la posizione della pagina e obbligava il browser a
   rifare l'impaginazione, mentre ScrollTrigger veniva aggiornato due volte. Sul telefono ora lo scorrimento è solo nativo. */
const soloTouch = matchMedia("(hover: none) and (pointer: coarse)").matches;
function avviaLenis() {
  if (ridotto || lenis || soloTouch) return;
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, autoRaf: false });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* titoli che si compongono riga per riga.
   Dividere in righe costa (misure del testo): all'apertura si dividono solo i titoli già a schermo,
   gli altri poco prima di arrivare (e quelli nascosti, es. categorie filtrate, quando compaiono).
   Sul telefono medio toglie quasi metà del blocco all'apertura della pagina. */
function righe(radice: ParentNode, segnale: AbortSignal) {
  const dividi = (el: HTMLElement) => SplitText.create(el, {
    type: "lines", mask: "lines", linesClass: "riga", autoSplit: true,
    onSplit: (s) => gsap.from(s.lines, {
      yPercent: 135, rotate: 2, transformOrigin: "0 0", duration: dur(1.25), ease: "expo.out", stagger: 0.09,
      scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" }
    })
  });
  // fascia larga anche sopra: tornando su (o riaprendo la pagina già scorsa) i titoli si compongono fuori schermo
  const io = new IntersectionObserver((voci) => voci.forEach((v) => {
    if (!v.isIntersecting) return;
    io.unobserve(v.target);
    // arrivato a schermo con un salto (link #, ricerca nel listino): resta fermo, niente lampo intero-nascosto-entrata
    const r = v.boundingClientRect;
    if (r.top < innerHeight && r.bottom > 0) return;
    ctx?.add(() => dividi(v.target as HTMLElement));
  }), { rootMargin: "200% 0px 60% 0px" });
  segnale.addEventListener("abort", () => io.disconnect());
  radice.querySelectorAll<HTMLElement>("[data-righe]").forEach((el) => {
    if (el.closest("[data-righe-manuali]")) return;
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.bottom > 0 && r.top < innerHeight * 1.05) dividi(el);
    else io.observe(el);
  });
  radice.querySelectorAll<HTMLElement>("[data-entra]").forEach((el) => {
    gsap.from(el, { y: 40, autoAlpha: 0, duration: dur(1.1), ease: "expo.out", delay: +(el.dataset.entra || 0),
      scrollTrigger: { trigger: el, start: "top 92%", toggleActions: "play none none none" } });
  });
}

function intestazione(segnale: AbortSignal) {
  const testa = document.querySelector<HTMLElement>(".testa");
  const barra = document.querySelector<HTMLElement>(".barra");
  if (!testa) return;
  let ultimo = scrollY;
  const su = () => {
    const y = scrollY, giu = y > ultimo + 4, sopra = y < ultimo - 4;
    testa.classList.toggle("su-sfondo", y > 40);
    if (giu && y > 300 && !document.documentElement.hasAttribute("data-indice-aperto")) testa.classList.add("via");
    else if (sopra || y < 300) testa.classList.remove("via");
    barra?.classList.toggle("vista", y > innerHeight * 0.6);
    ultimo = y;
  };
  // una volta per fotogramma, non a ogni evento: leggere scrollY obbliga il browser a rifare l'impaginazione
  // se nel frattempo qualcosa l'ha cambiata (le scene che si aprono mentre si scorre)
  let attesa = 0;
  addEventListener("scroll", () => { attesa ||= requestAnimationFrame(() => { attesa = 0; su(); }); }, { passive: true, signal: segnale });
  segnale.addEventListener("abort", () => cancelAnimationFrame(attesa));
  su();
}

function indice(segnale: AbortSignal) {
  const html = document.documentElement;
  const bottone = document.querySelector<HTMLButtonElement>(".apri-indice");
  if (!bottone) return;
  // con l'indice aperto la pagina sotto è inerte (il Tab resta nell'indice); chiudendo, il fuoco torna al pulsante
  const sotto = () => document.querySelectorAll<HTMLElement>("main, .piede, .barra");
  const chiudi = (rimetti = false) => {
    const era = html.hasAttribute("data-indice-aperto");
    html.removeAttribute("data-indice-aperto"); bottone.setAttribute("aria-expanded", "false"); lenis?.start();
    sotto().forEach((el) => { el.inert = false; });
    if (era && rimetti) bottone.focus();
  };
  bottone.addEventListener("click", () => {
    const apri = !html.hasAttribute("data-indice-aperto");
    if (apri) {
      html.setAttribute("data-indice-aperto", ""); bottone.setAttribute("aria-expanded", "true"); lenis?.stop();
      sotto().forEach((el) => { el.inert = true; });
      document.querySelector<HTMLElement>(".indice a")?.focus({ preventScroll: true });
    } else chiudi(true);
  }, { signal: segnale });
  addEventListener("keydown", (e) => { if (e.key === "Escape") chiudi(true); }, { signal: segnale });
  document.querySelectorAll(".indice a").forEach((a) => a.addEventListener("click", () => chiudi(), { signal: segnale }));
  chiudi();
}

/* bottoni magnetici: solo con mouse */
function magneti(segnale: AbortSignal) {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  document.querySelectorAll<HTMLElement>("[data-magnete]").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--x", `${(e.clientX - r.left - r.width / 2) * 0.28}px`);
      b.style.setProperty("--y", `${(e.clientY - r.top - r.height / 2) * 0.4}px`);
    }, { signal: segnale });
    b.addEventListener("pointerleave", () => { b.style.setProperty("--x", "0px"); b.style.setProperty("--y", "0px"); }, { signal: segnale });
  });
}

/* stato di apertura calcolato nel browser (la pagina statica non sa che ore sono) */
function stato() {
  // avvisi con scadenza (le feste): passato il giorno, spariscono anche se la pagina non è stata rifatta
  const oggi = dataIso(new Date());
  document.querySelectorAll<HTMLElement>("[data-fino]").forEach((el) => { el.hidden = oggi > (el.dataset.fino || ""); });
  const dati = document.getElementById("orari-dati");
  if (!dati) return;
  const s = statoApertura(JSON.parse(dati.textContent || "{}") as OrariConFeste);
  document.querySelectorAll<HTMLElement>("[data-stato]").forEach((el) => {
    el.textContent = s.testo;
    el.closest("[data-stato-box]")?.setAttribute("data-aperto", String(s.aperto));
  });
}

/* sipario: la prima pagina della visita si apre dal buio, col bagliore del forno */
function sipario(): Promise<void> {
  const el = document.querySelector<HTMLElement>(".sipario");
  if (!el) return Promise.resolve();
  if (sessionStorage.getItem("vespa-sipario")) { el.hidden = true; return Promise.resolve(); }
  sessionStorage.setItem("vespa-sipario", "1");
  const lettere = el.querySelectorAll(".sipario-nome span");
  const conta = el.querySelector<HTMLElement>(".sipario-conta");
  const n = { v: 0 };
  return new Promise((fine) => {
    const tl = gsap.timeline({ onComplete: () => { el.hidden = true; fine(); } });
    tl.from(lettere, { yPercent: 110, duration: dur(1), ease: "expo.out", stagger: 0.05 })
      .to(n, { v: 100, duration: dur(1.3), ease: "power2.inOut", onUpdate: () => { if (conta) conta.textContent = String(Math.round(n.v)).padStart(3, "0"); } }, 0)
      .to(lettere, { yPercent: -110, duration: dur(0.7), ease: "expo.in", stagger: 0.03 }, ">-0.1")
      .to(el, { clipPath: "inset(0 0 100% 0)", duration: dur(0.9), ease: "expo.inOut" }, ">-0.35");
  });
}

async function suPagina() {
  ac?.abort(); ac = new AbortController();
  ctx = gsap.context(() => {});
  pulizie = [];
  avviaLenis();
  fotoPigre();
  // con Indietro il punto lo ha già rimesso Astro (history.state): lo si ricorda per riprenderlo dopo le scene
  const torna = ritorno ? Math.round(+(history.state?.scrollY ?? scrollY)) : -1;
  ritorno = false;
  if (torna < 0) lenis?.scrollTo(0, { immediate: true });
  else {
    lenis?.scrollTo(torna, { immediate: true, force: true });
    // le sezioni fissate (pin) allungano la pagina sopra il punto solo dopo: l'ancoraggio dello scorrimento del browser
    // seguirebbe il contenuto e porterebbe più in basso. Per un momento si tiene il numero, non il contenuto.
    const html = document.documentElement;
    html.style.overflowAnchor = "none";
    setTimeout(() => html.style.removeProperty("overflow-anchor"), 3000);
  }
  intestazione(ac.signal); indice(ac.signal); magneti(ac.signal); stato();
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href")!; if (id.length < 2) return; e.preventDefault(); scorri(id);
  }, { signal: ac.signal }));
  await sipario();
  pronto = true;
  ctx.add(() => righe(document, ac!.signal));
  scene.forEach((fns, pagina) => { if (qui(pagina)) fns.forEach(avviaScena); });
  await document.fonts.ready;
  ScrollTrigger.refresh();
  // le sezioni fissate (pin) allungano la pagina solo adesso: se il punto era più in basso, ci si torna ora
  if (torna > 0 && Math.abs(scrollY - torna) > 2) {
    if (lenis) lenis.scrollTo(torna, { immediate: true, force: true }); else scrollTo({ top: torna, behavior: "instant" });
  }
}

document.addEventListener("astro:page-load", suPagina);
document.addEventListener("astro:before-swap", () => {
  pronto = false;
  pulizie.forEach((f) => f()); pulizie = [];
  ctx?.revert(); ctx = null;
});
