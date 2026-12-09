/* Effetti comuni alle pagine Storia, Contatti, Privacy e 404 (dentro scena(), quindi nel gsap.context della pagina).
   Senza JS tutto resta visibile: gli stati di partenza li mette GSAP. Con "riduci movimento" restano, più brevi e più piccoli. */
import { gsap, ridotto, dur } from "../../scripts/movimento";

/* ampiezza dei movimenti: metà con "riduci movimento" */
export const ampio = (n: number) => (ridotto ? n * 0.5 : n);
export const scrub = ridotto ? true : 0.6;

/* foto che si scoprono dal basso: [data-rivela] è la cornice (overflow: clip), l'immagine dentro si assesta */
export function rivela(radice: ParentNode = document) {
  radice.querySelectorAll<HTMLElement>("[data-rivela]").forEach((el) => {
    const img = el.querySelector("img");
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" } });
    tl.fromTo(el, { clipPath: "inset(100% 0% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: dur(1.4), ease: "expo.inOut", clearProps: "clipPath" });
    if (img) tl.fromTo(img, { scale: ridotto ? 1.08 : 1.28 }, { scale: 1, duration: dur(1.9), ease: "expo.out", clearProps: "scale,transform" }, 0.1);
  });
}

/* parallasse leggera: [data-lento="40"] scorre di ±40px (metà con "riduci movimento") mentre attraversa lo schermo */
export function lento(radice: ParentNode = document) {
  radice.querySelectorAll<HTMLElement>("[data-lento]").forEach((el) => {
    const n = ampio(Number(el.dataset.lento) || 40);
    gsap.fromTo(el, { y: n }, { y: -n, ease: "none",
      scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
  });
}

/* un numero che conta fino al suo valore entrando a schermo (il testo vero resta nell'HTML per chi non ha JS) */
export function conta(el: HTMLElement, fine: number) {
  const n = { v: 0 };
  el.textContent = "0";
  gsap.to(n, { v: fine, duration: dur(1.8), ease: "power3.out",
    onUpdate: () => { el.textContent = String(Math.round(n.v)); },
    scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" } });
}

/* righe che salgono una dopo l'altra (elenchi, tabelle): selettore o elementi, e chi fa partire l'entrata */
export function scaglia(quali: string | ArrayLike<Element>, trigger?: string | Element) {
  const els = gsap.utils.toArray<HTMLElement>(quali as gsap.DOMTarget);
  if (!els.length) return;
  gsap.from(els, { y: ampio(22), autoAlpha: 0, duration: dur(0.9), ease: "expo.out", stagger: 0.06,
    scrollTrigger: { trigger: trigger || els[0], start: "top 88%", toggleActions: "play none none none" } });
}
